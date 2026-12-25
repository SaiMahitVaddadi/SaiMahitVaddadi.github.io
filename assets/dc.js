// dc.js — a small renderer for the site's design-component pages.
//
// Each page ships its markup in <template id="dc-tpl"> and its logic as a
// `Component` class (window.__DC). The template language is the one the v3
// design canvas uses: {{ dotted.path }} holes in text and attributes,
// <sc-for list="{{ xs }}" as="x">, <sc-if value="{{ cond }}">, and whole-value
// event attributes such as onClick="{{ handler }}". renderVals() supplies the
// values; setState() re-renders. Written for this site; no dependencies.
(function () {
  'use strict';
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch, cb) {
      const next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
      this.state = Object.assign({}, this.state, next || {});
      if (this.__render) this.__render();
      if (cb) cb();
    }
    forceUpdate() { if (this.__render) this.__render(); }
  }
  window.DCLogic = DCLogic;

  function lookup(path, scope) {
    const p = path.trim();
    if (p === 'true') return true;
    if (p === 'false') return false;
    if (p === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(p)) return Number(p);
    if (/^(['"]).*\1$/.test(p)) return p.slice(1, -1);
    let v = scope;
    for (const k of p.split('.')) { if (v == null) return undefined; v = v[k]; }
    return v;
  }
  const str = (v) => (v == null || v === false ? '' : String(v));
  const fill = (s, scope) => s.replace(HOLE, (_, p) => str(lookup(p, scope)));

  function setAttr(el, name, raw, scope) {
    const whole = raw.match(WHOLE);
    if (/^on[a-z]+$/.test(name)) {
      const fn = whole ? lookup(whole[1], scope) : null;
      if (typeof fn !== 'function') return;
      let ev = name.slice(2);
      if (ev === 'change' && /^(INPUT|TEXTAREA)$/.test(el.tagName) && el.type !== 'checkbox' && el.type !== 'radio') ev = 'input';
      el.addEventListener(ev, (e) => {
        if (ev === 'click' && el.tagName === 'A' && (el.getAttribute('href') || '') === '#') e.preventDefault();
        fn(e);
      });
      return;
    }
    if (!whole) { el.setAttribute(name, raw.indexOf('{{') < 0 ? raw : fill(raw, scope)); return; }
    const v = lookup(whole[1], scope);
    if (v == null) return;
    if (typeof v === 'boolean') {
      if (name.startsWith('aria-') || name.startsWith('data-')) el.setAttribute(name, String(v));
      else if (v) el.setAttribute(name, '');
      return;
    }
    if (typeof v === 'object' || typeof v === 'function') return;
    el.setAttribute(name, String(v));
    if (name === 'value' && 'value' in el) el.value = String(v);
  }

  function renderChildren(src, scope, out) {
    for (const n of src.childNodes) renderNode(n, scope, out);
  }
  function renderNode(n, scope, out) {
    if (n.nodeType === 3) { out.appendChild(document.createTextNode(n.nodeValue.indexOf('{{') < 0 ? n.nodeValue : fill(n.nodeValue, scope))); return; }
    if (n.nodeType !== 1) return;
    const tag = n.localName;
    if (tag === 'helmet') return;
    if (tag === 'sc-for') {
      const m = (n.getAttribute('list') || '').match(WHOLE);
      const list = m ? lookup(m[1], scope) : null;
      const as = n.getAttribute('as') || 'item';
      if (Array.isArray(list)) list.forEach((item, i) => {
        const s = Object.create(scope); s[as] = item; s.$index = i;
        renderChildren(n, s, out);
      });
      return;
    }
    if (tag === 'sc-if') {
      const m = (n.getAttribute('value') || '').match(WHOLE);
      if (m && lookup(m[1], scope)) renderChildren(n, scope, out);
      return;
    }
    const el = n.namespaceURI && n.namespaceURI !== 'http://www.w3.org/1999/xhtml'
      ? document.createElementNS(n.namespaceURI, n.localName) : document.createElement(n.localName);
    for (const a of n.attributes) setAttr(el, a.name, a.value, scope);
    renderChildren(n.localName === 'template' ? n.content : n, scope, el);
    out.appendChild(el);
  }

  function mount() {
    const root = document.getElementById('dc-root');
    const tpl = document.getElementById('dc-tpl');
    const C = window.__DC;
    if (!root || !tpl || !C) return;
    let props = {};
    try { props = JSON.parse(root.getAttribute('data-props') || '{}'); } catch (e) { props = {}; }
    const comp = new C(props);
    if (!comp.state) comp.state = {};
    const draw = () => {
      const active = document.activeElement;
      const keep = active && root.contains(active) && active.id ? { id: active.id, s: active.selectionStart, e: active.selectionEnd } : null;
      const vals = (comp.renderVals && comp.renderVals()) || {};
      const frag = document.createDocumentFragment();
      renderChildren(tpl.content, vals, frag);
      root.replaceChildren(frag);
      if (keep) {
        const el = document.getElementById(keep.id);
        if (el) { el.focus(); try { el.setSelectionRange(keep.s, keep.e); } catch (e) { /* not a text field */ } }
      }
    };
    comp.__render = draw;
    draw();
    root.setAttribute('data-dc-ready', '');
    if (comp.componentDidMount) comp.componentDidMount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
