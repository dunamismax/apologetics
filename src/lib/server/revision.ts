import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The commit this process serves. deploy/build.sh writes REVISION into the
 * release, which is the service's working directory; a checkout has none.
 */
export function readRevision(directory = process.cwd()): string | null {
  try {
    const revision = readFileSync(join(directory, 'REVISION'), 'utf8').trim();
    return /^[0-9a-f]{40}$/.test(revision) ? revision : null;
  } catch {
    return null;
  }
}
