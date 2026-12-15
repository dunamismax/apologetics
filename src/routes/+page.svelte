<script lang="ts">
  import Featured from '#lib/components/Featured.svelte';
  import Head from '#lib/components/Head.svelte';
  import Highlights from '#lib/components/Highlights.svelte';

  let { data } = $props();
</script>

<Head />
<Featured essay={data.featured} />
<Highlights answers={data.highlights} />
