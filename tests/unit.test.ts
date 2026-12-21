// Unit tests: `pnpm test` compiles them to build/cli/tests and runs them with node --test.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { answerHref, publishedOnly, sortLibrary, type Answer, type Essay } from '../src/lib/library.js';
import { formatReference, parseReference, passageIndex } from '../src/lib/passages.js';
import { categories, categoryAnchor, countLabel, matches, normalize, searchText } from '../src/lib/search.js';
import { compileLibrary, minutes, renderMarkdown } from '../src/lib/server/content.js';

const answer = (fields: Partial<Answer>): Answer => ({
  id: 'unknown-hour', status: 'published', essay: 'trinity/deity-of-christ', section: 'the-hour-the-son-does-not-know',
  order: 1, category: 'Knowledge', passage: 'Mark 13:32', question: 'Why didn’t Jesus know the day or the hour?',
  answer: 'Jesus includes himself among those who do not know.', keywords: ['omniscience', 'Luke 2:52'], ...fields
});
const essay = (fields: Partial<Essay>): Essay => ({
  id: 'trinity/deity-of-christ', status: 'published', title: 'T', description: 'D', featured: false, minutes: 1,
  html: '<p>x</p>', sections: [], ...fields
});

test('normalize splits references and drops apostrophes', () => {
  assert.equal(normalize('Didn’t Jesus know? Mark 13:32, 1John'), 'didnt jesus know mark 13 32 1 john');
});

test('a reference matches whole words only', () => {
  const text = searchText(answer({}));
  assert.ok(matches(text, 'Mark 13:32'));
  assert.ok(matches(text, 'mark 13'));
  assert.ok(!matches(text, 'Mark 13:3'));
  assert.ok(matches(text, 'Luke 2:52'));
});

test('words must all appear, ignoring common question words', () => {
  const text = searchText(answer({}));
  assert.ok(matches(text, 'Why did Jesus know'));
  assert.ok(matches(text, 'omniscience'));
  assert.ok(matches(text, 'the Trinity'), 'the topic title is searchable');
  assert.ok(!matches(text, 'omniscience prayer'));
  assert.ok(matches(text, ''), 'an empty query matches everything');
  assert.ok(matches(text, '   '), 'a whitespace query matches everything');
  assert.ok(!matches(text, 'why is it'), 'an all-stopword query matches nothing');
  assert.ok(!matches(text, "why didn't"), 'a contraction-only stopword query matches nothing');
});

test('non-numeric terms match word prefixes without substring false positives', () => {
  const text = searchText(answer({ question: 'Why does a person pray?', answer: 'There is another reason for praying.', keywords: ['prayer'] }));
  assert.ok(matches(text, 'pray'));
  assert.ok(matches(text, 'praying'));
  assert.ok(matches(text, 'prayer'));
  assert.ok(!matches(text, 'son'), 'son must not match person or reason');
  assert.ok(!matches(text, 'on'), 'on must not match person or reason');
});

test('spelled-out and numeric cardinals work without breaking verse references', () => {
  const threeGods = searchText(answer({ passage: 'Romans 8:11', question: 'Why don’t three persons make three gods?', answer: 'One God in three persons.', keywords: ['three in one', 'one God'] }));
  const john17 = searchText(answer({ passage: 'John 17:3', question: 'Why does Jesus call the Father the only true God?', answer: 'Jesus prays to the Father.', keywords: ['John 17:3'] }));
  assert.ok(matches(threeGods, '3 gods'));
  assert.ok(matches(threeGods, '3 in 1'));
  assert.ok(matches(threeGods, '1 god'));
  assert.ok(!matches(john17, '3 gods'), '3 gods must not match verse 3');
  assert.ok(matches(john17, 'John 17:3 Father'), 'verse followed by a word stays a verse reference');
});

test('references stay intact alongside keywords and abbreviated book names', () => {
  const text = searchText(answer({
    keywords: ['1 Corinthians 15:28', 'John 16:13–15', 'Luke 2:52', 'Deuteronomy 6:4', 'Proverbs 1:20', 'Genesis 1:26', 'Exodus 23:20', '1 Peter 3:15', 'Psalm 107']
  }));
  assert.ok(matches(text, 'hour Mk.13:32'));
  assert.ok(matches(text, '1Cor 15:28 Jesus'));
  assert.ok(matches(text, '1 Cor'));
  assert.ok(matches(text, 'Jn 16:13-15'));
  assert.ok(matches(text, 'Mk 13:32 Lk 2:52'));
  assert.ok(matches(text, 'Deut 6:4'));
  assert.ok(matches(text, 'Prov 1:20'));
  assert.ok(matches(text, 'Gen 1:26'));
  assert.ok(matches(text, 'Ex 23:20'));
  assert.ok(matches(text, '1 Pet 3:15'));
  assert.ok(matches(text, 'Psa 107'));
  assert.ok(!matches(text, 'hour Mk 13:3'));
  assert.ok(!matches(text, 'Mark 2:52'));
  assert.ok(!matches(text, '2 Cor 15:28'));
  assert.ok(!matches(text, 'Mk 13:32 resurrection'));
  assert.equal(normalize('Phil spoke'), 'phil spoke');
});

