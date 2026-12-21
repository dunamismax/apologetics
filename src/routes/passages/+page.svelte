<script lang="ts">
  import Head from '#lib/components/Head.svelte';
  import Icon from '#lib/components/Icon.svelte';

  let { data } = $props();

  const testaments = $derived(
    (['Old Testament', 'New Testament'] as const)
      .map((name) => ({ name, books: data.books.filter((book) => book.testament === name) }))
      .filter(({ books }) => books.length)
  );
</script>

<Head title="Scripture index" description="Find a Bible passage and see which essays and short answers discuss it." />

<div class="wrap">
  <div class="intro">
    <div class="label kicker">Study index</div>
    <h1>Scripture index</h1>
    <p>Choose a passage to see where the essays and short answers discuss it.</p>
  </div>
  {#if data.books.length}
    <nav class="testaments" aria-label="Books">
      {#each testaments as testament (testament.name)}
        <div>
          <h2 class="label">{testament.name}</h2>
          <div class="categories">
            {#each testament.books as book (book.anchor)}
              <a href="#{book.anchor}">{book.name} <span class="tally">{book.passages.length}</span></a>
            {/each}
          </div>
        </div>
      {/each}
    </nav>
    {#each data.books as book (book.anchor)}
      <section class="topic-group book" id={book.anchor}>
        <h3>{book.name}</h3>
        <ul>
          {#each book.passages as passage (passage.label)}
            <li class="passage">
              <a class="passage-ref" href={passage.read}>{passage.label}</a>
              <ul>
                {#each passage.entries as entry (entry.href)}
                  <li>
                    <a href={entry.href}>
                      <span class="label">{entry.kind === 'answer' ? 'Quick answer' : entry.source}</span>
                      <span class="question">{entry.title}</span>
                      <Icon name="arrow" size={17} />
                    </a>
                  </li>
                {/each}
              </ul>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
    <div class="end">
      <a class="more" href="/answers/">Search answers <Icon name="search" size={18} /></a>
      <a class="more" href="#main">Back to top ↑</a>
    </div>
  {:else}
    <p>Studies are in preparation.</p>
  {/if}
</div>
