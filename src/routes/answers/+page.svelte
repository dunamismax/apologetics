<script lang="ts">
  import { afterNavigate, replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import Head from '#lib/components/Head.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import { answerHref } from '#lib/library.js';
  import { categories, countLabel, matches, searchText } from '#lib/search.js';

  let { data } = $props();

  const groups = $derived(categories(data.answers));
  const index = $derived(data.answers.map((answer) => searchText(answer)));

  // The address is the filter: ?q=…&category=… renders the same results on the
  // server (no JavaScript needed) and in the browser, which filters as you type.
  const fromUrl = (url: { searchParams: { get(name: string): string | null } }) => {
    const category = url.searchParams.get('category') ?? '';
    return { query: url.searchParams.get('q') ?? '', category: groups.includes(category) ? category : '' };
  };
  let query = $state(fromUrl(page.url).query);
  let category = $state(fromUrl(page.url).category);
  let input: HTMLInputElement | undefined = $state();

  const visible = $derived(data.answers.map((answer, i) => (!category || answer.category === category) && matches(index[i]!, query)));
  const count = $derived(visible.filter(Boolean).length);

  function filterHref(q: string, c: string): string {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (c) params.set('category', c);
    const search = params.toString();
    return `/answers/${search ? `?${search}` : ''}`;
  }

  function sync() {
    replaceState(filterHref(query, category), {});
  }

  function choose(event: MouseEvent, name: string) {
    event.preventDefault();
    category = name;
    sync();
  }

  function reset(event: MouseEvent) {
    event.preventDefault();
    query = category = '';
    sync();
    input?.focus();
  }

  async function followHash() {
    let hash: string;
    try {
      hash = decodeURIComponent(location.hash.slice(1));
    } catch {
      return; // A malformed shared fragment should leave search usable.
    }
    if (hash === 'search') input?.focus();
    const i = data.answers.findIndex((answer) => answer.id === hash);
    if (i < 0) return;
    if (!visible[i]) {
      query = category = '';
      replaceState(`/answers/#${hash}`, {});
      await tick();
    }
    const item = document.getElementById(hash);
    if (item instanceof HTMLDetailsElement) {
      item.open = true;
      item.scrollIntoView();
    }
  }

  function toggled(event: Event) {
    const item = event.currentTarget as HTMLDetailsElement;
    if (item.open || location.hash === `#${item.id}`) {
      replaceState(location.pathname + location.search + (item.open ? `#${item.id}` : ''), {});
    }
  }

  afterNavigate(({ to }) => {
    if (to?.url) ({ query, category } = fromUrl(to.url));
    void followHash();
  });
</script>

<svelte:window onhashchange={followHash} />

<Head title="Quick Answers" description="Find a short answer by Bible reference or question, then read the full argument." />

<div class="wrap answers">
  <div class="intro">
    <div class="label kicker">Study index</div>
    <h1>Quick Answers</h1>
    <p>Find a question, read the short answer, then follow the argument in context.</p>
  </div>
  {#if data.answers.length}
    <form class="filters" method="get" action="/answers/" role="search" onsubmit={(event) => { event.preventDefault(); sync(); }}>
      <label>
        <Icon name="search" size={23} />
        <input id="search" name="q" type="search" aria-label="Search answers" placeholder="Search a question, passage or keyword…" bind:value={query} bind:this={input} oninput={sync} />
      </label>
      {#if category}<input type="hidden" name="category" value={category} />{/if}
      <div class="categories">
        {#each ['', ...groups] as name (name)}
          <a href={filterHref(query, name)} aria-current={category === name ? 'true' : undefined} onclick={(event) => choose(event, name)}>{name || 'All'}</a>
        {/each}
      </div>
      <div class="row count">
        <span role="status">{countLabel(count)}</span>
        {#if query || category}<a id="reset" href="/answers/" onclick={reset}>Clear filters</a>{/if}
      </div>
    </form>
    {#each data.answers as answer, i (answer.id)}
      <details id={answer.id} class="answer" hidden={!visible[i]} ontoggle={toggled}>
        <summary>
          <span><span class="label">{answer.status === 'draft' ? 'Draft · ' : ''}{answer.passage} · {answer.category}</span><span class="question">{answer.question}</span></span>
          <Icon name="plus" size={24} />
        </summary>
        <p>{answer.answer}</p>
        <a class="more" href={answerHref(answer)}>Read in context <Icon name="arrow" size={18} /></a>
      </details>
    {/each}
  {:else}
    <p>No answers have been published yet.</p>
  {/if}
</div>