test('categories, anchors and the count label', () => {
  assert.deepEqual(categories([answer({ category: 'Prayer' }), answer({ category: 'Identity' }), answer({ category: 'Prayer' })]), ['Identity', 'Prayer']);
  assert.equal(categoryAnchor('Holy Spirit'), 'holy-spirit');
  assert.equal(categoryAnchor('Knowledge'), 'knowledge');
  assert.equal(countLabel(1), '1 answer');
  assert.equal(countLabel(13), '13 answers');
  assert.match(countLabel(0), /^No matches/);
});

test('sorting puts the featured essay first and answers in order', () => {
  const sorted = sortLibrary({
    essays: [essay({ id: 'trinity/a' }), essay({ id: 'trinity/b', featured: true })],
    answers: [answer({ id: 'b', order: 2 }), answer({ id: 'c', order: 1 }), answer({ id: 'a', order: 2 })]
  });
  assert.deepEqual(sorted.essays.map((e) => e.id), ['trinity/b', 'trinity/a']);
  assert.deepEqual(sorted.answers.map((a) => a.id), ['c', 'a', 'b']);
});

test('references parse and format, and anything else is refused', () => {
  const label = (text: string) => { const reference = parseReference(text); return reference && formatReference(reference); };
  assert.equal(label('Mark 13:24-37'), 'Mark 13:24–37');
  assert.equal(label('Mark 13:24–37'), 'Mark 13:24–37');
  assert.equal(label('1 Corinthians 8:6'), '1 Corinthians 8:6');
  assert.equal(label('John 14'), 'John 14');
  assert.equal(label('Jude 1:5-7'), 'Jude 5–7', 'a one-chapter book drops its chapter');
  for (const text of ['Philo 3:1', 'John', 'john 3:16', 'the Gospel of John 3:16', '']) assert.equal(parseReference(text), null);
});

test('the Scripture index follows the Bible, joins equal passages and points at sections', () => {
  const link = (search: string) => `<a href="https://www.biblegateway.com/passage/?search=${search}&#x26;version=ESV">x</a>`;
  const html = `<p>${link('John+20%3A28')}</p><h2 id="first">First</h2><p>${link('Mark+13%3A32')} ${link('Mark+13%3A32')} ${link('Mark+4%3A41')}`
    + `<a href="https://www.biblegateway.com/passage/?search=Exodus+3&#x26;version=NET">note</a></p>`;
  const library = { essays: [essay({ title: 'Essay', html, sections: [{ anchor: 'first', heading: 'First' }] })], answers: [answer({}), answer({ id: 'creation', passage: 'Genesis 1:1' })] };
  const index = passageIndex(library);
  assert.deepEqual(index.map((book) => [book.name, book.testament, book.passages.map((passage) => passage.label)]), [
    ['Genesis', 'Old Testament', ['Genesis 1:1']],
    ['Mark', 'New Testament', ['Mark 4:41', 'Mark 13:32']],
    ['John', 'New Testament', ['John 20:28']]
  ], 'a link to another translation is left out');
  assert.deepEqual(index[1]!.passages[1]!.entries.map((entry) => entry.href), ['/answers/#unknown-hour', '/trinity/deity-of-christ/#first']);
  assert.deepEqual(index[2]!.passages[0]!.entries.map((entry) => entry.href), ['/trinity/deity-of-christ/']);
});

