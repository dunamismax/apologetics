// Quick Answers search, shared by the server render (?q=… without JavaScript) and
// the browser's instant filter, so both always agree.
import { topicTitle, type Answer } from './library.js';

const IGNORED = new Set(['why', 'does', 'is', 'the', 'a', 'did', 'do', 'how', 'what', 'to', 'of', 'and', 'in', 'if', 'was', 'be', 'can', 'could', 'about', 'it', 'there', 'didnt']);

// Only expand abbreviations before a chapter number, so ordinary words stay searchable.
const BOOKS = new Map(Object.entries({
  mt: 'matthew', matt: 'matthew', mk: 'mark', mrk: 'mark', lk: 'luke', jn: 'john', joh: 'john',
  rom: 'romans', cor: 'corinthians', phil: 'philippians', heb: 'hebrews', rev: 'revelation',
  ps: 'psalm', isa: 'isaiah', dan: 'daniel', chr: 'chronicles', chron: 'chronicles'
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
    .replace(/\b[a-z]+(?= \d)/g, (book) => BOOKS.get(book) ?? book);
}

/** Everything a reader might type to find an answer: topic, keywords, passage, category and text. */
export function searchText(answer: Pick<Answer, 'essay' | 'keywords' | 'passage' | 'category' | 'question' | 'answer'>): string {
  return normalize([topicTitle(answer.essay), ...answer.keywords, answer.passage, answer.category, answer.question, answer.answer].join(' '));
}

// Keep a book and its numbers together even when the reader adds other words.
// "hour Mk 13:32" must find the verse, but "Mark 13:3" must not find 13:32.
export function matches(text: string, query: string): boolean {
  const terms = normalize(query).match(/(?:[123] )?[a-z]+ \d+(?: \d+)*|\d+(?: \d+)*|[a-z]+/g) ?? [];
  return terms.every((term) => {
    if (/\d/.test(term)) return ` ${text} `.includes(` ${term} `);
    return IGNORED.has(term) || text.includes(term);
  });
}

/** The categories offered as filters, in alphabetical order. */
export const categories = (answers: readonly { category: string }[]): string[] => [...new Set(answers.map((a) => a.category))].sort();

export function countLabel(count: number): string {
  if (!count) return 'No matches. Try a shorter phrase or another passage.';
  return `${count} ${count === 1 ? 'answer' : 'answers'}`;
}
