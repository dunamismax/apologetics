<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import Head from '#lib/components/Head.svelte';
  import Icon from '#lib/components/Icon.svelte';

  let { data } = $props();

  let toc: HTMLDetailsElement | undefined = $state();
  let active = $state('');
  let headings: HTMLElement[] = [];

  // The outline marks the section being read, and starts closed on narrow screens.
  function mark() {
    active = headings.filter((h) => h.getBoundingClientRect().top < 130).at(-1)?.id ?? '';
  }
  afterNavigate(() => {
    if (toc && matchMedia('(max-width: 53.125em)').matches) toc.open = false;
    headings = [...document.querySelectorAll<HTMLElement>('.prose h2')];
    mark();
  });
</script>

<svelte:window onscroll={mark} />

<Head title={data.essay.title} description={data.essay.description} type="article" />

<article class="wrap">
  <div class="intro">
    <div class="kicker label">
      <a href="/{data.topic.id}/">{data.topic.title}</a><i></i>{data.essay.status === 'draft' ? 'Draft essay' : 'Essay'} · {data.essay.minutes} min read
    </div>
    <h1>{data.essay.title}</h1>
    <p>{data.essay.description}</p>
  </div>
  <div class="reading">
    <aside>
      <details open id="toc" bind:this={toc}>
        <summary class="label">In this essay <Icon name="down" size={17} /></summary>
        <ol>
          {#each data.essay.sections as section (section.anchor)}
            <li><a href="#{section.anchor}" aria-current={active === section.anchor ? 'location' : undefined}>{section.heading}</a></li>
          {/each}
        </ol>
      </details>
    </aside>
    <div class="prose">
      <!-- Rendered from the repository's reviewed Markdown at build time (src/lib/server/content.ts). -->
      {@html data.essay.html}
      <div class="end">
        <a href="/answers/" class="more">Browse quick answers <Icon name="arrow" /></a><a href="#main" class="more">Back to top ↑</a>
      </div>
    </div>
  </div>
</article>
