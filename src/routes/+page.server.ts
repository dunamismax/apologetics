import { library } from '#lib/server/source.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const { essays, answers } = await library(locals);
  const featured = essays[0];
  return {
    featured: featured
      ? { id: featured.id, title: featured.title, description: featured.description, minutes: featured.minutes }
      : null,
    highlights: answers.slice(0, 3).map(({ id, passage, question }) => ({ id, passage, question }))
  };
};
