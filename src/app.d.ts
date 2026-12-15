// See https://svelte.dev/docs/kit/types#app.d.ts
import type { Library } from '#lib/library.js';

declare global {
  namespace App {
    interface Locals {
      /** Loaded once per request by #lib/server/source.ts. */
      library?: Promise<Library>;
    }
  }
}

export {};
