// Where the pages' library comes from. The site runs in one of four modes:
//   development  `pnpm run dev`: the repository's content, drafts included, noindex
//   review       `pnpm run review`: the built server on the repository's content, drafts included, noindex
//   preview      `pnpm run preview`: the built server on the repository's content, published only
//   production   the default for the built server: the PostgreSQL edition of this release's REVISION
// The release holds no content/ folder, so production can only ever read the
// database, and only published essays and answers are ever written there.
import { dev } from '$app/env';
import { error } from '@sveltejs/kit';
import { publishedOnly, type Library } from '../library.js';
import { compileLibrary } from './content.js';
import { readEdition } from './db/edition.js';
import { webDatabase } from './db/web.js';
import { readRevision } from './revision.js';

export type Mode = 'development' | 'review' | 'preview' | 'production';

function parseMode(value: string | undefined): Mode {
  if (dev) return 'development';
  if (value === undefined || value === '' || value === 'production') return 'production';
  if (value === 'review' || value === 'preview') return value;
  throw new Error(`Unknown APP_ENV ${JSON.stringify(value)}: use production, preview or review`);
}

export const mode: Mode = parseMode(process.env['APP_ENV']);
/** Drafts are shown, and every page is marked noindex, only on the owner's own machine. */
export const drafts = mode === 'development' || mode === 'review';
export const revision = readRevision();

const UNAVAILABLE = 'The library is unavailable. Please try again shortly.';
let edition: Promise<Library> | undefined;

async function fetchEdition(): Promise<Library> {
  if (!revision) {
    console.error('Library unavailable: this release has no REVISION');
    error(503, UNAVAILABLE);
  }
  let library: Library | null;
  try {
    library = await readEdition(webDatabase(), revision);
  } catch {
    console.error('Library unavailable: PostgreSQL did not answer');
    error(503, UNAVAILABLE);
  }
  if (!library) {
    console.error(`Library unavailable: no edition is published for ${revision}`);
    error(503, UNAVAILABLE);
  }
  return library;
}

async function loadLibrary(): Promise<Library> {
  if (mode !== 'production') {
    const library = await compileLibrary();
    return drafts ? library : publishedOnly(library);
  }
  // An edition never changes, so the first successful read serves until the
  // process restarts. A failed read is retried on the next request.
  edition ??= fetchEdition();
  try {
    return await edition;
  } catch (failure) {
    edition = undefined;
    throw failure;
  }
}

/** The library for this request, loaded at most once per request. */
export function library(locals: App.Locals): Promise<Library> {
  return (locals.library ??= loadLibrary());
}
