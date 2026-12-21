import { passageIndex } from '#lib/passages.js';
import { categories } from '#lib/search.js';
import { library } from '#lib/server/source.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const { essays, answers } = await library(locals);
  const cards = essays.map(({ id, status, title, description, minutes }) => ({ id, status, title, description, minutes }));
  return {
    featured: cards[0] ?? null,
    essays: cards.slice(1),
    highlights: answers.slice(0, 3).map(({ id, passage, question }) => ({ id, passage, question })),
    categories: categories(answers).map((name) => ({ name, count: answers.filter((answer) => answer.category === name).length })),
    books: passageIndex({ essays, answers }).map(({ name, anchor }) => ({ name, anchor }))
  };
};
