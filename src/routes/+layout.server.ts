import { drafts, library } from '#lib/server/source.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
  // The header's search link needs at least one answer. If the library is
  // unavailable the page's own load reports it; the layout still renders.
  const searchable = await library(locals).then((lib) => lib.answers.length > 0, () => false);
  return { review: drafts, searchable };
};
