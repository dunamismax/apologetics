// Quick Answers search, shared by the server render (?q=… without JavaScript) and
// the browser's instant filter, so both always agree.
import { topicTitle, type Answer } from './library.js';

const IGNORED = new Set(['why', 'does', 'is', 'the', 'a', 'did', 'do', 'how', 'what', 'to', 'of', 'and', 'in']);

/** Lower case, no apostrophes, digits split from letters (13:32 → "13 32", 1John → "1 john"). */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Everything a reader might type to find an answer: topic, keywords, passage, category and text. */
export function searchText(answer: Pick<Answer, 'essay' | 'keywords' | 'passage' | 'category' | 'question' | 'answer'>): string {
  return normalize([topicTitle(answer.essay), ...answer.keywords, answer.passage, answer.category, answer.question, answer.answer].join(' '));
}

/**
 * A query with a digit is a reference: it must appear as whole words ("Mark 13:32"
 * does not match 13:320). Otherwise every word that carries meaning must appear.
 */
export function matches(text: string, query: string): boolean {
  const wanted = normalize(query);
  if (/\d/.test(wanted)) return ` ${text} `.includes(` ${wanted} `);
  return wanted.split(' ').filter((word) => !IGNORED.has(word)).every((word) => text.includes(word));
}

/** The categories offered as filters, in alphabetical order. */
export const categories = (answers: readonly { category: string }[]): string[] => [...new Set(answers.map((a) => a.category))].sort();

export function countLabel(count: number): string {
  if (!count) return 'No matches. Try a shorter phrase or another passage.';
  return `${count} ${count === 1 ? 'answer' : 'answers'}`;
}
