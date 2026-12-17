import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { drafts } from '#lib/server/source.js';

const READ_ONLY = 'This site is for reading. It accepts GET and HEAD requests only.';

// adapter-node serves files from build/client (scripts, styles, fonts, the
// illustration) before this hook runs; Caddy sets the headers those share.
export const handle: Handle = async ({ event, resolve }) => {
  const method = event.request.method;
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response(READ_ONLY, {
      status: 405,
      headers: { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
  const response = await resolve(event);
  const headers = new Headers(response.headers);
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', response.status >= 400 ? 'no-store' : 'no-cache');
  if (response.status === 503) headers.set('Retry-After', '60');
  if (drafts || response.status >= 400) headers.set('X-Robots-Tag', 'noindex');
  // SvelteKit answers a matching If-None-Match after this hook, with a 304 that
  // drops the page's Content-Security-Policy. Caddy then adds its policy without
  // the start-up script's hash, the browser applies it to the cached page, and
  // the page never starts. Answer the revalidation here, with the page's headers.
  const etag = headers.get('etag')?.replace(/^W\//, '');
  const tags = event.request.headers.get('if-none-match')?.split(',').map((tag) => tag.trim().replace(/^W\//, ''));
  if (response.status === 200 && etag && tags && (tags.includes('*') || tags.includes(etag))) {
    await response.body?.cancel();
    headers.delete('content-length');
    headers.delete('content-type');
    return new Response(null, { status: 304, headers });
  }
  return new Response(method === 'HEAD' ? null : response.body, { status: response.status, statusText: response.statusText, headers });
};

// SvelteKit 3 passes every error here, routine 404s and app errors included, and
// keeps their status and message when this returns nothing. Log only unexpected
// faults, and never the raw error, which may carry connection details.
export const handleError: HandleServerError = (caught) => {
  if (caught.kind !== 'unknown') return;
  console.error('Request failed');
  return { message: 'Something went wrong. Please try again shortly.' };
};
