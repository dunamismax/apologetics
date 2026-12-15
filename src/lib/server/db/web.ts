// The website's connection: the read-only apologetics_web role from web.env.
// Lazy, small and deadline-limited.
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { connectionConfig } from './connection.js';

let pool: pg.Pool | undefined;
let database: NodePgDatabase | undefined;

export function webDatabase(): NodePgDatabase {
  if (!pool) {
    pool = new pg.Pool({
      ...connectionConfig(),
      max: 4,
      connectionTimeoutMillis: 2000,
      idleTimeoutMillis: 10_000,
      statement_timeout: 5000,
      application_name: 'apologetics-web'
    });
    // An idle client's error would otherwise crash the process; never log details.
    pool.on('error', () => console.error('PostgreSQL connection lost'));
  }
  database ??= drizzle(pool);
  return database;
}
