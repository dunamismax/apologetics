<script lang="ts">
  import { page } from '$app/state';
  import ogImage from '#lib/assets/gethsemane-night-1024.webp';

  const ORIGIN = 'https://apologetics.page';
  const IMAGE_ALT = 'An engraving-style illustration of Jesus praying among olive trees above Jerusalem.';

  let {
    title,
    description = 'Christian essays and short answers to questions about Jesus, the Trinity and the Bible.',
    type = 'website'
  }: { title?: string | undefined; description?: string | undefined; type?: 'website' | 'article' | undefined } = $props();

  const fullTitle = $derived(title ? `${title} · Apologetics` : 'Apologetics · Essays and Quick Answers');
  const canonical = $derived(new URL(page.url.pathname, ORIGIN).href);
  const imageUrl = new URL(new URL(ogImage, ORIGIN).pathname, ORIGIN).href;
</script>

<svelte:head>
  <title>{fullTitle}</title>
  <meta name="description" content={description} />
  {#if !page.error}
    <meta property="og:site_name" content="Apologetics" />
    <meta property="og:type" content={type} />
    <meta property="og:title" content={fullTitle} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={canonical} />
    <meta property="og:image" content={imageUrl} />
    <meta property="og:image:alt" content={IMAGE_ALT} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={fullTitle} />
    <meta name="twitter:description" content={description} />
    <meta name="twitter:image" content={imageUrl} />
  {/if}
</svelte:head>
