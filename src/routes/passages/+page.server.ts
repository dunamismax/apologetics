import { passageIndex } from '#lib/passages.js';
import { library } from '#lib/server/source.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({ books: passageIndex(await library(locals)) });
