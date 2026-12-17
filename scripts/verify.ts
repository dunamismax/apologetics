// The last step of `pnpm test`, after the build. It checks what readers would
// actually receive, from the running server:
//
// 1. A disposable PostgreSQL 18 cluster with the host's roles (scripts/database.ts):
//    the release's migration and publishing programs, run twice, a refused
//    republish with different content, and the web role's privileges.
// 2. production: the built server reading that database, crawled from / with every
//    internal link, asset and section anchor followed; the old static checks
//    (indexing, inline content, duplicate IDs, draft and source-note leaks,
//    visibility of every essay and answer); and tests/http.ts, the deploy's smoke check.
// 3. preview: the same server reading the repository's published content directly.
//    Every page must be byte-identical to production's, so the database round
//    trip changes nothing a reader sees.
// 4. review: drafts included and every page marked noindex.
// 5. An outage and recovery of PostgreSQL.
//
// External links and quotations still need a reading check by hand.
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import type { Library } from '../src/lib/library.js';
import { check, checkPolicy, get, htmlText, shownAnswers, smoke, type Fetched } from '../tests/http.js';
import { createCluster, freePort, type Cluster } from './database.js';

type Mode = 'production' | 'preview' | 'review';
interface SourceEssay { id: string; title: string; status: string }
interface SourceAnswer { id: string; status: string; essay: string; section: string; question: string; answer: string }

// The content the preview and review servers read: a copy of content/ with a
// draft essay and draft answers added, so hiding drafts is proven even when the
// repository has none. They are drafts only, so the published library (and the
// production edition built from the repository) is unchanged.
const contentRoot = mkdtempSync(join(tmpdir(), 'apologetics-content-'));
cpSync('content', join(contentRoot, 'content'), { recursive: true });
writeFileSync(join(contentRoot, 'content/essays/trinity/zz-draft-check.md'),
  '---\ntitle: Draft check essay title\ndescription: A draft that must never be published.\nstatus: draft\n---\n\nDraft check body.\n\n## Draft check section\n\nMore draft text.\n');
writeFileSync(join(contentRoot, 'content/answers.yaml'), readFileSync('content/answers.yaml', 'utf8') + `
- id: draft-check
  status: draft
  essay: trinity/zz-draft-check
  section: draft-check-section
  order: 998
  category: Draft check
  passage: Draft 1:1
  question: Draft check question on a draft essay?
  answer: Draft check answer on a draft essay.

- id: draft-check-published-essay
  status: draft
  essay: trinity/deity-of-christ
  section: the-only-true-god
  order: 999
  category: Identity
  passage: John 17:3
  question: Draft check question on a published essay?
  answer: Draft check answer on a published essay.
`);

