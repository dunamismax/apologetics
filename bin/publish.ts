// Release step "migrate", second half: publishes this release's library
// (build/library.json) as the edition for its REVISION, as the owner role, then
// reads it back and requires an exact match. Publishing the same revision again
// changes nothing; different content under the same revision is refused.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { sortLibrary, type Library } from '../src/lib/library.js';
import { connectionConfig, identifier } from '../src/lib/server/db/connection.js';
import { readEdition, writeEdition } from '../src/lib/server/db/edition.js';
import { readRevision } from '../src/lib/server/revision.js';

const client = new pg.Client({ ...connectionConfig(), application_name: 'apologetics-publish' });
try {
  const revision = readRevision();
  if (!revision) throw new Error('No REVISION in the working directory');
  const bytes = readFileSync('build/library.json');
  const digest = createHash('sha256').update(bytes).digest('hex');
  const library = sortLibrary(JSON.parse(bytes.toString('utf8')) as Library);
  await client.connect();
  await client.query(`SET ROLE ${identifier(process.env['DB_OWNER_ROLE'] ?? 'apologetics_owner')}`);
  const db = drizzle(client);
  const created = await writeEdition(db, revision, digest, library);
  const stored = await readEdition(db, revision);
  if (!isDeepStrictEqual(stored, library)) throw new Error(`The stored edition for ${revision} differs from build/library.json`);
  console.log(JSON.stringify({ operation: 'publish', revision, created, digest, essays: library.essays.length, answers: library.answers.length }));
} catch (error) {
  console.error(`Publishing failed: ${error instanceof Error && !('code' in error) ? error.message : 'database error'}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
