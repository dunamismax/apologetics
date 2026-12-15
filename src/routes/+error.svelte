<script lang="ts">
  import { page } from '$app/state';
  import Head from '#lib/components/Head.svelte';
  import Icon from '#lib/components/Icon.svelte';

  const missing = $derived(page.status === 404);
</script>

<Head title={missing ? 'Page not found' : 'Temporarily unavailable'} />

<div class="wrap narrow">
  <div class="intro">
    <div class="label kicker">{page.status}</div>
    <h1>{missing ? 'Page not found' : 'Temporarily unavailable'}</h1>
    <p>{missing ? 'There is no page at this address.' : page.error?.message}</p>
    <div class="actions"><a class="more" href="/">Return to the home page <Icon name="arrow" size={18} /></a></div>
  </div>
</div>
