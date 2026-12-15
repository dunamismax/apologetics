import { health } from '#lib/server/health.js';
import type { RequestHandler } from './$types';

export const trailingSlash = 'never';

export const GET: RequestHandler = async () => {
  const { status, body } = await health();
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  });
};
