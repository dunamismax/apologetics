import { library } from '#lib/server/source.js';
import { topics } from '#lib/topics.js';
import type { RequestHandler } from './$types';

export const trailingSlash = 'never';

const ORIGIN = 'https://apologetics.page';

const escapeXml = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

export const GET: RequestHandler = async ({ locals }) => {
  const { essays } = await library(locals);
  const paths = [
    '/',
    ...Object.keys(topics).map((id) => `/${id}/`),
    ...essays.map((essay) => `/${essay.id}/`),
    '/answers/',
    '/passages/',
    '/about/'
  ];
  const urls = paths.map((path) => `  <url><loc>${escapeXml(new URL(path, ORIGIN).href)}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-cache' }
  });
};
