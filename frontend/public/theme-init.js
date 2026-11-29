(function initThemeBeforePaint() {
  try {
    const saved = localStorage.getItem('shineshop_theme');
    const prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved === 'dark' || (!saved && prefersDark) ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  } catch (err) {
    void err;
  }
})();
