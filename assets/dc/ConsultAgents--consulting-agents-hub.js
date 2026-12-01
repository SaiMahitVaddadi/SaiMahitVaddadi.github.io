// ConsultAgents: logic for the page's design-component template (see assets/dc.js)
window.__DC = (function () {
class Component extends DCLogic {
  constructor(props) { super(props); this.state = {"filter": "all"}; }
  renderVals() {
    const f = this.state.filter; const on = "font: 600 14.5px 'Bricolage Grotesque', sans-serif; background: #F6B84D; color: #0A1919; border: 1px solid #F6B84D; border-radius: 999px; padding: 10px 18px; min-height: 44px; cursor: pointer"; const off = "font: 600 14.5px 'Bricolage Grotesque', sans-serif; background: transparent; color: #E3F0F0; border: 1px solid #2B4242; border-radius: 999px; padding: 10px 18px; min-height: 44px; cursor: pointer";
    const v = { show_deployed: f !== 'available', show_available: f !== 'deployed', show_custom: f === 'all' };
    ['all','deployed','available'].forEach((k) => { v['is_' + k] = f === k; v['b_' + k] = f === k ? on : off; v['f_' + k] = () => this.setState({ filter: k }); });
    return v;
  }
}
return Component;
})();
