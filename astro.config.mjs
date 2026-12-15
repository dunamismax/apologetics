import { defineConfig } from 'astro/config';

const review = process.env.LOCAL_REVIEW === '1';

export default defineConfig({
  site: 'https://apologetics.page',
  trailingSlash: 'always',
  outDir: review ? './.review' : './dist',
  vite: {
    build: { assetsInlineLimit: 0 },
    define: { __LOCAL_REVIEW__: JSON.stringify(review) },
    server: {
      fs: {
        deny: [
          '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
          '**/{.private,research,notes,templates,.review}/**',
        ],
      },
    },
  },
  devToolbar: { enabled: false },
});
