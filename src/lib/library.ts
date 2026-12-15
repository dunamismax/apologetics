// The reading library: what every page renders, whether it was compiled from the
// repository (development, review, preview) or read from PostgreSQL (production).
import { topics, type Topic } from './topics.js';

export type Status = 'draft' | 'published';

/** A level-two heading of an essay: the outline and the targets of short answers. */
export interface Section {
  anchor: string;
  heading: string;
}

export interface Essay {
  /** `<topic>/<slug>`, which is also the public path without its slashes. */
  id: string;
  status: Status;
  title: string;
  description: string;
  featured: boolean;
  minutes: number;
  /** Rendered from the essay's Markdown at build time; trusted, never user input. */
  html: string;
  sections: Section[];
}

export interface Answer {
  id: string;
  status: Status;
  essay: string;
  section: string;
  order: number;
  category: string;
  passage: string;
  question: string;
  answer: string;
  keywords: string[];
}

export interface Library {
  essays: Essay[];
  answers: Answer[];
}

export const topicOf = (essayId: string): Topic => essayId.split('/')[0] as Topic;
export const topicTitle = (essayId: string): string => topics[topicOf(essayId)].title;
export const essayHref = (essayId: string): string => `/${essayId}/`;
export const answerHref = (answer: Pick<Answer, 'essay' | 'section'>): string => `/${answer.essay}/#${answer.section}`;

/**
 * The featured essay first, then by path; short answers by their order, then id.
 * Every record is rebuilt with the same fields in the same order, whichever source
 * it came from, so pages (and the data they carry) are identical byte for byte.
 */
export function sortLibrary(library: Library): Library {
  return {
    essays: library.essays
      .map((e): Essay => ({
        id: e.id, status: e.status, title: e.title, description: e.description, featured: e.featured,
        minutes: e.minutes, html: e.html, sections: e.sections.map((s) => ({ anchor: s.anchor, heading: s.heading }))
      }))
      .sort((a, b) => Number(b.featured) - Number(a.featured) || compare(a.id, b.id)),
    answers: library.answers
      .map((a): Answer => ({
        id: a.id, status: a.status, essay: a.essay, section: a.section, order: a.order, category: a.category,
        passage: a.passage, question: a.question, answer: a.answer, keywords: [...a.keywords]
      }))
      .sort((a, b) => a.order - b.order || compare(a.id, b.id))
  };
}

/** Only what may be published: published essays, and published answers whose essay is published. */
export function publishedOnly(library: Library): Library {
  const essays = library.essays.filter((essay) => essay.status === 'published');
  const ids = new Set(essays.map((essay) => essay.id));
  return { essays, answers: library.answers.filter((a) => a.status === 'published' && ids.has(a.essay)) };
}

// Code-point order, so the sort never depends on the host's locale.
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
