<script lang="ts">
  import '@fontsource-variable/newsreader/standard.css';
  import '@fontsource-variable/newsreader/standard-italic.css';
  import '@fontsource-variable/source-sans-3';
  import '../app.css';
  import { afterNavigate, goto, onNavigate } from '$app/navigation';
  import { tick } from 'svelte';
  import { page } from '$app/state';
  import Icon from '#lib/components/Icon.svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';
  import { topics } from '#lib/topics.js';

  let { data, children } = $props();

  const nav: [string, string][] = [
    ['Home', '/'],
    ...Object.entries(topics).map(([id, topic]): [string, string] => [topic.title, `/${id}/`]),
    ['Quick Answers', '/answers/'],
    ['Scripture', '/passages/'],
    ['About', '/about/']
  ];
  const current = (path: string) => (path === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(path));

  let open = $state(false);
  let menu: HTMLButtonElement | undefined = $state();
  afterNavigate(() => {
    open = false;
  });

  // Fade between pages where the browser can. Filters and in-page links stay instant.
  onNavigate((navigation) => {
    if (!document.startViewTransition || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    if (!navigation.to || navigation.from?.url.pathname === navigation.to.url.pathname) return;
    return new Promise((resolve) => {
      document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
    });
  });

  async function toggleMenu(event: MouseEvent) {
    open = !open;
    // The links precede the toggle in tab order. Start keyboard users on the first one.
    if (open && event.detail === 0) {
      await tick();
      document.querySelector<HTMLAnchorElement>('#nav a')?.focus();
    }
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      open = false;
      menu?.focus();
    }
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLElement && event.target.matches('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    const field = document.querySelector<HTMLInputElement>('#search');
    if (field) field.focus();
    else if (data.searchable) void goto('/answers/#search');
  }
</script>

<svelte:document {onkeydown} />

<svelte:head>
  {#if data.review}<meta name="robots" content="noindex,nofollow" />{/if}
  {#if !page.error}<link rel="canonical" href={new URL(page.url.pathname, 'https://apologetics.page').href} />{/if}
  <link rel="icon" href="/favicon.ico" sizes="32x32" />
  <link rel="icon" href="/cross.svg" type="image/svg+xml" />
</svelte:head>

<a href="#main" class="skip">Skip to content</a>
<header class="mast">
  <div class="wrap head">
    <a class="brand" href="/">Apologetics</a>
    <nav aria-label="Main" id="nav" class:open>
      {#each nav as [label, path] (path)}
        <a href={path} aria-current={current(path) ? 'page' : undefined}>{label}</a>
      {/each}
    </nav>
    <div class="tools">
      {#if data.searchable}
        <a class="search-link" href="/answers/#search" aria-label="Search answers">
          <Icon name="search" size={19} /><span>Search</span><kbd>/</kbd>
        </a>
      {/if}
      <button id="menu" bind:this={menu} aria-label="Toggle navigation" aria-controls="nav" aria-expanded={open} onclick={toggleMenu}>
        <Icon name="menu" size={25} /><Icon name="close" size={25} />
      </button>
      <ThemeToggle />
    </div>
  </div>
</header>
<main id="main">{@render children()}</main>
<footer class="wrap">
  <a href="/" class="brand">Apologetics</a>
  {#if data.review}<span>Local review · Includes drafts</span>{/if}
  <div class="footer-links">
    {#each Object.entries(topics) as [id, topic] (id)}<a href="/{id}/">{topic.title}</a>{/each}
    <a href="/answers/">Quick Answers</a>
    <a href="/passages/">Scripture index</a>
    <a href="/about/">About this project</a>
  </div>
  <p class="notice">Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. ESV Text Edition: 2025. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated in whole or in part into any other language. Used by permission. All rights reserved.</p>
</footer>
