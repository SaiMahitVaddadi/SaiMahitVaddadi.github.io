// Writing index: thread filter chips, and replay a card's preview figure on hover/focus.
(function () {
  const chips = [...document.querySelectorAll('.w-chip')];
  const items = [...document.querySelectorAll('.w-filter .w-item')];  // the chips are the primary series' threads
  const count = document.querySelector('.w-count');
  const labels = {};
  chips.forEach((c) => { labels[c.dataset.thread] = c.textContent.trim(); });
  function pick(t) {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.thread === t)));
    let n = 0;
    items.forEach((it) => { const show = t === 'all' || it.dataset.thread === t; it.hidden = !show; if (show) n += 1; });
    if (count) count.textContent = t === 'all' ? `Showing all ${n} posts` : `Showing ${n} posts in ${labels[t]}`;
  }
  chips.forEach((c) => c.addEventListener('click', () => pick(c.dataset.thread)));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) [...document.querySelectorAll('.w-item')].forEach((it) => {
    const go = () => { const r = it.querySelector('.w-prev .rxf-replay'); if (r) r.click(); };
    it.addEventListener('mouseenter', go);
    it.addEventListener('focusin', go);
  });
})();
