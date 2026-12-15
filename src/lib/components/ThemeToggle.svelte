<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';

  let theme = $state<'dark' | 'light'>();
  let pending = $state(false);
  const next = $derived(theme === 'light' ? 'dark' : 'light');
  const label = $derived(`Switch to ${next} mode`);

  onMount(() => {
    theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  });

  function prepareImage() {
    const image = document.querySelector<HTMLImageElement>(`img[data-theme-image="${next}"]`);
    if (image) image.loading = 'eager';
    return image;
  }

  async function toggle() {
    if (pending) return;
    pending = true;
    const image = prepareImage();
    if (image && !image.complete) {
      // Keep the old scene visible until the new one can paint, but a stalled
      // request should never hold up the reader's choice indefinitely.
      await Promise.race([
        image.decode().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 600))
      ]);
    }
    const choice = next;
    const apply = () => {
      theme = choice;
      pending = false;
      document.documentElement.dataset.theme = choice;
      try {
        localStorage.setItem('theme', choice);
      } catch {
        // The choice still lasts through client-side navigation.
      }
    };

    if (document.startViewTransition && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
  }
</script>

<button
  class="theme-toggle"
  type="button"
  disabled={!theme}
  aria-label={label}
  aria-busy={pending}
  title={label}
  onpointerenter={prepareImage}
  onfocus={prepareImage}
  onclick={toggle}
>
  <Icon name={theme === 'light' ? 'moon' : 'sun'} size={21} />
</button>
