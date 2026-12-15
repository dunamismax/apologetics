// Release step "migrate": applies the reviewed SQL in drizzle/ as the owner role.
// Run by deploy/deploy.sh from the release directory, as the service account,
// with only /etc/web-apps/apologetics/migration.env (DATABASE_URL and
// DB_OWNER_ROLE). Exits non-zero on any failure; prints no credentials.
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { connectionConfig, identifier } from '../src/lib/server/db/connection.js';

const folder = 'drizzle';
const client = new pg.Client({ ...connectionConfig(), application_name: 'apologetics-migrate' });
try {
  await client.connect();
  await client.query(`SET ROLE ${identifier(process.env['DB_OWNER_ROLE'] ?? 'apologetics_owner')}`);
  await client.query("SELECT pg_advisory_lock(hashtext('apologetics schema migrations'))");
  // The journal lives outside schema app, so app's default privileges never reach it.
  await client.query('CREATE SCHEMA IF NOT EXISTS drizzle');
  await client.query('REVOKE ALL ON SCHEMA drizzle FROM PUBLIC');
  await migrate(drizzle(client), { migrationsFolder: folder, migrationsSchema: 'drizzle', migrationsTable: '__drizzle_migrations' });
  const available = readMigrationFiles({ migrationsFolder: folder }).length;
  const { rows } = await client.query<{ count: string }>('SELECT count(*) FROM drizzle.__drizzle_migrations');
  const applied = Number(rows[0]?.count);
  if (applied !== available) throw new Error(`The journal records ${applied} migrations; this release has ${available}`);
  console.log(JSON.stringify({ operation: 'migrate', migrations: applied }));
} catch (error) {
  console.error(`Migration failed: ${error instanceof Error && !('code' in error) ? error.message : 'database error'}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
