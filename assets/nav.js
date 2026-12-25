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
