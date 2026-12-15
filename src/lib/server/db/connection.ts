import type pg from 'pg';

/**
 * Connection settings from the environment systemd loads (web.env or
 * migration.env): DATABASE_URL when it is set, otherwise node-postgres reads the
 * PG* variables itself. Never log these.
 */
export function connectionConfig(): pg.ClientConfig {
  const url = process.env['DATABASE_URL'];
  return url ? { connectionString: url } : {};
}

/** A PostgreSQL identifier from configuration, refused unless it is a plain lower-case name. */
export function identifier(name: string): string {
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(name)) throw new Error('Refusing an unexpected role name');
  return `"${name}"`;
}
