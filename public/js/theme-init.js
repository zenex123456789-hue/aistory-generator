// Runs before first paint so the saved light/dark choice never flashes the wrong colours.
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('ass.settings.v1') || '{}');
    var mode = s.theme || 'system';
    var dark = mode === 'dark' || (mode === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0e0f17' : '#f4f3fa');
  } catch (e) { document.documentElement.setAttribute('data-theme', 'dark'); }
})();
