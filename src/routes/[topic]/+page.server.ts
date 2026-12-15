import { error } from '@sveltejs/kit';
import { library } from '#lib/server/source.js';
import { isTopic, topics } from '#lib/topics.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!isTopic(params.topic)) error(404, 'Not found');
  const { essays, answers } = await library(locals);
  const inTopic = (essayId: string) => essayId.startsWith(`${params.topic}/`);
  return {
    topic: { id: params.topic, ...topics[params.topic] },
    essays: essays
      .filter((essay) => inTopic(essay.id))
      .map(({ id, title, description, minutes }) => ({ id, title, description, minutes })),
    highlights: answers
      .filter((answer) => inTopic(answer.essay))
      .slice(0, 3)
      .map(({ id, passage, question }) => ({ id, passage, question }))
  };
};
