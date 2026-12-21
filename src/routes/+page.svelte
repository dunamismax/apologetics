<script lang="ts">
  import EssayCards from '#lib/components/EssayCards.svelte';
  import Featured from '#lib/components/Featured.svelte';
  import Head from '#lib/components/Head.svelte';
  import Highlights from '#lib/components/Highlights.svelte';
  import Icon from '#lib/components/Icon.svelte';

  let { data } = $props();
</script>

<Head />
<Featured essay={data.featured} />
{#if data.highlights.length}
  <section class="wrap finder" aria-label="Find an answer">
    <form class="filters" method="get" action="/answers/" role="search">
      <div class="search-bar">
        <label>
          <Icon name="search" size={23} />
          <input id="search" name="q" type="search" aria-label="Search answers" placeholder="Search a question, passage or keyword…" />
        </label>
        <button type="submit" class="search-submit">Search</button>
      </div>
    </form>
    <div class="categories">
      {#each data.categories as category (category.name)}
        <a href="/answers/?{new URLSearchParams({ category: category.name })}">{category.name} <span class="tally">{category.count}</span></a>
      {/each}
    </div>
  </section>
{/if}
{#if data.essays.length}
  <section class="wrap highlights">
    <div class="row"><h2>More essays</h2></div>
    <EssayCards essays={data.essays} />
  </section>
{/if}
<Highlights answers={data.highlights} />
{#if data.books.length}
  <section class="wrap highlights shelf">
    <div class="row"><h2>Scripture index</h2><a class="more" href="/passages/">Browse every passage <Icon name="arrow" size={18} /></a></div>
    <div class="books">
      {#each data.books as book (book.anchor)}<a href="/passages/#{book.anchor}">{book.name}</a>{/each}
    </div>
  </section>
{/if}
