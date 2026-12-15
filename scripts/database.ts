// A disposable PostgreSQL 18 cluster for scripts/verify.ts, never a real
// database. It recreates the host's role model exactly as
// ubuntu-vm-backup/bin/provision-app-database does for
// `provision-app-database apologetics --web-access read-only`: an owner without
// login that owns the database and schema app, a read-only web role, and a
// migration role that can only act as the owner through SET ROLE. Everyone
// connects over 127.0.0.1 with SCRAM passwords, as in production.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';

const NAME = 'apologetics';

function postgresBin(): string {
  const candidates = [process.env['PGBIN'], '/usr/lib/postgresql/18/bin', '/opt/homebrew/opt/postgresql@18/bin', '/usr/local/opt/postgresql@18/bin'];
  const found = candidates.find((dir) => dir && existsSync(join(dir, 'initdb')));
  if (!found) throw new Error('PostgreSQL 18 not found: set PGBIN to the directory holding initdb and pg_ctl');
  const version = execFileSync(join(found, 'initdb'), ['--version'], { encoding: 'utf8' });
  if (!/ 18\./.test(version)) throw new Error(`Expected PostgreSQL 18 in ${found}, found ${version.trim()}`);
  return found;
}

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => (typeof address === 'object' && address ? resolve(address.port) : reject(new Error('no port'))));
    });
  });
}

export interface Cluster {
  port: number;
  /** Environment for a role, in the shape of /etc/web-apps/apologetics/<role>.env. */
  env(role: 'web' | 'migration'): Record<string, string>;
  /** A client for the given role, or the superuser. */
  client(role: 'web' | 'migration' | 'superuser'): Promise<pg.Client>;
  stop(): void;
  start(): void;
  destroy(): void;
}

export async function createCluster(): Promise<Cluster> {
  const bin = postgresBin();
  const root = mkdtempSync(join(tmpdir(), 'apologetics-pg-'));
  const data = join(root, 'data');
  const port = await freePort();
  const passwords = { superuser: randomBytes(16).toString('hex'), web: randomBytes(16).toString('hex'), migration: randomBytes(16).toString('hex') };
  writeFileSync(join(root, 'pwfile'), passwords.superuser, { mode: 0o600 });
  // On macOS the postmaster refuses to start ("became multithreaded during
  // startup") unless LC_ALL names a valid locale.
  const env = { ...process.env, LC_ALL: 'C' };
  execFileSync(join(bin, 'initdb'), ['-D', data, '-U', 'postgres', '--pwfile', join(root, 'pwfile'), '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C'], { stdio: 'ignore', env });
  const options = `-c listen_addresses=127.0.0.1 -c port=${port} -c unix_socket_directories='' -c fsync=off -c full_page_writes=off`;
  const start = () => execFileSync(join(bin, 'pg_ctl'), ['-D', data, '-l', join(root, 'log'), '-o', options, '-w', 'start'], { stdio: 'ignore', env });
  const stop = () => execFileSync(join(bin, 'pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: 'ignore', env });
  start();

  const connect = async (user: string, password: string, database: string) => {
    const client = new pg.Client({ host: '127.0.0.1', port, user, password, database });
    await client.connect();
    return client;
  };
  const owner = `${NAME}_owner`, web = `${NAME}_web`, migration = `${NAME}_migration`;
  const admin = await connect('postgres', passwords.superuser, 'postgres');
  await admin.query(`CREATE ROLE ${owner} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`);
  await admin.query(`CREATE DATABASE ${NAME} OWNER ${owner} TEMPLATE template0 ENCODING 'UTF8'`);
  await admin.query(`REVOKE ALL ON DATABASE ${NAME} FROM PUBLIC`);
  for (const [role, password] of [[web, passwords.web], [migration, passwords.migration]] as const) {
    await admin.query(`CREATE ROLE ${role} LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 12 PASSWORD '${password}'`);
    await admin.query(`GRANT CONNECT ON DATABASE ${NAME} TO ${role}`);
    await admin.query(`ALTER ROLE ${role} IN DATABASE ${NAME} SET search_path = app, pg_catalog`);
    await admin.query(`ALTER ROLE ${role} IN DATABASE ${NAME} SET idle_in_transaction_session_timeout = '30s'`);
  }
  await admin.query(`GRANT ${owner} TO ${migration} WITH INHERIT FALSE, SET TRUE`);
  await admin.end();
  const db = await connect('postgres', passwords.superuser, NAME);
  await db.query(`REVOKE ALL ON SCHEMA public FROM PUBLIC; CREATE SCHEMA app AUTHORIZATION ${owner};
    ALTER DEFAULT PRIVILEGES FOR ROLE ${owner} REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
    ALTER DEFAULT PRIVILEGES FOR ROLE ${owner} REVOKE USAGE ON TYPES FROM PUBLIC;
    ALTER ROLE ${web} IN DATABASE ${NAME} SET statement_timeout = '30s';
    GRANT USAGE ON SCHEMA app TO ${web};
    GRANT SELECT ON ALL TABLES IN SCHEMA app TO ${web};
    ALTER DEFAULT PRIVILEGES FOR ROLE ${owner} IN SCHEMA app GRANT SELECT ON TABLES TO ${web};
    ALTER DEFAULT PRIVILEGES FOR ROLE ${owner} IN SCHEMA app GRANT USAGE ON TYPES TO ${web};
    ALTER ROLE ${web} IN DATABASE ${NAME} SET default_transaction_read_only = on;`);
  await db.end();

  const roleEnv = (role: 'web' | 'migration') => {
    const user = `${NAME}_${role}`;
    const password = passwords[role];
    return {
      PGHOST: '127.0.0.1', PGPORT: String(port), PGDATABASE: NAME, PGUSER: user, PGPASSWORD: password,
      DATABASE_URL: `postgresql://${user}:${password}@127.0.0.1:${port}/${NAME}`,
      ...(role === 'migration' ? { DB_OWNER_ROLE: owner } : {})
    };
  };
  return {
    port,
    env: roleEnv,
    client: (role) => (role === 'superuser' ? connect('postgres', passwords.superuser, NAME) : connect(`${NAME}_${role}`, passwords[role], NAME)),
    stop,
    start,
    destroy() {
      try { stop(); } catch { /* already stopped */ }
      rmSync(root, { recursive: true, force: true });
    }
  };
}
