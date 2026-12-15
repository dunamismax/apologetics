// The published library in PostgreSQL. Each release publishes one immutable
// edition, keyed by its commit, and the running site reads only the edition of
// its own REVISION. So a release being checked as a candidate never changes what
// the release still serving shows, and nothing is ever updated in place.
// Reviewed SQL lives in drizzle/; grants that Drizzle cannot express are
// appended there by hand.
import { sql } from 'drizzle-orm';
import { boolean, char, check, foreignKey, integer, pgSchema, primaryKey, text, timestamp, unique } from 'drizzle-orm/pg-core';

export const app = pgSchema('app');

export const editions = app.table(
  'editions',
  {
    revision: char('revision', { length: 40 }).primaryKey(),
    /** SHA-256 of the release's build/library.json, so a republish must be byte-identical. */
    digest: char('digest', { length: 64 }).notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
  },
  (t) => [
    check('editions_revision_check', sql`${t.revision} ~ '^[0-9a-f]{40}$'`),
    check('editions_digest_check', sql`${t.digest} ~ '^[0-9a-f]{64}$'`)
  ]
);

export const essays = app.table(
  'essays',
  {
    revision: char('revision', { length: 40 }).notNull(),
    id: text('id').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    featured: boolean('featured').notNull(),
    minutes: integer('minutes').notNull(),
    html: text('html').notNull()
  },
  (t) => [
    primaryKey({ name: 'essays_pkey', columns: [t.revision, t.id] }),
    foreignKey({ name: 'essays_revision_fkey', columns: [t.revision], foreignColumns: [editions.revision] }),
    check('essays_id_check', sql`${t.id} ~ '^[a-z0-9]+(-[a-z0-9]+)*/[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('essays_minutes_check', sql`${t.minutes} > 0`)
  ]
);

export const sections = app.table(
  'sections',
  {
    revision: char('revision', { length: 40 }).notNull(),
    essay: text('essay').notNull(),
    position: integer('position').notNull(),
    anchor: text('anchor').notNull(),
    heading: text('heading').notNull()
  },
  (t) => [
    primaryKey({ name: 'sections_pkey', columns: [t.revision, t.essay, t.position] }),
    unique('sections_anchor_key').on(t.revision, t.essay, t.anchor),
    foreignKey({ name: 'sections_essay_fkey', columns: [t.revision, t.essay], foreignColumns: [essays.revision, essays.id] }),
    check('sections_anchor_check', sql`${t.anchor} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('sections_position_check', sql`${t.position} >= 0`)
  ]
);

export const answers = app.table(
  'answers',
  {
    revision: char('revision', { length: 40 }).notNull(),
    id: text('id').notNull(),
    essay: text('essay').notNull(),
    section: text('section').notNull(),
    /** The `order` of content/answers.yaml (a reserved word in SQL). */
    position: integer('position').notNull(),
    category: text('category').notNull(),
    passage: text('passage').notNull(),
    question: text('question').notNull(),
    answer: text('answer').notNull(),
    keywords: text('keywords').array().notNull()
  },
  (t) => [
    primaryKey({ name: 'answers_pkey', columns: [t.revision, t.id] }),
    // A short answer always points at a real section of a published essay.
    foreignKey({
      name: 'answers_section_fkey',
      columns: [t.revision, t.essay, t.section],
      foreignColumns: [sections.revision, sections.essay, sections.anchor]
    }),
    check('answers_id_check', sql`${t.id} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('answers_position_check', sql`${t.position} > 0`)
  ]
);
