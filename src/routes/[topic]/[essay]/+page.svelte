<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import EssayCards from '#lib/components/EssayCards.svelte';
  import Head from '#lib/components/Head.svelte';
  import Icon from '#lib/components/Icon.svelte';

  let { data } = $props();

  let toc: HTMLDetailsElement | undefined = $state();
  let active = $state('');
  let headings: HTMLElement[] = [];

  // The outline marks the section being read, and starts closed on narrow screens.
  function mark() {
    active = headings.filter((h) => h.getBoundingClientRect().top < 150).at(-1)?.id ?? '';
  }
  afterNavigate(() => {
    if (toc && matchMedia('(max-width: 53.125em)').matches) toc.open = false;
    headings = [...document.querySelectorAll<HTMLElement>('.prose h2')];
    mark();
  });
</script>

<svelte:window onscroll={mark} />

<Head title={data.essay.title} description={data.essay.description} type="article" />

<div class="progress" aria-hidden="true"></div>
<article class="wrap">
  <div class="intro essay-intro">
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
    <div class="prose essay">
      <!-- Rendered from the repository's reviewed Markdown at build time (src/lib/server/content.ts). -->
      {@html data.essay.html}
      <div class="end">
        <a href="/answers/" class="more">Browse quick answers <Icon name="arrow" /></a><a href="#main" class="more">Back to top ↑</a>
      </div>
    </div>
  </div>
</article>
{#if data.questions.length}
  <section class="wrap highlights related">
    <div class="row"><h2>Quick Answers from this essay</h2><a class="more" href="/answers/">View all answers <Icon name="arrow" size={18} /></a></div>
    <ul class="questions">
      {#each data.questions as answer (answer.id)}
        <li>
          <a href="/answers/#{answer.id}">
            <span class="label">{answer.status === 'draft' ? 'Draft · ' : ''}{answer.passage}</span>
            <span class="question">{answer.question}</span>
          </a>
        </li>
      {/each}
    </ul>
  </section>
{/if}
{#if data.others.length}
  <section class="wrap highlights related">
    <div class="row"><h2>Keep reading</h2></div>
    <EssayCards essays={data.others} />
  </section>
{/if}
