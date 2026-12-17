// The smoke check of a running site, shared by the deploy (candidate, live port,
// public URL) and scripts/verify.ts. It needs nothing but Node: run it from a
// release directory, whose build/library.json says what must be published.
//
//   TEST_BASE_URL=http://127.0.0.1:4332 TEST_REVISION=<commit> node build/cli/tests/http.js
//   TEST_BASE_URL=https://apologetics.page TEST_REVISION=<commit> TEST_PUBLIC=1 node build/cli/tests/http.js
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Library } from '../src/lib/library.js';

export interface Fetched {
  status: number;
  headers: Headers;
  body: string;
}

export async function get(base: string, path: string, init: RequestInit = {}): Promise<Fetched> {
  const response = await fetch(new URL(path, base), { redirect: 'manual', signal: AbortSignal.timeout(10_000), ...init });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

export function check(condition: unknown, problem: string): asserts condition {
  if (!condition) throw new Error(problem);
}

/** Every inline script must be allowed by a hash in the page's own policy; no inline styles at all. */
export function checkPolicy(page: Fetched, path: string): void {
  const policy = page.headers.get('content-security-policy') ?? '';
  const scriptSrc = /(?:^|;)\s*script-src ([^;]*)/.exec(policy)?.[1] ?? '';
  check(/(?:^|;)\s*default-src 'none'/.test(policy) && scriptSrc.split(' ').includes("'self'"), `${path}: missing or weak Content-Security-Policy`);
  check(!/'unsafe-(?:inline|eval)'/.test(policy), `${path}: the policy allows unsafe script or style`);
  for (const [, attributes, content] of page.body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\ssrc=/.test(attributes ?? '')) continue;
    const hash = createHash('sha256').update(content ?? '').digest('base64');
    check(scriptSrc.includes(`'sha256-${hash}'`), `${path}: an inline script is not allowed by the page's policy`);
  }
  check(!/<style[\s>]/i.test(page.body), `${path}: a <style> element would be blocked by the policy`);
  check(!/<[a-z][^>]*\sstyle=/i.test(page.body), `${path}: a style attribute would be blocked by the policy`);
}

/** Text as Svelte writes it into HTML. */
export const htmlText = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** The answers the page shows (rendered and not hidden). */
export function shownAnswers(html: string): string[] {
  return [...html.matchAll(/<details\b([^>]*)>/g)]
    .map(([, attributes]) => attributes ?? '')
    .filter((attributes) => /\bclass="answer"/.test(attributes) && !/\shidden(?:=|\s|$)/.test(attributes))
    .map((attributes) => /\bid="([^"]+)"/.exec(attributes)?.[1] ?? '');
}

export interface SmokeOptions {
  base: string;
  library: Library;
  revision?: string | undefined;
  /** The public URL through Caddy: also check the headers Caddy adds. */
  public?: boolean;
}