// The content as it is stated in those files, read independently of the site's own code.
const answers = parse(readFileSync(join(contentRoot, 'content/answers.yaml'), 'utf8')) as SourceAnswer[];
const essays: SourceEssay[] = readdirSync(join(contentRoot, 'content/essays'), { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('.md'))
  .map((path) => {
    const meta = /^---\r?\n([\s\S]+?)\r?\n---\r?\n/.exec(readFileSync(join(contentRoot, 'content/essays', path), 'utf8'));
    check(meta, `content/essays/${path}: no frontmatter`);
    const data = parse(meta[1]!) as { title: string; status?: string };
    return { id: path.slice(0, -3).replaceAll('\\', '/'), title: data.title, status: data.status ?? 'draft' };
  });
check(new Set(answers.map((a) => a.id)).size === answers.length, 'Duplicate answer id');
const library = JSON.parse(readFileSync('build/library.json', 'utf8')) as Library;

// Distinctive phrases from every preserved source file under research/*/sources/,
// so no raw source material can leak into a rendered page or data payload.
const sourceLeaks: { file: string; phrase: string }[] = [];
for (const topic of readdirSync('research', { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
  const folder = join('research', topic.name, 'sources');
  let files: string[];
  try {
    files = readdirSync(folder, { recursive: true, encoding: 'utf8' });
  } catch {
    continue;
  }
  for (const file of files) {
    const full = join(folder, file);
    if (!statSync(full).isFile()) continue;
    const line = readFileSync(full, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length >= 24 && !l.startsWith('#') && !l.startsWith('|'));
    if (line) sourceLeaks.push({ file: full, phrase: line.slice(0, 32) });
  }
}
check(sourceLeaks.length > 0, 'No preserved source files found for leak checking');

const published = (item: { status: string }) => item.status === 'published';
const visibleEssay = (mode: Mode, essay: SourceEssay) => mode === 'review' || published(essay);
const visibleAnswer = (mode: Mode, answer: SourceAnswer) =>
  mode === 'review' || (published(answer) && essays.some((e) => e.id === answer.essay && published(e)));

// --- Servers ----------------------------------------------------------------
interface Server { base: string; child: ChildProcess; output: string[]; stop(): Promise<void> }
const servers: Server[] = [];

async function startServer(env: Record<string, string>, cwd: string): Promise<Server> {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const output: string[] = [];
  const child = spawn(process.execPath, [resolve('build/index.js')], {
    cwd,
    env: { PATH: process.env['PATH'] ?? '', HOME: tmpdir(), NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(port), ORIGIN: base, ...env },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout?.on('data', (chunk: Buffer) => output.push(chunk.toString()));
  child.stderr?.on('data', (chunk: Buffer) => output.push(chunk.toString()));
  const server: Server = {
    base, child, output,
    stop: () => new Promise((done) => {
      if (child.exitCode !== null) return done();
      child.once('exit', () => done());
      child.kill();
    })
  };
  servers.push(server);
  for (let i = 0; i < 100; i++) {
    check(child.exitCode === null, `The server exited: ${output.join('')}`);
    try {
      await get(base, '/healthz');
      return server;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error(`The server did not start: ${output.join('')}`);
}

function run(program: string, cwd: string, env: Record<string, string>): Promise<{ code: number; output: string }> {
  return new Promise((done) => {
    const child = spawn(process.execPath, [resolve(program)], { cwd, env: { PATH: process.env['PATH'] ?? '', ...env } });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('exit', (code) => done({ code: code ?? 1, output }));
  });
}

/** A directory laid out like /srv/www/apologetics.page/releases/<commit>. */
function release(revision: string, libraryJson?: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'apologetics-release-'));
  writeFileSync(join(dir, 'REVISION'), `${revision}\n`);
  symlinkSync(resolve('drizzle'), join(dir, 'drizzle'));
  if (libraryJson === undefined) symlinkSync(resolve('build'), join(dir, 'build'));
  else {
    cpSync('build', join(dir, 'build'), { recursive: true });
    writeFileSync(join(dir, 'build/library.json'), libraryJson);
  }
  return dir;
}

// --- Crawling ---------------------------------------------------------------
const PAGE_LINK = /<(?:a|link|img|script)\s[^>]*?(?:href|src)="([^"]+)"/g;
const SRCSET = /\bsrcset="([^"]+)"/g;
const SCRIPT_IMPORT = /import\("([^"]+)"\)/g;

