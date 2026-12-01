---
{
 "title": "Bond dissociation, A-factors and selectivity: the open data landscape",
 "slug": "open-data-landscape",
 "order": 11,
 "date": "2026-12-01",
 "read_minutes": 6,
 "thread": "data",
 "icon": "open-data-landscape",
 "hero": "fig/p11_landscape_fig.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "I surveyed 51 open sources of reaction-property data. Computed bond dissociation energies are abundant and open; experimental ones are not. Experimental A-factors are the biggest hole of all.",
 "dek_html": "I surveyed 51 open sources of reaction-property data. Computed bond dissociation energies are abundant and open; experimental ones are not. Experimental A-factors are the biggest hole of all.",
 "blurb": "I surveyed 51 open sources of reaction-property data. Computed bond dissociation energies are abundant and open; experimental ones are not. Experimental A-factors are the biggest hole of all."
}
---
<p>The last post was about who owns the thermochemistry and kinetics data I already use. This one asks what else is out there: open datasets for bond dissociation energies, pre-exponential factors, selectivity, yield and enzyme kinetics. I went through 51 sources, read the licence on each record where I could, and built the open ones into Parquet next to the rest of the collection. Two results:</p>
<ol>
<li><strong>Computed bond dissociation energies are abundant and open; experimental ones are not.</strong> BDE-db2 has 831,871 DFT BDEs. The experimental values that can be shared number 82, and only 12 of those overlap the DFT set.</li>
<li><strong>Experimental A-factors are the biggest hole of all.</strong> Every open set of full Arrhenius parameters (A, n, Ea) is either computed or has no licence. The evaluated experimental compilations can't be redistributed, and almost nothing reports how A and Ea co-vary.</li>
</ol>
<h2>What I counted</h2>
<p>The 51 sources split by property like this: A-factors and full Arrhenius parameters 8, barrier heights 9, BDEs and radicals 6, thermochemistry 3, yield 11, selectivity 4, enzyme kinetics 5, atmospheric and aqueous rates 2, catalysis and pKa 3. Each one went into the same three tiers as before: open licence, gated (no licence file, share-alike or non-commercial), or not redistributable.</p>
<figure class="rxf" data-rxfig="fig/p11_landscape_fig.json"><noscript><img loading="lazy" alt="The largest set per property, computed vs experimental, by licence tier" src="fig/p11_landscape.png" /></noscript><figcaption>Figure 1. The largest set I found per property, on a log scale. Circles are computed, squares experimental. Green is an open licence, orange has no licence file (gated), gold means I couldn't read the record's licence from here (Zenodo and figshare are blocked in my build environment), grey can't be redistributed.</figcaption></figure>
<p>The picture is lopsided in a consistent way. Where the number comes from a quantum chemistry workflow, there are hundreds of thousands of records under CC BY or MIT. Where it comes from a measurement, the big collections are either closed or tiny.</p>
<h2>Bond dissociation: 831,871 computed, 82 measured</h2>
<p><a href="https://github.com/patonlab/BDE-db2">BDE-db2</a> (<a href="https://doi.org/10.1039/D3DD00169E">paper</a>) is the current workhorse: 831,871 homolytic BDEs at M06-2X/def2-TZVP for 65,540 molecules over ten elements (C, H, N, O, S, P, F, Cl, Br, I). Its predecessor behind <a href="https://github.com/NREL/alfabet">ALFABET</a> (<a href="https://doi.org/10.1038/s41467-020-16201-z">St. John et al. 2020</a>) has 290,664 for C/H/N/O, and <a href="https://github.com/mjwen/bondnet">BonDNet's</a> BDNCM set adds over 60,000 homolytic <em>and</em> heterolytic BDEs for charged molecules under CC BY 4.0 (<a href="https://doi.org/10.1039/D0SC05251E">Wen et al. 2021</a>).</p>
<p>The experimental side that I can actually share is BDE-db2's external test set: 82 values, all C–H, C–C, C–F or C–Cl. The large experimental compilations, the iBonD database and Luo's handbook, can't be redistributed.</p>
<figure class="rxf" data-rxfig="fig/p11_bde_fig.json"><noscript><img loading="lazy" alt="BDE coverage by bond type, and parity on the overlap" src="fig/p11_bde.png" /></noscript><figcaption>Figure 2. (a) Computed vs shareable experimental BDEs for the four bond types the experimental set covers. (b) The 12 experimental values whose molecule and bond appear in BDE-db2, against the DFT number in the database. Error bars are the experimental uncertainty.</figcaption></figure>
<p>Only 12 of the 82 experimental values are for a molecule and bond that are also in the 831,871. On those 12 the DFT matches experiment well: mean absolute error 1.29 kcal/mol, RMSE 1.50. The other 70 are molecules the database doesn't contain. So the benchmark everyone would want, DFT against experiment across chemical space, rests on a dozen points. The data model isn't the problem; the measurements just aren't open.</p>
<p>Of the BDE models, ALFABET is the one I can host on a free CPU Space today (BSD-3, weights on GitHub releases). BonDNet's checkpoints would also fit. The BDE-db2 models cover more elements, but the repo has no licence.</p>
<h2>A-factors: computed or unlicensed, never both open and measured</h2>
<p>Every open source of full modified-Arrhenius parameters I found is computed:</p>
<ul>
<li><a href="https://doi.org/10.5281/zenodo.6618262">RDB7</a>'s 104 CCSD(T)-F12 transition-state-theory fits (CC BY 4.0);</li>
<li>about 1,800 H-abstractions at DLPNO-CCSD(T)-F12 from <a href="https://doi.org/10.1039/d6dd00113k">Pieters &amp; Grinberg Dana</a>, with an Arrhenius-layer model.</li>
</ul>
<p>The measured ones sit in collections I can't share: NIST Chemical Kinetics, the IUPAC and JPL atmospheric evaluations, and the published combustion mechanisms. The closest thing to an open experimental set is RMG-database's 2,698 NIST determinations, which carry their references but no licence (gated, as in the last post).</p>
<figure class="rxf" data-rxfig="fig/p11_afactor_fig.json"><noscript><img loading="lazy" alt="Uncertainty reported in RMG&#x27;s NIST records" src="fig/p11_afactor_uncertainty.png" /></noscript><figcaption>Figure 3. What RMG's 2,698 NIST rate determinations report about uncertainty. 1,432 report none. 509 give separate uncertainties on A and Ea (860 of the A uncertainties are multiplicative, like ×/÷ 2). None gives the covariance.</figcaption></figure>
<p>That last point matters more than it looks. A and Ea trade off: fit a rate over a narrow temperature range and you can raise both and get nearly the same k(T). A model that predicts A and Ea as two independent numbers will be confidently wrong outside the fitted range. If you want ML to supply priors for kinetic fitting, which was post 6's argument, you need the joint distribution. I couldn't find a single open dataset that reports it.</p>
<h2>Yield and selectivity: open, but shaped by what got published</h2>
<p>Yield is the best-served experimental property, because high-throughput plates live on GitHub under MIT-style licences: the Buchwald–Hartwig plate, the Suzuki plate, and <a href="https://github.com/b-shields/edbo">EDBO</a>'s direct arylation. Literature-scale yields come only from USPTO (CC0) and ORD (CC BY-SA).</p>
<figure class="rxf" data-rxfig="fig/p11_yields_fig.json"><noscript><img loading="lazy" alt="Yield and ee distributions" src="fig/p11_yields_ee.png" /></noscript><figcaption>Figure 4. (a) Yield distributions per 5% bin. 29% of EDBO's 1,728 direct-arylation runs are exactly 0%, and 6% of the Buchwald–Hartwig wells; the 2,811 yields reported in the literature-mined asymmetric-hydrogenation set are piled up at the top. (b) Enantioselectivity in that set: median ee 91%, 53% of records at 90% or above.</figcaption></figure>
<p>The plates record failures because a plate runs every combination. The literature mostly records what worked. A yield model trained only on literature has hardly seen a zero. For selectivity, <a href="https://github.com/licheng-xu-echo/AHO">AHO</a> (<a href="https://doi.org/10.1002/anie.202106880">Xu et al. 2021</a>) is the one large open enantioselectivity set: 12,619 asymmetric hydrogenations under MIT. One trap: it stores ee as a fraction from 0 to 1, not a percentage. The large regioselectivity sets, such as <a href="https://doi.org/10.1039/d0sc04823b">Guan &amp; Coley's</a>, are built on Pistachio or Reaxys and can't be redistributed. The open ones are small, like the 652 regioselectivity records in the <a href="https://github.com/ETHmodlab/lsfml">late-stage borylation set</a>.</p>
<h2>The easy win: enzyme kinetics</h2>
<p>The surprise was enzymes. <a href="https://brenda-enzymes.de/copy.php">BRENDA</a> is now CC BY 4.0, and a dump ships inside the MIT-licensed <a href="https://github.com/hesther/enzymemap">EnzymeMap</a> repo, so kcat and KM across every EC class are the easiest large experimental kinetics set to host. <a href="https://github.com/SysBioChalmers/DLKcat">DLKcat</a>'s 17,010 kcat values (GPL-3.0) are already built. SABIO-RK's licence is non-transferable, so it stays private.</p>
<h2>What I'm adding first</h2>
<ol>
<li>BDE-db2 — built, gated (no licence), paired with an ALFABET Space.</li>
<li>AHO — built, MIT.</li>
<li>DLKcat — built, GPL-3.0.</li>
<li>Late-stage C–H borylation — built, MIT.</li>
<li>EDBO direct arylation — built, MIT, with real zeros.</li>
<li>BonDNet BDNCM — CC BY 4.0, script ready.</li>
<li>The [3+2] cycloaddition profiles (Stuyver, Jorner &amp; Coley 2023) — 5,269 ΔG‡, CC BY 4.0.</li>
<li>Chung &amp; Green solvent effects (<a href="https://doi.org/10.5281/zenodo.8423911">Zenodo 8423911</a>) — the only large solvent-on-rate set, CC BY 4.0.</li>
<li>BRENDA via EnzymeMap — CC BY 4.0.</li>
<li>HiTEA and Olympus — MIT HTE yield spaces.</li>
</ol>
<p>And two emails: one to the Paton group asking for a licence on BDE-db2 and the radical files, one to anyone sitting on measured A-factors with uncertainties. If you have rate data with the A–Ea covariance, please put it somewhere with a licence. It's the dataset this field is missing.</p>
<h3>Reproduce it</h3>
<p>The inventory is in <code>hf_datasets/INVENTORY_more.md</code> in the InteractiveRxn repo, with a folder per built dataset. The numbers and figure data in this post come from <code>examples/blog_open_data_landscape/figdata.py</code>, which reads that Parquet.</p>
