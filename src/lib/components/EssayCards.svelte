<script lang="ts">
  import { essayHref, type Essay } from '#lib/library.js';
  import Icon from './Icon.svelte';

  let { essays, level = 3 }: { essays: Pick<Essay, 'id' | 'status' | 'title' | 'description' | 'minutes'>[]; level?: 2 | 3 } = $props();
</script>

<div class="essays">
  {#each essays as essay (essay.id)}
    <a class="card entry" href={essayHref(essay.id)}>
      <span class="label"><Icon name="book" />{essay.status === 'draft' ? 'Draft essay' : 'Essay'} · {essay.minutes} min read</span>
      <svelte:element this={`h${level}`} class="entry-title">{essay.title}</svelte:element>
      <span class="entry-text">{essay.description}</span>
      <span class="more">Read the essay <Icon name="arrow" size={18} /></span>
    </a>
  {/each}
</div>
