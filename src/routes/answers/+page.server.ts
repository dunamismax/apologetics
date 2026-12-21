import { library } from '#lib/server/source.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const { essays, answers } = await library(locals);
  return { answers, titles: Object.fromEntries(essays.map((essay) => [essay.id, essay.title])) };
};
