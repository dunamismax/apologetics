// Build step: writes build/library.json, the published library this release will
// put in PostgreSQL (bin/publish.ts). Drafts never enter it. Run after `vite build`
// by `pnpm run build`.
import { writeFileSync } from 'node:fs';
import { publishedOnly } from '../src/lib/library.js';
import { compileLibrary } from '../src/lib/server/content.js';

const library = publishedOnly(await compileLibrary());
writeFileSync('build/library.json', `${JSON.stringify(library, null, 2)}\n`);
console.log(`build/library.json: ${library.essays.length} published essays, ${library.answers.length} published answers`);
