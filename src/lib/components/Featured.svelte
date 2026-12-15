<script lang="ts">
  import garden from '#lib/assets/gethsemane.webp';
  import night from '#lib/assets/gethsemane-night.webp';
  import { essayHref, topicOf, topicTitle } from '#lib/library.js';
  import Icon from './Icon.svelte';

  let { essay }: { essay: { id: string; title: string; description: string; minutes: number } | null } = $props();
</script>

<section class="feature wrap">
  <div class="lead">
    <div class="label kicker">
      {#if essay}
        Featured essay <i></i> <a href="/{topicOf(essay.id)}/">{topicTitle(essay.id)}</a>
      {:else}
        Christian apologetics
      {/if}
    </div>
    <h1>{essay?.title ?? 'Apologetics'}</h1>
    <p>{essay?.description ?? 'A place for careful study of Scripture and honest answers to questions about the Christian faith.'}</p>
    <div class="actions">
      {#if essay}
        <a class="primary" href={essayHref(essay.id)}>Read the essay<Icon name="arrow" /></a>
        <span class="duration"><Icon name="time" size={17} />{essay.minutes} min read</span>
      {:else}
        <a class="primary" href="/about/">About the project <Icon name="arrow" /></a>
      {/if}
    </div>
  </div>
  <!-- Defer the second illustration until the reader approaches the toggle. -->
  {#each [['dark', night], ['light', garden]] as [theme, image]}
    <img
      class="garden"
      data-theme-image={theme}
      src={image}
      alt="An engraving-style illustration of Jesus praying among olive trees above Jerusalem."
      loading="lazy"
      fetchpriority="high"
      decoding="async"
      width="1536"
      height="1024"
    />
  {/each}
</section>
