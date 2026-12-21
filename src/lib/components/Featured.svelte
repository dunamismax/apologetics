<script lang="ts">
  import garden640 from '#lib/assets/gethsemane-640.webp';
  import garden1024 from '#lib/assets/gethsemane-1024.webp';
  import garden from '#lib/assets/gethsemane.webp';
  import night640 from '#lib/assets/gethsemane-night-640.webp';
  import night1024 from '#lib/assets/gethsemane-night-1024.webp';
  import night from '#lib/assets/gethsemane-night.webp';
  import { essayHref, topicOf, topicTitle } from '#lib/library.js';
  import Icon from './Icon.svelte';

  let { essay }: { essay: { id: string; title: string; description: string; minutes: number } | null } = $props();

  const sizes = '(max-width: 43.75em) 118vw, 1000px';
  const illustrations = [
    { theme: 'dark', src: night, srcset: `${night640} 640w, ${night1024} 1024w, ${night} 1536w`, eager: true },
    { theme: 'light', src: garden, srcset: `${garden640} 640w, ${garden1024} 1024w, ${garden} 1536w`, eager: false }
  ] as const;
</script>

<section class="feature">
  <div class="wrap">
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
  </div>
  <!-- Load the default dark illustration immediately; defer the alternate theme image until needed. -->
  {#each illustrations as item (item.theme)}
    <img
      class="garden"
      data-theme-image={item.theme}
      src={item.src}
      srcset={item.srcset}
      {sizes}
      alt="An engraving-style illustration of Jesus praying among olive trees above Jerusalem."
      loading={item.eager ? undefined : 'lazy'}
      fetchpriority={item.eager ? 'high' : undefined}
      decoding="async"
      width="1536"
      height="1024"
    />
  {/each}
</section>
