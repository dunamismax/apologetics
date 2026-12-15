// Compiles the repository's reading content into a Library: essays from
// content/essays/<topic>/<slug>.md and short answers from content/answers.yaml.
// It runs at build time (bin/library.ts writes the published library for the
// database) and in the local development, review and preview servers. A broken
// rule fails loudly here, before anything reaches a reader.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Element, Root } from 'hast';
import { toString } from 'hast-util-to-string';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { sortLibrary, type Answer, type Essay, type Library, type Section } from '../library.js';
import { isTopic } from '../topics.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FRONTMATTER = /^---\r?\n([\s\S]+?)\r?\n---\r?\n/;

const text = z.string().trim().min(1);
const status = z.enum(['draft', 'published']).default('draft');

const essaySchema = z.strictObject({
  title: text,
  description: text,
  status,
  featured: z.boolean().default(false)
});

const answerSchema = z.strictObject({
  id: z.string().regex(SLUG),
  status,
  essay: text,
  section: z.string().regex(SLUG),
  question: text,
  answer: text,
  passage: text,
  category: text,
  keywords: z.array(text).default([]),
  order: z.number().int().positive()
});

/** The reading time the site has always shown: words in the Markdown source at 210 a minute. */
export const minutes = (markdown: string): number => Math.ceil(markdown.split(/\s+/).length / 210);

/** Markdown to HTML with GitHub-flavored Markdown and github-slugger heading IDs. */
export async function renderMarkdown(markdown: string, source: string): Promise<{ html: string; sections: Section[] }> {
  const sections: Section[] = [];
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(() => (tree) => {
      // Raw HTML would be dropped silently by the renderer; refuse it instead.
      const visit = (node: { type: string; children?: unknown[] }): void => {
        if (node.type === 'html') throw new Error(`${source}: raw HTML is not supported in essays; use Markdown`);
        node.children?.forEach((child) => visit(child as typeof node));
      };
      visit(tree as never);
    })
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(() => (tree: Root) => {
      for (const node of tree.children) {
        if (node.type === 'element' && node.tagName === 'h2') {
          const anchor = (node as Element).properties['id'];
          if (typeof anchor !== 'string' || !SLUG.test(anchor)) {
            throw new Error(`${source}: the heading "${toString(node)}" has no usable section ID`);
          }
          sections.push({ anchor, heading: toString(node) });
        }
      }
    })
    .use(rehypeStringify, { characterReferences: { useNamedReferences: true } });
  const html = String(await processor.process(markdown));
  return { html, sections };
}

async function readEssays(root: string): Promise<Essay[]> {
  const folder = join(root, 'essays');
  const essays: Essay[] = [];
  for (const path of (await readdir(folder, { recursive: true })).sort()) {
    if (!path.endsWith('.md')) continue;
    const parts = path.slice(0, -3).split(/[\\/]/);
    const [topic, slug] = parts;
    if (parts.length !== 2 || !topic || !slug || !isTopic(topic) || !SLUG.test(slug)) {
      throw new Error(`content/essays/${path}: expected <registered topic>/<slug>.md`);
    }
    const source = await readFile(join(folder, path), 'utf8');
    const match = FRONTMATTER.exec(source);
    if (!match) throw new Error(`content/essays/${path}: missing frontmatter`);
    const meta = essaySchema.safeParse(parseYaml(match[1]!));
    if (!meta.success) throw new Error(`content/essays/${path}: ${z.prettifyError(meta.error)}`);
    const body = source.slice(match[0].length);
    const { html, sections } = await renderMarkdown(body, `content/essays/${path}`);
    essays.push({ id: `${topic}/${slug}`, ...meta.data, minutes: minutes(body), html, sections });
  }
  return essays;
}

async function readAnswers(root: string): Promise<Answer[]> {
  const parsed = z.array(answerSchema).safeParse(parseYaml(await readFile(join(root, 'answers.yaml'), 'utf8')) ?? []);
  if (!parsed.success) throw new Error(`content/answers.yaml: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

/** The whole library, drafts included, after checking every rule that links its parts. */
export async function compileLibrary(root = join(process.cwd(), 'content')): Promise<Library> {
  const [essays, answers] = await Promise.all([readEssays(root), readAnswers(root)]);
  const byId = new Map(essays.map((essay) => [essay.id, essay]));
  const seen = new Set<string>();
  for (const answer of answers) {
    if (seen.has(answer.id)) throw new Error(`content/answers.yaml: duplicate id ${answer.id}`);
    seen.add(answer.id);
    const parent = byId.get(answer.essay);
    if (!parent) throw new Error(`content/answers.yaml: ${answer.id} names a missing essay ${answer.essay}`);
    if (answer.status === 'published' && parent.status !== 'published') {
      throw new Error(`content/answers.yaml: ${answer.id} is published but its essay ${answer.essay} is a draft`);
    }
    if (!parent.sections.some((section) => section.anchor === answer.section)) {
      throw new Error(`content/answers.yaml: ${answer.id} links to #${answer.section}, which is not a section of ${answer.essay}`);
    }
  }
  return sortLibrary({ essays, answers });
}
