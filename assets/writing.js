// Writing index: filter every series by thread, keep the rail in step with the page,
// and replay a card's preview figure on hover or focus.
(function () {
  var chips = [].slice.call(document.querySelectorAll('.w-chip'));
  var sections = [].slice.call(document.querySelectorAll('.w-series'));
  var items = [].slice.call(document.querySelectorAll('.w-filter .w-item'));
  var count = document.querySelector('.w-count');
  var empty = document.querySelector('.w-empty');
  var jumps = [].slice.call(document.querySelectorAll('.w-jump a'));
  var labels = {};
  chips.forEach(function (c) { labels[c.dataset.thread] = c.textContent.trim(); });

  function pick(t) {
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.thread === t)); });
    var n = 0;
    items.forEach(function (it) {
      var show = t === 'all' || it.dataset.thread === t;
      it.hidden = !show;
      if (show) n += 1;
    });
    sections.forEach(function (s) {
      var live = [].slice.call(s.querySelectorAll('.w-item')).filter(function (i) { return !i.hidden; });
      s.hidden = live.length === 0;
      var jump = jumps.filter(function (a) { return a.dataset.jump === s.id; })[0];
      if (jump) jump.parentNode.hidden = s.hidden;
    });
    if (empty) empty.hidden = n !== 0;
    if (count) count.textContent = t === 'all'
      ? 'Showing all ' + n + ' posts'
      : 'Showing ' + n + ' post' + (n === 1 ? '' : 's') + ' in ' + labels[t];
  }
  chips.forEach(function (c) { c.addEventListener('click', function () { pick(c.dataset.thread); }); });

  // mark the series the reader is in
  if (window.IntersectionObserver && jumps.length) {
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen[e.target.id] = e.isIntersecting; });
      var active = sections.filter(function (s) { return seen[s.id]; })[0];
      jumps.forEach(function (a) {
        if (active && a.dataset.jump === active.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) items.forEach(function (it) {
    var go = function () { var r = it.querySelector('.w-prev .rxf-replay'); if (r) r.click(); };
    it.addEventListener('mouseenter', go);
    it.addEventListener('focusin', go);
  });
})();
