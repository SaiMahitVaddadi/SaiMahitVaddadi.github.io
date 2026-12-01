// Papers: logic for the page's design-component template (see assets/dc.js)
window.__DC = (function () {
class Component extends DCLogic {
  constructor(p) { super(p); this.state = { open: null, copied: null }; }
  renderVals() {
    const list = [
      { n: 1, key: 'vaddadi2024', title: 'Graph to Activation Energy Models Easily Reach Irreducible Errors but Show Limited Transferability', before: '', after: ', Q. Zhao, B. M. Savoie', venue: 'J. Phys. Chem. A 128 (13), 2024', doi: '10.1021/acs.jpca.3c07240', first: true, summary: 'Several graph attention models reach the noise floor of the RGD1 data on held-out reactions (about 4 kcal/mol), but transfer poorly to new mechanisms, molecularity or molecule sizes.', bib: '@article{vaddadi2024graph,\n  title   = {Graph to Activation Energy Models Easily Reach Irreducible Errors but Show Limited Transferability},\n  author  = {Vaddadi, Sai Mahit and Zhao, Qiyuan and Savoie, Brett M.},\n  journal = {The Journal of Physical Chemistry A},\n  volume  = {128}, number = {13}, year = {2024},\n  doi     = {10.1021/acs.jpca.3c07240}\n}' },
      { n: 2, key: 'zhao2023', title: 'Comprehensive Exploration of Graphically Defined Reaction Spaces', before: 'Q. Zhao, ', after: ', M. Woulfe, L. A. Ogunfowora, S. S. Garimella, O. Isayev, B. M. Savoie', venue: 'Scientific Data 10, 145, 2023', doi: '10.1038/s41597-023-02043-z', first: false, summary: 'RGD1: a large dataset of reactions and transition states enumerated from molecular graphs, built for training reaction models.', bib: '@article{zhao2023comprehensive,\n  title   = {Comprehensive Exploration of Graphically Defined Reaction Spaces},\n  author  = {Zhao, Qiyuan and Vaddadi, Sai Mahit and Woulfe, M. and Ogunfowora, L. A. and Garimella, S. S. and Isayev, O. and Savoie, Brett M.},\n  journal = {Scientific Data},\n  volume  = {10}, pages = {145}, year = {2023},\n  doi     = {10.1038/s41597-023-02043-z}\n}' },
      { n: 3, key: 'wu2026', title: 'Model Gateway: Model Management Platform for Model-Driven Drug Discovery', before: 'Y.-S. Wu, N. A. Morin, et al.', after: '', me: false, venue: 'Drug Discovery Today, 2026 · preprint arXiv:2512.05462', doi: '', url: 'https://arxiv.org/abs/2512.05462', linkLabel: 'arXiv:2512.05462', first: false, summary: 'The platform that serves machine-learning and computational models across drug discovery: versioning, access control, asynchronous execution and autoscaling, with no failures up to 10,000 simultaneous clients in load tests.', bib: '@article{wu2026modelgateway,\n  title   = {Model Gateway: Model Management Platform for Model-Driven Drug Discovery},\n  author  = {Wu, Yan-Shiun and Morin, Nathan A. and others},\n  journal = {Drug Discovery Today},\n  year    = {2026},\n  note    = {Preprint: arXiv:2512.05462}\n}' },
      { n: 4, key: 'thesis2025', title: 'Can Computers Be Good Chemists? Graph Attention Networks for General Chemical Property Prediction', before: '', after: '', venue: 'PhD dissertation, Davidson School of Chemical Engineering, Purdue University, 2025', doi: '', url: '../projects/egat/index.html', first: true, summary: 'The thesis behind EGAT: edge-featured graph attention for reactions, molecular properties and mass spectra, and where those models stop transferring.', bib: '@phdthesis{vaddadi2025thesis,\n  title  = {Can Computers Be Good Chemists? Graph Attention Networks for General Chemical Property Prediction},\n  author = {Vaddadi, Sai Mahit},\n  school = {Purdue University},\n  year   = {2025}\n}' }
    ];
    const papers = list.map(p => ({ me: true, ...p,
      url: p.doi ? 'https://doi.org/' + p.doi : p.url,
      doiLabel: p.doi ? 'doi:' + p.doi : (p.linkLabel || 'Read about the work →'),
      open: this.state.open === p.key,
      copyLabel: this.state.copied === p.key ? 'Copied' : 'Copy BibTeX',
      toggle: () => this.setState({ open: this.state.open === p.key ? null : p.key, copied: null }),
      copy: () => { try { navigator.clipboard.writeText(p.bib); } catch (e) {} this.setState({ copied: p.key }); }
    }));
    return { papers };
  }
}
return Component;
})();
