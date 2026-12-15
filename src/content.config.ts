import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const status = z.enum(['draft', 'published']).default('draft');

export const collections = {
  essays: defineCollection({
    loader: glob({ base: './content/essays', pattern: '**/*.md' }),
    schema: z.object({
      title: text, description: text, status,
      featured: z.boolean().default(false),
    }).strict(),
  }),
  answers: defineCollection({
    loader: file('./content/answers.yaml'),
    schema: z.object({
      id: slug, status, essay: text, section: slug,
      question: text, answer: text, passage: text,
      category: text, keywords: z.array(text).default([]),
      order: z.number().int().positive(),
    }).strict(),
  }),
};
