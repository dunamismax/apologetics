import { revision } from '#lib/server/source.js';
import type { RequestHandler } from './$types';

export const trailingSlash = 'never';

// The commit this release was built from, as the static site published it.
export const GET: RequestHandler = () =>
  new Response(`${revision ?? 'unrecorded'}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' }
  });
