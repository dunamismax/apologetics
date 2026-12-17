import { error } from '@sveltejs/kit';
import { categoryAnchor } from '#lib/search.js';
import { library } from '#lib/server/source.js';
import { isTopic, topics } from '#lib/topics.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!isTopic(params.topic)) error(404, 'Not found');
  const { essays, answers } = await library(locals);
  const inTopic = (essayId: string) => essayId.startsWith(`${params.topic}/`);
  const questions = answers
    .filter((answer) => inTopic(answer.essay))
    .map(({ id, passage, question, category, status }) => ({ id, passage, question, category, status }));
  // Follow the editorial order of the first question in each group.
  const categories = [...new Set(questions.map((answer) => answer.category))];
  return {
    topic: { id: params.topic, ...topics[params.topic] },
    essays: essays
      .filter((essay) => inTopic(essay.id))
      .map(({ id, title, description, minutes, status }) => ({ id, title, description, minutes, status })),
    groups: categories.map((category) => ({
      category,
      anchor: categoryAnchor(category),
      questions: questions.filter((answer) => answer.category === category)
    }))
  };
};
