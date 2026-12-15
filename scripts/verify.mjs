// Inspect the actual output, including links generated from the answer index.
import { readdir, readFile } from 'node:fs/promises';
import { parse } from 'yaml';

const read = file => readFile(file, 'utf8');
const files = folder => readdir(folder, { recursive: true });
const check = (condition, problem) => { if (!condition) throw new Error(problem); };
const answers = parse(await read('content/answers.yaml'));
check(new Set(answers.map(a => a.id)).size === answers.length, 'Duplicate answer id');

const essays = [];
for (const path of await files('content/essays')) {
  if (!path.endsWith('.md')) continue;
  const source = await read('content/essays/' + path);
  const meta = source.match(/^---\r?\n([\s\S]+?)\r?\n---\r?\n/);
  check(meta && /^[a-z0-9-]+\/[a-z0-9-]+\.md$/.test(path), 'Check essay metadata or path ' + path);
  essays.push({ ...parse(meta[1]), id: path.slice(0, -3) });
}

for (const root of ['.review', 'dist']) {
  const preview = root === '.review';
  const visible = item => preview || item.status === 'published';
  const pages = new Map();
  const paths = new Set(await files(root));
  for (const path of paths) {
    check(!/^(?:notes|research|templates|content|\.private)\/|\.(?:md|ya?ml|map)$/.test(path), 'Unexpected artifact ' + path);
    if (!path.endsWith('.html')) continue;
    const html = await read(root + '/' + path);
    const url = '/' + path.replace(/index\.html$/, '');
    check(html.includes('noindex,nofollow') === preview, 'Check indexing directive on ' + url);
    check(!html.includes('Stephen, these are five'), 'Source note leaked to ' + path);
    check(!/<script(?![^>]* src=)|<style[ >]/i.test(html), 'Inline content would be blocked by Caddy on ' + url);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    check(new Set(ids).size === ids.length, 'Duplicate HTML id on ' + url);
    pages.set(url, {html, ids});
  }
  for (const [url, {html}] of pages) {
    for (const [, link] of html.matchAll(/<(?:a|link|img|script)\s[^>]*?(?:href|src)="([^"]+)"/g)) {
      if (!link.startsWith('/') && !link.startsWith('#')) continue;
      const target = new URL(link, 'https://apologetics.page' + url);
      const page = pages.get(target.pathname);
      check(page || paths.has(target.pathname.slice(1)), url + ' missing ' + link);
      if (target.hash) check(page?.ids.includes(decodeURIComponent(target.hash.slice(1))), url + ' missing section ' + link);
    }
  }
  for (const essay of essays) {
    check(pages.has('/' + essay.id + '/') === visible(essay), 'Wrong essay visibility ' + essay.id);
    if (!visible(essay)) for (const {html} of pages.values()) {
      check(!html.includes(essay.title), 'Draft title leaked ' + essay.id);
    }
  }
  const index = pages.get('/answers/');
  check(index, 'Missing answers page');
  for (const a of answers) {
    check(index.ids.includes(a.id) === visible(a), 'Wrong answer visibility ' + a.id);
    if (visible(a)) {
      const target = '/' + a.essay + '/#' + a.section;
      check(index.html.includes('href="' + target + '"'), 'Missing context for ' + a.id);
    } else {
      for (const {html} of pages.values()) {
        check(!html.includes(a.question) && !html.includes(a.answer), 'Draft answer leaked ' + a.id);
      }
    }
  }
  console.log(root, { pages: pages.size, essays: essays.filter(visible).length, answers: answers.filter(visible).length }, 'Links and visibility passed.');
}
