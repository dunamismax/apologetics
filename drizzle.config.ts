import { defineConfig } from 'drizzle-kit';

// Generation and checks only; no database credentials. bin/migrate.ts applies
// the reviewed SQL in drizzle/ during a release.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/server/db/schema.ts',
  out: './drizzle',
  schemaFilter: ['app'],
  strict: true,
  verbose: true
});