export async function smoke({ base, library, revision, public: viaCaddy = false }: SmokeOptions): Promise<number> {
  let requests = 0;
  const page = async (path: string, status = 200): Promise<Fetched> => {
    const fetched = await get(base, path);
    requests++;
    check(fetched.status === status, `${path}: HTTP ${fetched.status}, expected ${status}`);
    return fetched;
  };

  const health = await page('/healthz');
  const expected = revision ? `{"status":"ok","revision":"${revision}","database":"ok"}` : null;
  if (expected) check(health.body === expected, `/healthz: ${health.body}`);
  if (revision) check((await page('/version.txt')).body === `${revision}\n`, '/version.txt does not name the release');

  const home = await page('/');
  checkPolicy(home, '/');
  check(home.headers.get('content-type')?.startsWith('text/html'), '/: not HTML');
  check(!/noindex/.test(home.body + (home.headers.get('x-robots-tag') ?? '')), '/: marked noindex');
  check(!home.body.includes('Local review'), '/: shows the local review marker');
  check(home.body.includes('property="og:image" content="https://apologetics.page/_app/immutable/assets/'), '/: missing canonical og:image');
  const featured = library.essays[0];
  if (featured) check(home.body.includes(htmlText(featured.title)), '/: the featured essay is missing');
  for (const answer of library.answers.slice(0, 3)) check(home.body.includes(`href="/answers/#${answer.id}"`), `/: missing the highlight ${answer.id}`);

  for (const topic of new Set(library.essays.map((e) => e.id.split('/')[0]))) await page(`/${topic}/`);
  for (const essay of library.essays) {
    const html = (await page(`/${essay.id}/`)).body;
    for (const section of essay.sections) check(html.includes(`id="${section.anchor}"`), `/${essay.id}/: missing #${section.anchor}`);
  }

  const answers = await page('/answers/');
  checkPolicy(answers, '/answers/');
  check(shownAnswers(answers.body).length === library.answers.length, '/answers/: wrong number of answers shown');
  for (const answer of library.answers) {
    check(answers.body.includes(`href="/${answer.essay}/#${answer.section}"`), `/answers/: no context link for ${answer.id}`);
  }
  // A browser applies a 304's headers to its cached page, so a revalidated page
  // must keep its own policy, with the start-up script's hash.
  const etag = answers.headers.get('etag');
  check(etag, '/answers/: no ETag');
  for (const tag of [etag, `W/${etag}`]) {
    const revalidated = await get(base, '/answers/', { headers: { 'if-none-match': tag } });
    requests++;
    check(revalidated.status === 304, `/answers/ revalidated (${tag}): HTTP ${revalidated.status}, expected 304`);
    check(
      revalidated.headers.get('content-security-policy') === answers.headers.get('content-security-policy'),
      `/answers/ revalidated (${tag}): the 304 lacks the page's own Content-Security-Policy`
    );
  }
  const first = library.answers[0];
  if (first) {
    const found = shownAnswers((await page(`/answers/?q=${encodeURIComponent(first.passage)}`)).body);
    check(found.includes(first.id), `/answers/?q=${first.passage}: ${first.id} is not shown`);
    const filtered = shownAnswers((await page(`/answers/?category=${encodeURIComponent(first.category)}`)).body);
    check(filtered.length === library.answers.filter((a) => a.category === first.category).length, '/answers/?category=: wrong results');
  }
  const data = await page('/answers/__data.json');
  check(data.headers.get('content-type')?.includes('json'), '/answers/__data.json: not JSON');
  await page('/about/');

  const robots = await page('/robots.txt');
  check(robots.body.includes('Sitemap: https://apologetics.page/sitemap.xml'), '/robots.txt: missing Sitemap directive');
  const sitemap = await page('/sitemap.xml');
  check(sitemap.headers.get('content-type')?.includes('xml'), '/sitemap.xml: not XML');
  check(sitemap.body.includes('<loc>https://apologetics.page/</loc>'), '/sitemap.xml: missing home URL');
  for (const essay of library.essays) {
    check(sitemap.body.includes(`<loc>https://apologetics.page/${essay.id}/</loc>`), `/sitemap.xml: missing ${essay.id}`);
  }
  await page('/favicon.ico');

  const missing = await page('/no-such-page/', 404);
  check(/noindex/.test(missing.headers.get('x-robots-tag') ?? ''), '404: not marked noindex');
  check(!missing.body.includes('rel="canonical"'), '404: must not emit a canonical link');
  await page('/trinity/no-such-essay/', 404);
  // Writes are refused: by SvelteKit's cross-site check (403) when the origin
  // differs, otherwise by the read-only hook (405).
  for (const origin of [null, new URL(base).origin]) {
    const posted = await get(base, '/', { method: 'POST', headers: origin ? { origin } : {} });
    requests++;
    check(posted.status === 403 || (posted.status === 405 && posted.headers.get('allow') === 'GET, HEAD'), `POST /: HTTP ${posted.status}`);
  }
  check((await get(base, '/about')).status === 308, '/about: no redirect to /about/');
  requests++;

  if (viaCaddy) {
    const headers = home.headers;
    check(headers.get('strict-transport-security') === 'max-age=31536000', 'no HSTS header');
    check(headers.get('x-content-type-options') === 'nosniff', 'no nosniff header');
    check(headers.get('referrer-policy') === 'no-referrer', 'wrong Referrer-Policy');
    check(headers.get('permissions-policy')?.includes('camera=()'), 'no Permissions-Policy');
    check(!headers.has('server'), 'the Server header is exposed');
    const icon = await page('/cross.svg');
    check(icon.headers.get('content-security-policy')?.startsWith("default-src 'none'"), '/cross.svg: no default policy');
    const asset = /\/_app\/immutable\/[^"]+\.css/.exec(home.body)?.[0];
    check(asset, '/: no stylesheet link');
    check((await page(asset)).headers.get('cache-control')?.includes('immutable'), `${asset}: not cached as immutable`);
  }
  return requests;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const base = process.env['TEST_BASE_URL'];
  try {
    check(base, 'Set TEST_BASE_URL');
    const library = JSON.parse(readFileSync('build/library.json', 'utf8')) as Library;
    const requests = await smoke({ base, library, revision: process.env['TEST_REVISION'], public: process.env['TEST_PUBLIC'] === '1' });
    console.log(`Smoke check passed: ${base} (${requests} requests, ${library.essays.length} essays, ${library.answers.length} answers)`);
  } catch (error) {
    console.error(`Smoke check failed: ${base}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
