(() => {
  let preference = 'dark';

  try {
    preference = localStorage.getItem('la-theme') || 'dark';
  } catch {
    preference = 'dark';
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = preference === 'light'
    ? 'light'
    : preference === 'system' && !systemDark
      ? 'light'
      : 'dark';
})();
