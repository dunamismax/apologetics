// The Scripture index: every passage a short answer explains or an essay links to
// in the ESV, in the order of the Bible. It is derived from the library, so the
// repository and a database edition always produce the same page.
import { answerHref, essayHref, type Library } from './library.js';

const OLD_TESTAMENT = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
  '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalm', 'Proverbs',
  'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi'
];
const NEW_TESTAMENT = [
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon',
  'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'
];
const BOOKS = [...OLD_TESTAMENT, ...NEW_TESTAMENT];
const ONE_CHAPTER = new Set(['Obadiah', 'Philemon', '2 John', '3 John', 'Jude']);

export interface Reference {
  book: string;
  chapter: number;
  /** First verse, or 0 for a whole chapter. */
  verse: number;
  /** Last verse of a range in the same chapter, or the first verse again. */
  end: number;
}

export interface PassageEntry {
  kind: 'answer' | 'essay';
  title: string;
  /** The essay a section belongs to; empty for an answer. */
  source: string;
  href: string;
}

export interface Passage {
  label: string;
  read: string;
  entries: PassageEntry[];
}

export interface PassageBook {
  name: string;
  anchor: string;
  testament: 'Old Testament' | 'New Testament';
  passages: Passage[];
}

/** `Mark 13:24-37`, `John 14`, `Acts 5:3–4`; null for anything else. */
export function parseReference(text: string): Reference | null {
  const match = /^((?:[123] )?[A-Z][A-Za-z ]*?) (\d+)(?::(\d+)(?:[-–](\d+))?)?$/.exec(text.trim());
  if (!match || !BOOKS.includes(match[1]!)) return null;
  const verse = Number(match[3] ?? 0);
  return { book: match[1]!, chapter: Number(match[2]), verse, end: Number(match[4] ?? verse) };
}

export function formatReference({ book, chapter, verse, end }: Reference): string {
  if (!verse) return `${book} ${chapter}`;
  const place = ONE_CHAPTER.has(book) ? '' : `${chapter}:`;
  return `${book} ${place}${verse}${end > verse ? `–${end}` : ''}`;
}

const readHref = ({ book, chapter, verse, end }: Reference): string => {
  const place = verse ? `:${verse}${end > verse ? `-${end}` : ''}` : '';
  return `https://www.biblegateway.com/passage/?${new URLSearchParams({ search: `${book} ${chapter}${place}`, version: 'ESV' }).toString()}`;
};

export const bookAnchor = (book: string): string => book.toLowerCase().replaceAll(' ', '-');

// Rendered essays hold their section headings and ESV links in reading order.
const HEADING_OR_LINK = /<h2 id="([^"]+)">|href="https:\/\/www\.biblegateway\.com\/passage\/\?search=([^"&]+)&(?:amp;|#x26;)?version=ESV"/g;

export function passageIndex({ essays, answers }: Library): PassageBook[] {
  const found = new Map<string, { reference: Reference; entries: PassageEntry[] }>();
  const add = (text: string, entry: PassageEntry): void => {
    const reference = parseReference(text);
    if (!reference) return;
    const label = formatReference(reference);
    const passage = found.get(label) ?? { reference, entries: [] };
    if (!passage.entries.some((known) => known.href === entry.href)) passage.entries.push(entry);
    found.set(label, passage);
  };

  for (const answer of answers) {
    add(answer.passage, { kind: 'answer', title: answer.question, source: '', href: `/answers/#${answer.id}` });
  }
  for (const essay of essays) {
    let entry: PassageEntry = { kind: 'essay', title: 'Opening', source: essay.title, href: essayHref(essay.id) };
    for (const [, anchor, search] of essay.html.matchAll(HEADING_OR_LINK)) {
      if (anchor) {
        const heading = essay.sections.find((section) => section.anchor === anchor)?.heading ?? essay.title;
        entry = { kind: 'essay', title: heading, source: essay.title, href: answerHref({ essay: essay.id, section: anchor }) };
      } else if (search) {
        add(decodeURIComponent(search.replaceAll('+', ' ')), entry);
      }
    }
  }

  const passages = [...found.entries()].sort(([, { reference: a }], [, { reference: b }]) =>
    BOOKS.indexOf(a.book) - BOOKS.indexOf(b.book) || a.chapter - b.chapter || a.verse - b.verse || a.end - b.end);
  const books = new Map<string, PassageBook>();
  for (const [label, { reference, entries }] of passages) {
    const { book: name } = reference;
    const book = books.get(name) ?? {
      name, anchor: bookAnchor(name),
      testament: OLD_TESTAMENT.includes(name) ? 'Old Testament' : 'New Testament',
      passages: []
    };
    book.passages.push({ label, read: readHref(reference), entries });
    books.set(name, book);
  }
  return [...books.values()];
}
