import { getCollection, type CollectionEntry } from 'astro:content';

export const reviewing = import.meta.env.DEV || __LOCAL_REVIEW__;
export const topics = {
  trinity: {
    title: 'The Trinity',
    description: 'Christians confess one God in three persons. How do the words and works of Jesus lead us to speak of the Father, Son, and Holy Spirit this way?',
  },
};
export type Topic = keyof typeof topics;
export type Essay = CollectionEntry<'essays'>;
export type Answer = CollectionEntry<'answers'>['data'];
export const minutes = (essay: Essay) => Math.ceil((essay.body ?? '').split(/\s+/).length / 210);
export const href = (answer: Answer) => `/${answer.essay}/#${answer.section}`;

export async function library() {
  const essays = await getCollection('essays');
  const answers = (await getCollection('answers')).map(a => a.data);
  const visible = (entry: {status: string}) => reviewing || entry.status === 'published';
  for (const { id } of essays) {
    const [topic, name, extra] = id.split('/');
    if (!Object.hasOwn(topics, topic) || !name || extra !== undefined) {
      throw new Error(`Expected a registered topic and an essay slug in ${id}`);
    }
  }
  for (const answer of answers) {
    const parent = essays.find(e => e.id === answer.essay);
    if (!parent || (answer.status === 'published' && parent.data.status !== 'published')) {
      throw new Error(`Check essay link or publication status for ${answer.id}`);
    }
  }
  return {
    essays: essays.filter(e => visible(e.data)).sort((a,b) =>
      Number(b.data.featured) - Number(a.data.featured) || a.id.localeCompare(b.id)),
    answers: answers.filter(visible).sort((a,b) => a.order - b.order || a.id.localeCompare(b.id)),
  };
}
