import { error } from '@sveltejs/kit';
import { library } from '#lib/server/source.js';
import { isTopic, topics } from '#lib/topics.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!isTopic(params.topic)) error(404, 'Not found');
  const { essays, answers } = await library(locals);
  const essay = essays.find((e) => e.id === `${params.topic}/${params.essay}`);
  if (!essay) error(404, 'Not found');
  return {
    topic: { id: params.topic, title: topics[params.topic].title },
    essay,
    questions: answers
      .filter((answer) => answer.essay === essay.id)
      .map(({ id, status, passage, question }) => ({ id, status, passage, question })),
    others: essays
      .filter((e) => e.id !== essay.id && e.id.startsWith(`${params.topic}/`))
      .map(({ id, status, title, description, minutes }) => ({ id, status, title, description, minutes }))
  };
};
