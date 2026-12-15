<script lang="ts">
  import Head from '#lib/components/Head.svelte';
  import Highlights from '#lib/components/Highlights.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import { essayHref } from '#lib/library.js';

  let { data } = $props();
</script>

<Head title={data.topic.title} description={data.topic.description} />

<div class="wrap intro">
  <div class="label kicker">Study topic</div>
  <h1>{data.topic.title}</h1>
  <p>{data.topic.description}</p>
  {#each data.essays as essay (essay.id)}
    <a class="entry" href={essayHref(essay.id)}>
      <span class="label">Essay · {essay.minutes} min read</span>
      <h2>{essay.title} <Icon name="arrow" size={26} /></h2>
      <span>{essay.description}</span>
    </a>
  {:else}
    <p>Studies on this topic are in preparation.</p>
  {/each}
</div>
<Highlights answers={data.highlights} />
