<script lang="ts">
  import Icon from './Icon.svelte';

  let { answers }: { answers: { id: string; passage: string; question: string }[] } = $props();
</script>

{#if answers.length > 0}
  <section class="wrap highlights">
    <div class="row"><h2>Quick Answers</h2><a class="more" href="/answers/">View all answers <Icon name="arrow" size={18} /></a></div>
    <div class="cards">
      {#each answers.slice(0, 3) as answer (answer.id)}
        <a class="card" href="/answers/#{answer.id}">
          <div class="label"><Icon name="book" size={20} />{answer.passage}</div>
          <h3>{answer.question}</h3>
          <span class="more">Read answer <Icon name="arrow" size={17} /></span>
        </a>
      {/each}
    </div>
  </section>
{/if}
