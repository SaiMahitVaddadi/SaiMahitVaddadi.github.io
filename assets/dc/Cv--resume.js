// Cv: logic for the page's design-component template (see assets/dc.js)
window.__DC = (function () {
class Component extends DCLogic {
  renderVals() {
    const jobs = [
      { when: 'Jul 2025 – present', role: 'AI/ML Engineer', org: 'Onebridge (a Marlabs company) · client: Eli Lilly', points: ['Build and evaluate property-prediction models across small and large molecules, with uncertainty and out-of-distribution flags on every prediction.', 'Automated the path from a local training run to a registered, served model on Model Gateway, with CI/CD for its images.', 'Lead Accelerator Hub initiatives: five accelerators, with collaborators and advisors.'] },
      { when: 'Sep 2024 – Feb 2025', role: 'AI/ML Intern', org: 'Blueprint Medicines', points: ['Built a generative design pipeline that scores candidate molecules for similarity, toxicity, binding and synthesizability, and benchmarked reinforcement-learning and diffusion generators.'] },
      { when: '2021 – 2025', role: 'PhD Researcher', org: 'Purdue University · Savoie group', points: ['Developed EGAT, an edge-featured graph attention network, for reaction and molecular property prediction (J. Phys. Chem. A, 2024).', 'Co-authored the RGD1 reaction dataset (Scientific Data, 2023); released trained models on Zenodo and Figshare.', 'Onboarded three new lab members.'] },
      { when: '2023', role: 'Team lead', org: 'Molecular Stethoscope', points: ['Led an eight-person team of graduate and undergraduate students across math, science and computer science.'] },
      { when: '2018 – 2021', role: 'Undergraduate researcher', org: 'University of Delaware', points: ['Used genetic algorithms and molecular dynamics (LAMMPS, ASE) to place vacancies in metal-catalyst nanoparticles until simulated spectra matched measured IR and EXAFS.'] }
    ];
    return { jobs, printIt: () => { try { window.print(); } catch (e) {} } };
  }
}
return Component;
})();
