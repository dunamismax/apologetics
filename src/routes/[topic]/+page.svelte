<script lang="ts">
  import EssayCards from '#lib/components/EssayCards.svelte';
  import Head from '#lib/components/Head.svelte';
  import Icon from '#lib/components/Icon.svelte';

  let { data } = $props();
</script>

<Head title={data.topic.title} description={data.topic.description} />

<div class="wrap">
  <div class="topic-intro intro">
    <div>
      <div class="label kicker">Study topic</div>
      <h1>{data.topic.title}</h1>
      <p>{data.topic.description}</p>
      {#if data.topic.note}
        <p>{data.topic.note}</p>
      {/if}
      {#if data.topic.passages?.length}
        <div class="actions">
          {#each data.topic.passages as passage (passage.href)}
            <a class="more" href={passage.href}>{passage.label} <Icon name="arrow" size={17} /></a>
          {/each}
        </div>
      {/if}
    </div>
  </div>
  <div class="topic-essays">
    {#if data.essays.length}
      <EssayCards essays={data.essays} level={2} />
    {:else}
      <p>Studies on this topic are in preparation.</p>
    {/if}
  </div>
  {#if data.groups.length}
    <section class="highlights">
      <div class="row">
        <h2>Quick Answers</h2>
        <a class="more" href="/answers/">Search answers <Icon name="search" size={18} /></a>
      </div>
      <div class="categories">
        {#each data.groups as group (group.anchor)}
          <a href="#{group.anchor}">{group.category} <span class="tally">{group.questions.length}</span></a>
        {/each}
      </div>
      {#each data.groups as group (group.anchor)}
        <section class="topic-group" id={group.anchor}>
          <h3>{group.category}</h3>
          <ul>
            {#each group.questions as answer (answer.id)}
              <li>
                <a href="/answers/#{answer.id}">
                  <span class="label">{answer.status === 'draft' ? 'Draft · ' : ''}{answer.passage}</span>
                  <span class="question">{answer.question}</span>
                  <Icon name="arrow" size={18} />
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
      <div class="end">
        <a class="more" href="/answers/">View all answers <Icon name="arrow" size={18} /></a>
        <a class="more" href="#main">Back to top ↑</a>
      </div>
    </section>
  {/if}
</div>
