import { error } from '@sveltejs/kit';
import { library } from '#lib/server/source.js';
import { isTopic, topics } from '#lib/topics.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!isTopic(params.topic)) error(404, 'Not found');
  const essay = (await library(locals)).essays.find((e) => e.id === `${params.topic}/${params.essay}`);
  if (!essay) error(404, 'Not found');
  return { topic: { id: params.topic, title: topics[params.topic].title }, essay };
};
