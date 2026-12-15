<script lang="ts" module>
  const paths = {
    arrow: 'M3 12h17m-6-6 6 6-6 6',
    time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3.5 2',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
    book: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M5 9q2-.5 4 .5M5 12q2-.5 4 .5M15 9.5q2-1 4-.5M15 12.5q2-1 4-.5',
    down: 'M6 9l6 6 6-6',
    menu: 'M3 6h18M3 12h18M3 18h18',
    sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.75 1.75m11.3 11.3 1.75 1.75M4.6 19.4l1.75-1.75m11.3-11.3 1.75-1.75',
    moon: 'M20.8 14.2A9 9 0 0 1 9.8 3.2a9 9 0 1 0 11 11Z',
    close: 'M5 5l14 14M5 19 19 5',
    plus: 'M4 12h16m-8-8v16'
  } as const;
  export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name, size = 20 }: { name: IconName; size?: number } = $props();
</script>

<svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={paths[name]} /></svg>
