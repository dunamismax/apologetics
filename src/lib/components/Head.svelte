<script lang="ts">
  let {
    title,
    description = 'Christian essays and short answers to questions about Jesus, the Trinity and the Bible.'
  }: { title?: string | undefined; description?: string | undefined } = $props();
</script>

<svelte:head>
  <title>{title ? `${title} · Apologetics` : 'Apologetics · Essays and Quick Answers'}</title>
  <meta name="description" content={description} />
</svelte:head>
