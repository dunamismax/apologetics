// Apologetics: SvelteKit 3 on the Node adapter, with Tailwind CSS 4 through its
// Vite plugin. SvelteKit 3 takes its configuration here, in the sveltekit()
// plugin; it no longer reads svelte.config.js. adapter-node writes the server to
// build/ (build/index.js is what deploy/apologetics.service runs).
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

// SvelteKit's route announcer hides itself with an inline style attribute, which
// the policy below (`style-src 'self'`) refuses. Drop the attribute; the
// #svelte-announcer rule in src/styles/site.css hides it instead. Fails loudly if
// a SvelteKit upgrade changes the markup, so the policy is never silently broken.
// (The same fix as rivermind-poker's web/vite.config.ts.)
function announcerWithoutInlineStyle(): Plugin {
  return {
    name: 'apologetics:announcer-without-inline-style',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0]!.endsWith('@sveltejs/kit/src/runtime/components/root.svelte')) return;
      const pattern = /(id="svelte-announcer"[^>]*?)\s+style="[^"]*"/;
      if (!pattern.test(code)) {
        throw new Error('SvelteKit root.svelte changed: re-check the announcer for inline styles.');
      }
      // Only an attribute inside one line changes, so the module's source map stays usable.
      return { code: code.replace(pattern, '$1'), map: null };
    }
  };
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    announcerWithoutInlineStyle(),
    sveltekit({
      compilerOptions: { runes: true },
      adapter: adapter({ out: 'build', precompress: false }),
      // Nothing from another origin, and no inline script or style. SvelteKit adds
      // the hash of the one inline script it writes (the start-up script) to
      // script-src on every page it renders. Caddy sends the same policy, without
      // a hash, on everything else (deploy/apologetics.page.caddy).
      csp: {
        mode: 'hash',
        directives: {
          'default-src': ['none'],
          'script-src': ['self'],
          'style-src': ['self'],
          'img-src': ['self'],
          'font-src': ['self'],
          'connect-src': ['self'],
          'form-action': ['self'],
          'base-uri': ['none'],
          'frame-ancestors': ['none']
        }
      }
    })
  ],
  // Every asset is a file at its own address, never a data: URL, which the
  // policy above would refuse.
  build: { assetsInlineLimit: 0 },
  server: {
    host: '127.0.0.1',
    port: 4321,
    strictPort: true,
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '**/.git/**',
        '**/{.private,research,notes,templates}/**'
      ]
    }
  }
});