async function crawl(base: string, mode: Mode): Promise<Map<string, Fetched>> {
  const drafts = mode === 'review';
  const pages = new Map<string, Fetched>();
  const assets = new Set<string>();
  const anchors: [string, string, string][] = [];
  const queue = ['/', '/answers/', '/about/', ...essays.filter((e) => visibleEssay(mode, e)).map((e) => `/${e.id}/`)];
  while (queue.length) {
    const path = queue.shift()!;
    if (pages.has(path)) continue;
    const page = await get(base, path);
    check(page.status === 200, `${mode} ${path}: HTTP ${page.status}`);
    check(page.headers.get('content-type')?.startsWith('text/html'), `${mode} ${path}: not HTML`);
    pages.set(path, page);
    const html = page.body;
    const bootstrap = html.indexOf('<script src="/theme.js"></script>');
    check(bootstrap >= 0 && bootstrap < html.indexOf('</head>'), `${mode} ${path}: missing early theme selection`);
    check(html.includes('class="theme-toggle"'), `${mode} ${path}: missing theme control`);
    if (path === '/') {
      for (const theme of ['dark', 'light']) {
        check(html.includes(`data-theme-image="${theme}"`), `${mode} /: missing ${theme} illustration`);
      }
    }
    check(/<meta name="robots" content="noindex,nofollow"\/?>/.test(html) === drafts, `${mode} ${path}: wrong indexing directive`);
    check(/noindex/.test(page.headers.get('x-robots-tag') ?? '') === drafts, `${mode} ${path}: wrong X-Robots-Tag`);
    check(html.includes('Local review · Includes drafts') === drafts, `${mode} ${path}: wrong review marker`);
    for (const { file, phrase } of sourceLeaks) {
      check(!html.includes(phrase), `${mode} ${path}: source file ${file} leaked`);
    }
    checkPolicy(page, `${mode} ${path}`);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!);
    check(new Set(ids).size === ids.length, `${mode} ${path}: duplicate HTML id`);
    const srcsetLinks = [...html.matchAll(SRCSET)].flatMap((m) =>
      m[1]!.split(',').map((entry) => entry.trim().split(/\s+/)[0]!).filter(Boolean)
    );
    const links = [...html.matchAll(PAGE_LINK), ...html.matchAll(SCRIPT_IMPORT)].map((m) => m[1]!.replaceAll('&amp;', '&')).concat(srcsetLinks);
    for (const link of links) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(link)) continue;
      const target = new URL(link, base + path);
      const key = target.pathname + target.search;
      if (target.hash) anchors.push([path, key, decodeURIComponent(target.hash.slice(1))]);
      if (target.pathname.endsWith('/')) { if (!pages.has(key)) queue.push(key); }
      else assets.add(target.pathname);
    }
  }
  for (const asset of assets) {
    const fetched = await get(base, asset);
    check(fetched.status === 200, `${mode} ${asset}: HTTP ${fetched.status}`);
  }
  for (const [from, target, id] of anchors) {
    check(pages.get(target)?.body.includes(` id="${id}"`), `${mode} ${from}: missing section ${target}#${id}`);
  }

  // Visibility, and no draft wording anywhere a reader can reach, data included.
  const everything = [...pages.values()].map((p) => p.body);
  for (const path of pages.keys()) {
    if (!path.includes('?')) everything.push((await get(base, `${path}__data.json`)).body);
  }
  for (const essay of essays) {
    const visible = visibleEssay(mode, essay);
    check(pages.has(`/${essay.id}/`) === visible, `${mode}: wrong essay visibility ${essay.id}`);
    if (!visible) {
      check((await get(base, `/${essay.id}/`)).status === 404, `${mode}: draft essay ${essay.id} is served`);
      for (const body of everything) check(!body.includes(htmlText(essay.title)) && !body.includes(essay.title), `${mode}: draft title leaked ${essay.id}`);
    }
  }
  const index = pages.get('/answers/')!.body;
  const rendered = [...index.matchAll(/<details\b[^>]*\bid="([^"]+)"[^>]*class="answer"/g)].map((m) => m[1]);
  for (const answer of answers) {
    const visible = visibleAnswer(mode, answer);
    const topic = answer.essay.split('/')[0];
    const guide = pages.get(`/${topic}/`)?.body;
    check(guide?.includes(`href="/answers/#${answer.id}"`) === visible, `${mode}: wrong topic link for ${answer.id}`);
    check(rendered.includes(answer.id) === visible, `${mode}: wrong answer visibility ${answer.id}`);
    if (visible) check(index.includes(`href="/${answer.essay}/#${answer.section}"`), `${mode}: missing context for ${answer.id}`);
    else for (const body of everything) check(!body.includes(htmlText(answer.question)) && !body.includes(htmlText(answer.answer)), `${mode}: draft answer leaked ${answer.id}`);
  }
  check(shownAnswers(index).length === rendered.length, `${mode} /answers/: some answers start hidden`);

  // Nothing but the site: no repository, build or release files over HTTP.
  for (const path of ['/content/answers.yaml', '/research/trinity/evidence.md', '/notes/trinity/README.md', '/templates/essay.md',
    '/library.json', '/build/library.json', '/REVISION', '/package.json', '/drizzle/0000_library.sql', '/.env', '/index.js', '/cli/bin/migrate.js']) {
    // Paths without a trailing slash are first redirected to one; follow that.
    check((await get(base, path, { redirect: 'follow' })).status === 404, `${mode} ${path}: served`);
  }
  return pages;
}

