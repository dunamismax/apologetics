// Reading and writing one published edition of the library.
import { asc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sortLibrary, type Library } from '../../library.js';
import { answers, editions, essays, sections } from './schema.js';

/** The edition published for `revision`, or null when there is none. */
export async function readEdition(db: NodePgDatabase, revision: string): Promise<Library | null> {
  const [edition] = await db.select({ revision: editions.revision }).from(editions).where(eq(editions.revision, revision));
  if (!edition) return null;
  // One query at a time: bin/publish.ts reads through a single client, which
  // node-postgres does not allow to run queries concurrently.
  const essayRows = await db.select().from(essays).where(eq(essays.revision, revision));
  const sectionRows = await db.select().from(sections).where(eq(sections.revision, revision)).orderBy(asc(sections.essay), asc(sections.position));
  const answerRows = await db.select().from(answers).where(eq(answers.revision, revision));
  return sortLibrary({
    essays: essayRows.map((row) => ({
      id: row.id,
      status: 'published',
      title: row.title,
      description: row.description,
      featured: row.featured,
      minutes: row.minutes,
      html: row.html,
      sections: sectionRows.filter((s) => s.essay === row.id).map((s) => ({ anchor: s.anchor, heading: s.heading }))
    })),
    answers: answerRows.map((row) => ({
      id: row.id,
      status: 'published',
      essay: row.essay,
      section: row.section,
      order: row.position,
      category: row.category,
      passage: row.passage,
      question: row.question,
      answer: row.answer,
      keywords: row.keywords
    }))
  });
}

/**
 * Inserts `library` as the edition for `revision`, in one transaction. An
 * edition is never changed: publishing the same revision again is accepted only
 * when its digest matches, and then changes nothing.
 */
export async function writeEdition(db: NodePgDatabase, revision: string, digest: string, library: Library): Promise<boolean> {
  if (library.essays.some((e) => e.status !== 'published') || library.answers.some((a) => a.status !== 'published')) {
    throw new Error('Only published essays and answers can enter an edition');
  }
  return db.transaction(async (tx) => {
    // One publisher at a time for a given revision; the row lock waits for the other.
    const [existing] = await tx.select({ digest: editions.digest }).from(editions).where(eq(editions.revision, revision)).for('update');
    if (existing) {
      if (existing.digest !== digest) throw new Error(`An edition for ${revision} already exists with different content`);
      return false;
    }
    await tx.insert(editions).values({ revision, digest });
    if (library.essays.length) {
      await tx.insert(essays).values(library.essays.map((e) => ({
        revision, id: e.id, title: e.title, description: e.description, featured: e.featured, minutes: e.minutes, html: e.html
      })));
    }
    const sectionRows = library.essays.flatMap((e) => e.sections.map((s, position) => ({
      revision, essay: e.id, position, anchor: s.anchor, heading: s.heading
    })));
    if (sectionRows.length) await tx.insert(sections).values(sectionRows);
    if (library.answers.length) {
      await tx.insert(answers).values(library.answers.map((a) => ({
        revision, id: a.id, essay: a.essay, section: a.section, position: a.order, category: a.category,
        passage: a.passage, question: a.question, answer: a.answer, keywords: a.keywords
      })));
    }
    return true;
  });
}
