// Quick Answers search, shared by the server render (?q=… without JavaScript) and
// the browser's instant filter, so both always agree.
import { topicTitle, type Answer } from './library.js';

const IGNORED = new Set([
  'why', 'does', 'is', 'the', 'a', 'did', 'do', 'how', 'what', 'who', 'to', 'of', 'and', 'in', 'for',
  'if', 'was', 'be', 'can', 'could', 'about', 'it', 'there', 'not',
  'didnt', 'dont', 'doesnt', 'isnt', 'arent', 'cant'
]);

// Only expand abbreviations before a chapter number (or a numbered book prefix),
// so ordinary words stay searchable.
const BOOKS = new Map(Object.entries({
  gen: 'genesis', ex: 'exodus', exod: 'exodus', lev: 'leviticus', num: 'numbers',
  deut: 'deuteronomy', dt: 'deuteronomy', josh: 'joshua', judg: 'judges', jdg: 'judges',
  sam: 'samuel', kgs: 'kings', ki: 'kings', chr: 'chronicles', chron: 'chronicles',
  neh: 'nehemiah', esth: 'esther', ps: 'psalm', psa: 'psalm', pss: 'psalm', psalms: 'psalm',
  prov: 'proverbs', pr: 'proverbs', prv: 'proverbs', eccl: 'ecclesiastes', ecc: 'ecclesiastes',
  isa: 'isaiah', jer: 'jeremiah', lam: 'lamentations', ezek: 'ezekiel', eze: 'ezekiel',
  dan: 'daniel', hos: 'hosea', obad: 'obadiah', mic: 'micah', nah: 'nahum',
  hab: 'habakkuk', zeph: 'zephaniah', hag: 'haggai', zech: 'zechariah', mal: 'malachi',
  mt: 'matthew', matt: 'matthew', mk: 'mark', mrk: 'mark', lk: 'luke', luk: 'luke',
  jn: 'john', joh: 'john', jhn: 'john', act: 'acts', rom: 'romans', rm: 'romans',
  cor: 'corinthians', gal: 'galatians', eph: 'ephesians', phil: 'philippians', php: 'philippians',
  col: 'colossians', thess: 'thessalonians', th: 'thessalonians', tim: 'timothy', tit: 'titus',
  phlm: 'philemon', phm: 'philemon', heb: 'hebrews', jas: 'james', jam: 'james',
  pet: 'peter', pe: 'peter', pt: 'peter', jd: 'jude', rev: 'revelation', rv: 'revelation'
}));

const NUMBERED_BOOKS = new Set([
  'samuel', 'kings', 'chronicles', 'corinthians', 'thessalonians', 'timothy', 'peter', 'john'
]);

const NUMBER_WORDS = new Map(Object.entries({
  '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five',
  '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine'
}));

/** Lower case, no apostrophes, digits split from letters (13:32 → "13 32", 1John → "1 john"). */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\b[a-z]+(?= \d)/g, (book) => BOOKS.get(book) ?? book)
    .replace(/\b([123]) ([a-z]+)\b/g, (match, num: string, word: string) => {
      const expanded = BOOKS.get(word) ?? word;
      return NUMBERED_BOOKS.has(expanded) ? `${num} ${expanded}` : match;
    });
}

/** Everything a reader might type to find an answer: topic, keywords, passage, category and text. */
export function searchText(answer: Pick<Answer, 'essay' | 'keywords' | 'passage' | 'category' | 'question' | 'answer'>): string {
  return normalize([topicTitle(answer.essay), ...answer.keywords, answer.passage, answer.category, answer.question, answer.answer].join(' '));
}

// Keep a book and its numbers together even when the reader adds other words.
// "hour Mk 13:32" must find the verse, "Mark 13:3" must not find 13:32, and
// "3 gods" must search for "three gods" rather than verse 3.
export function matches(text: string, query: string): boolean {
  const raw = normalize(query);
  if (!raw) return true;
  const padded = ` ${text} `;
  const tokens = raw.split(' ');
  const terms: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    const token = tokens[i]!;
    if (/^[123]$/.test(token) && i + 1 < tokens.length && NUMBERED_BOOKS.has(tokens[i + 1]!)) {
      let end = i + 2;
      while (end < tokens.length && /^\d+$/.test(tokens[end]!)) end++;
      terms.push(tokens.slice(i, end).join(' '));
      i = end;
      continue;
    }
    if (/^[a-z]+$/.test(token) && !IGNORED.has(token) && i + 1 < tokens.length && /^\d+$/.test(tokens[i + 1]!)) {
      let end = i + 2;
      while (end < tokens.length && /^\d+$/.test(tokens[end]!)) end++;
      terms.push(tokens.slice(i, end).join(' '));
      i = end;
      continue;
    }
    if (/^\d+$/.test(token)) {
      let end = i + 1;
      while (end < tokens.length && /^\d+$/.test(tokens[end]!)) end++;
      const span = tokens.slice(i, end).join(' ');
      terms.push(NUMBER_WORDS.get(span) ?? span);
      i = end;
      continue;
    }
    terms.push(token);
    i++;
  }
  const active = terms.filter((term) => /\d/.test(term) || !IGNORED.has(term));
  if (!active.length) return false;
  return active.every((term) => (/\d/.test(term) ? padded.includes(` ${term} `) : padded.includes(` ${term}`)));
}

/** The categories offered as filters, in alphabetical order. */
export const categories = (answers: readonly { category: string }[]): string[] => [...new Set(answers.map((a) => a.category))].sort();

/** Semantic anchor slug for a category heading on a topic page. */
export const categoryAnchor = (category: string): string =>
  category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function countLabel(count: number): string {
  if (!count) return 'No matches. Try a shorter phrase or another passage.';
  return `${count} ${count === 1 ? 'answer' : 'answers'}`;
}
