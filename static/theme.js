// Run before the first paint, even on a direct link into an essay.
try {
  if (localStorage.getItem('theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
  }
} catch {
  // Storage can be disabled. The stylesheet already defaults to dark.
}