// --- The run ----------------------------------------------------------------
let cluster: Cluster | undefined;
const temporary: string[] = [contentRoot];
try {
  for (const file of readdirSync('build/client', { recursive: true, encoding: 'utf8' })) {
    check(!/\.(?:map|md|ya?ml|sql|json)$/.test(file) || file === '_app/version.json', `build/client/${file}: unexpected public file`);
  }

  cluster = await createCluster();
  const revision = randomBytes(20).toString('hex');
  const releaseDir = release(revision);
  temporary.push(releaseDir);
  const migration = cluster.env('migration');
  for (const attempt of [1, 2]) {
    const migrated = await run('build/cli/bin/migrate.js', releaseDir, migration);
    check(migrated.code === 0, `migrate (attempt ${attempt}): ${migrated.output}`);
    const publishedRun = await run('build/cli/bin/publish.js', releaseDir, migration);
    check(publishedRun.code === 0 && publishedRun.output.includes(`"created":${attempt === 1}`), `publish (attempt ${attempt}): ${publishedRun.output}`);
    check(!/Warning/.test(migrated.output + publishedRun.output), `migrate or publish (attempt ${attempt}) printed a warning: ${migrated.output}${publishedRun.output}`);
  }
  const changed = release(revision, JSON.stringify({ ...library, essays: library.essays.map((e) => ({ ...e, title: `${e.title}!` })) }));
  temporary.push(changed);
  const refused = await run('build/cli/bin/publish.js', changed, migration);
  check(refused.code !== 0 && refused.output.includes('already exists with different content'), `A changed republish was not refused: ${refused.output}`);
  const withoutOwner = await run('build/cli/bin/publish.js', releaseDir, { ...cluster.env('web'), DB_OWNER_ROLE: 'apologetics_owner' });
  check(withoutOwner.code !== 0, 'The web role could publish');

  const web = await cluster.client('web');
  for (const [statement, what] of [
    ["INSERT INTO app.editions (revision, digest) VALUES (repeat('a', 40), repeat('b', 64))", 'write'],
    ['SET ROLE apologetics_owner', 'become the owner'],
    ['CREATE TABLE app.probe (id int)', 'create a table'],
    ['SELECT count(*) FROM drizzle.__drizzle_migrations', 'read the migration journal']
  ] as const) {
    const allowed = await web.query(statement).then(() => true, () => false);
    check(!allowed, `The web role can ${what}`);
  }
  const counted = await web.query<{ essays: string; answers: string }>(
    'SELECT (SELECT count(*) FROM app.essays WHERE revision = $1) AS essays, (SELECT count(*) FROM app.answers WHERE revision = $1) AS answers', [revision]);
  check(Number(counted.rows[0]?.essays) === library.essays.length && Number(counted.rows[0]?.answers) === library.answers.length, 'The web role reads the wrong edition');
  await web.end();
  console.log(`database: migrated and published ${revision.slice(0, 12)} twice, refused a changed republish, web role read-only`);

  const production = await startServer({ APP_ENV: 'production', ...cluster.env('web') }, releaseDir);
  const productionPages = await crawl(production.base, 'production');
  const requests = await smoke({ base: production.base, library, revision });
  console.log(`production: ${productionPages.size} pages crawled, smoke check ${requests} requests`);

  const preview = await startServer({ APP_ENV: 'preview' }, contentRoot);
  const previewPages = await crawl(preview.base, 'preview');
  check(previewPages.size === productionPages.size, 'preview and production differ in pages');
  for (const [path, page] of productionPages) {
    const other = previewPages.get(path);
    check(other && other.body === page.body, `${path}: the PostgreSQL edition renders differently from the repository content`);
    check(other.headers.get('content-security-policy') === page.headers.get('content-security-policy'), `${path}: policies differ`);
  }
  console.log(`preview: ${previewPages.size} pages, byte-identical to production`);

  const review = await startServer({ APP_ENV: 'review' }, contentRoot);
  const reviewPages = await crawl(review.base, 'review');
  check(reviewPages.has('/trinity/zz-draft-check/'), 'review: the draft essay is not shown');
  console.log(`review: ${reviewPages.size} pages, drafts included and noindex`);

  // Outage: a fresh process cannot read its edition and says so honestly; the
  // running one keeps serving the edition it has (it never changes) but reports
  // the database. Both recover without a restart.
  cluster.stop();
  const fresh = await startServer({ APP_ENV: 'production', ...cluster.env('web') }, releaseDir);
  const down = await get(fresh.base, '/');
  check(down.status === 503 && down.headers.get('retry-after') === '60' && down.headers.get('cache-control') === 'no-store', `outage /: HTTP ${down.status}`);
  check((await get(fresh.base, '/about/')).status === 200, 'outage /about/: not served');
  check((await get(fresh.base, '/healthz')).status === 503, 'outage /healthz: not 503');
  check((await get(production.base, '/answers/')).status === 200, 'outage: the running server stopped serving its edition');
  check((await get(production.base, '/healthz')).status === 503, 'outage: the running server reports a healthy database');
  cluster.start();
  let recovered = false;
  for (let i = 0; i < 50 && !recovered; i++) {
    recovered = (await get(fresh.base, '/')).status === 200 && (await get(fresh.base, '/healthz')).status === 200;
    if (!recovered) await new Promise((r) => setTimeout(r, 200));
  }
  check(recovered, 'The site did not recover after PostgreSQL returned');
  check((await get(production.base, '/healthz')).body === `{"status":"ok","revision":"${revision}","database":"ok"}`, 'recovery /healthz');
  console.log('outage: 503 with Retry-After, cached edition kept serving, recovered without a restart');
  console.log('Verification passed.');
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  for (const server of servers) if (server.output.length) console.error(`--- server ${server.base}\n${server.output.join('')}`);
  process.exitCode = 1;
} finally {
  await Promise.all(servers.map((server) => server.stop()));
  cluster?.destroy();
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
}
