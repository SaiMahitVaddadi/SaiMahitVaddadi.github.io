// Main: logic for the page's design-component template (see assets/dc.js)
window.__DC = (function () {
class Component extends DCLogic {
  constructor(p) { super(p); this.state = { f: 'all' }; }
  renderVals() {
    const f = this.state.f;
    const chips = [['all', 'All'], ['research', 'Research'], ['tools', 'Tools'], ['industry', 'Industry']].map(([k, l]) => ({ label: l, on: f === k, pick: () => this.setState({ f: k }),
      style: 'font: 500 13px "IBM Plex Mono", monospace; border-radius: 999px; padding: 9px 16px; min-height: 38px; cursor: pointer; ' + (f === k ? 'background: #122323; color: #EEF8F8; border: 1px solid #122323' : 'background: transparent; color: #122323; border: 1px solid #C5D5D5') }));
    return { chips, showResearch: f === 'all' || f === 'research', showTools: f === 'all' || f === 'tools', showIndustry: f === 'all' || f === 'industry' };
  }
}
return Component;
})();