test('every passage in the repository content reaches the index', async () => {
  const library = await compileLibrary();
  const index = passageIndex(library);
  const answers = index.flatMap((book) => book.passages).flatMap((passage) => passage.entries).filter((entry) => entry.kind === 'answer');
  assert.equal(answers.length, library.answers.length);
  const links = library.essays.flatMap((item) => [...item.html.matchAll(/passage\/\?search=([^"&]+)&(?:amp;|#x26;)?version=ESV/g)]);
  for (const [, search] of links) assert.ok(parseReference(decodeURIComponent(search!.replaceAll('+', ' '))), `unreadable reference ${search}`);
});

test('publishedOnly keeps no drafts and no answer of a draft essay', () => {
  const library = publishedOnly({
    essays: [essay({ id: 'trinity/a' }), essay({ id: 'trinity/b', status: 'draft' })],
    answers: [answer({ id: 'x', essay: 'trinity/a' }), answer({ id: 'y', essay: 'trinity/a', status: 'draft' }), answer({ id: 'z', essay: 'trinity/b' })]
  });
  assert.deepEqual(library.essays.map((e) => e.id), ['trinity/a']);
  assert.deepEqual(library.answers.map((a) => a.id), ['x']);
  assert.equal(answerHref(answer({})), '/trinity/deity-of-christ/#the-hour-the-son-does-not-know');
});

test('Markdown renders with the section IDs the published answers rely on', async () => {
  const { html, sections } = await renderMarkdown('Intro & more\n\n## Could Jesus be God’s representative?\n\n> A quote  \n> — [John 20:28](https://example.org/?a=1&b=2)\n\n## A greater Father\n', 'test');
  assert.deepEqual(sections, [
    { anchor: 'could-jesus-be-gods-representative', heading: 'Could Jesus be God’s representative?' },
    { anchor: 'a-greater-father', heading: 'A greater Father' }
  ]);
  assert.match(html, /<p>Intro &amp; more<\/p>/);
  assert.match(html, /href="https:\/\/example.org\/\?a=1&amp;b=2"/);
  assert.match(html, /<br>/);
  await assert.rejects(renderMarkdown('Hello <span>x</span>', 'test'), /raw HTML/);
});

test('reading time follows the Markdown word count', () => {
  assert.equal(minutes('word '.repeat(210).trim()), 1);
  assert.equal(minutes('word '.repeat(211).trim()), 2);
});

async function fixture(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'apologetics-content-'));
  for (const [path, body] of Object.entries(files)) {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), body);
  }
  return root;
}

const essayFile = (status: string) => `---\ntitle: A title\ndescription: A description.\nstatus: ${status}\n---\n\nText.\n\n## The argument\n\nMore.\n`;
const answerFile = (fields: string) => `- id: a-question\n  status: published\n  essay: trinity/example\n  section: the-argument\n  order: 1\n  category: Identity\n  passage: John 1:3\n  question: Q?\n  answer: A.\n${fields}`;

test('compileLibrary accepts valid content and enforces every link rule', async (t) => {
  const cases: [string, Record<string, string>, RegExp | null][] = [
    ['valid', { 'essays/trinity/example.md': essayFile('published'), 'answers.yaml': answerFile('') }, null],
    ['unregistered topic', { 'essays/other/example.md': essayFile('published'), 'answers.yaml': '[]' }, /registered topic/],
    ['nested path', { 'essays/trinity/x/example.md': essayFile('published'), 'answers.yaml': '[]' }, /registered topic/],
    ['unknown frontmatter key', { 'essays/trinity/example.md': essayFile('published').replace('status', 'author: me\nstatus'), 'answers.yaml': '[]' }, /author/],
    ['draft parent', { 'essays/trinity/example.md': essayFile('draft'), 'answers.yaml': answerFile('') }, /is a draft/],
    ['missing section', { 'essays/trinity/example.md': essayFile('published'), 'answers.yaml': answerFile('').replace('the-argument', 'elsewhere') }, /not a section/],
    ['missing essay', { 'essays/trinity/example.md': essayFile('published'), 'answers.yaml': answerFile('').replace('trinity/example', 'trinity/other') }, /missing essay/],
    ['duplicate id', { 'essays/trinity/example.md': essayFile('published'), 'answers.yaml': answerFile('') + answerFile('').replace('order: 1', 'order: 2') }, /duplicate id/],
    ['bad order', { 'essays/trinity/example.md': essayFile('published'), 'answers.yaml': answerFile('').replace('order: 1', 'order: 0') }, /order/]
  ];
  for (const [name, files, problem] of cases) {
    await t.test(name, async () => {
      const root = await fixture(files);
      try {
        if (problem) await assert.rejects(compileLibrary(root), problem);
        else {
          const library = await compileLibrary(root);
          assert.equal(library.essays[0]?.status, 'published');
          assert.equal(library.answers[0]?.status, 'published');
          assert.deepEqual(library.answers[0]?.keywords, []);
        }
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    });
  }
});

test('the repository content compiles, and every answer points at a real section', async () => {
  const library = await compileLibrary();
  assert.ok(library.essays.length > 0);
  for (const a of library.answers) {
    const parent = library.essays.find((e) => e.id === a.essay);
    assert.ok(parent?.sections.some((s) => s.anchor === a.section), a.id);
    assert.ok(matches(searchText(a), a.passage), a.passage);
    assert.ok(matches(searchText(a), a.question), a.question);
  }
  // The Markdown source and the compiled library agree on what is published.
  const yaml = await readFile('content/answers.yaml', 'utf8');
  assert.equal((yaml.match(/^\s*status: published$/gm) ?? []).length, library.answers.filter((a) => a.status === 'published').length);
});
