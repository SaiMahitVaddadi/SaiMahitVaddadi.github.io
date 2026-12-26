// Ribbon: the Writing dropdown. Progressive enhancement — without JS the CSS opens it on
// hover and on keyboard focus, so the links are always reachable.
(function () {
  document.querySelectorAll('[data-nv]').forEach(function (nv) {
    var tog = nv.querySelector('.nv-tog');
    var pop = nv.querySelector('.nv-pop');
    if (!tog || !pop) return;
    nv.classList.add('nv-js');
    pop.hidden = true;
    var open = function (state) {
      tog.setAttribute('aria-expanded', String(state));
      pop.hidden = !state;
    };
    tog.addEventListener('click', function (e) {
      e.preventDefault();
      open(tog.getAttribute('aria-expanded') !== 'true');
    });
    nv.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && tog.getAttribute('aria-expanded') === 'true') {
        open(false);
        tog.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (!nv.contains(e.target)) open(false);
    });
    nv.addEventListener('focusout', function (e) {
      if (!nv.contains(e.relatedTarget)) open(false);
    });
    pop.addEventListener('click', function (e) {
      if (e.target.closest('a')) open(false);
    });
  });
})();

// The Menu button on a phone. It listens on the document, because some pages draw their header after this runs.
(function () {
  var set = function (nav, open) {
    nav.setAttribute('data-mn', open ? 'open' : '');
    nav.querySelector('.mn').setAttribute('aria-expanded', String(open));
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.mn'), open = document.querySelector('nav[data-mn="open"]');
    if (b) { e.preventDefault(); set(b.closest('nav'), !open); }
    else if (open && !open.contains(e.target)) set(open, false);
  });
  document.addEventListener('keydown', function (e) {
    var open = e.key === 'Escape' && document.querySelector('nav[data-mn="open"]');
    if (open) { set(open, false); open.querySelector('.mn').focus(); }
  });
})();
