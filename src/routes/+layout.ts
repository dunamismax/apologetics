// Every page is rendered on request by the Node server (nothing is prerendered:
// each page needs the start-up script hash SvelteKit puts in its policy header).
export const trailingSlash = 'always';
