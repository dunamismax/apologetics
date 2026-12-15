// Registered topics. Each gets a page at /<topic>/ and a navigation link, and an
// essay lives at content/essays/<topic>/<slug>.md. Adding one is the owner's decision.
export const topics = {
  trinity: {
    title: 'The Trinity',
    description: 'Christians confess one God in three persons. How do the words and works of Jesus lead us to speak of the Father, Son, and Holy Spirit this way?'
  }
} as const satisfies Record<string, { title: string; description: string }>;

export type Topic = keyof typeof topics;

export const isTopic = (name: string): name is Topic => Object.hasOwn(topics, name);
