import { library } from '#lib/server/source.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
  answers: (await library(locals)).answers.map(({ status, ...answer }) => answer)
});
