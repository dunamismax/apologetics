// Readiness for the deploy's candidate check and for monitoring: in production,
// one real query through the website pool as the web role, which also proves
// this release's edition is published. Never echoes an error.
import { eq } from 'drizzle-orm';
import { editions } from './db/schema.js';
import { webDatabase } from './db/web.js';
import { mode, revision } from './source.js';

export async function health(): Promise<{ status: 200 | 503; body: Record<string, string> }> {
  if (mode !== 'production') return { status: 200, body: { status: 'ok', revision: revision ?? 'unrecorded' } };
  if (!revision) return { status: 503, body: { status: 'unavailable', revision: 'unrecorded', database: 'unchecked' } };
  try {
    const rows = await webDatabase().select({ revision: editions.revision }).from(editions).where(eq(editions.revision, revision));
    if (!rows.length) return { status: 503, body: { status: 'unavailable', revision, database: 'no edition' } };
    return { status: 200, body: { status: 'ok', revision, database: 'ok' } };
  } catch {
    console.error('Health check: PostgreSQL unavailable');
    return { status: 503, body: { status: 'unavailable', revision, database: 'unavailable' } };
  }
}
