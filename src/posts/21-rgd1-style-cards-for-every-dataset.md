---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-01",
 "title": "RGD1-style cards for every reaction dataset",
 "slug": "rgd1-style-cards-for-every-dataset",
 "order": 21,
 "read_minutes": 6,
 "thread": "data",
 "icon": "rgd1-style-cards-for-every-dataset",
 "hero": "fig/p21_violin.json",
 "description": "I ran RGD1's own summary figures on RDB7, E2/SN2 and Rad-6-RE: in RDB7 the barrier climbs steadily with the number of bonds broken (71 → 101 kcal/mol from b1 to b5), unlike RGD1's peak at b2, and RDB7 samples only 3.1% of the one-step chemistry its own reactants allow, over-weighting C–O and O–H changes.",
 "dek_html": "I ran RGD1's own summary figures on RDB7, E2/SN2 and Rad-6-RE: in RDB7 the barrier climbs steadily with the number of bonds broken (71 → 101 kcal/mol from b1 to b5), unlike RGD1's peak at b2, and RDB7 samples only 3.1% of the one-step chemistry its own reactants allow, over-weighting C–O and O–H changes.",
 "blurb": "I ran RGD1's own summary figures on RDB7, E2/SN2 and Rad-6-RE: in RDB7 the barrier climbs steadily with the number of bonds broken (71 → 101 kcal/mol from b1 to b5), unlike RGD1's peak at b2, and RDB7 samples only 3.1% of the one-step chemistry its own reactants allow, over-weighting C–O and O–H changes."
}
---
<p>The RGD1 paper (Zhao et al., <i>Sci. Data</i> 2023) has a figure I keep coming back to: for 176,992 elementary reactions it counts the reaction types, the atoms that react, the bonds that change, and then splits the activation energies by how many bonds break. I helped build RGD1, so I'm biased, but I think that page of statistics is the most useful thing a reaction dataset can ship. Most datasets don't. So I made the same cards for the other sets I have locally, starting with the three that ship atom maps and energies: RDB7/Grambow at ωB97X-D3, the E2/SN2 set, and Rad-6-RE.</p>
<h2>The cards, in one paragraph each</h2>
<ul>
<li><b>RDB7 / Grambow (ωB97X-D3, 23,922 reactions).</b> 48% b2f2 and 22% b3f3 with hydrogens counted, reactions of 3–7 heavy atoms, every reaction stored in both directions (11,861 forward/reverse pairs).</li>
<li><b>E2/SN2 (3,625).</b> Two reaction types only: 65% b1f1 (SN2) and 35% b2f2 (E2). The median barrier is 24.3 kcal/mol for SN2 and 12.0 for E2.</li>
<li><b>Rad-6-RE (31,923).</b> Radical chemistry: 42% b1f0 bond breaking and 31% b1f1. Its file states no unit for the reaction energies; the range matches eV, the paper's unit.</li>
<li><b>RGD1 gold sample (1,200).</b> The hand-checked sample I use for the mapping benchmark, drawn stratified by bNfM, so its spread (25% b2f2, 22% b3f3) is by design.</li>
</ul>
<h2>Result 1: in RDB7 barriers climb with every extra broken bond</h2>
<p>RGD1's Fig. 3b splits each forward/reverse pair into the higher barrier (ΔE‡max) and the lower one (ΔE‡min) and plots them by the number of bonds broken. In RGD1 the distributions peak at b2 and fall for b3 and beyond. The authors' explanation was that b3+ reactions in RGD1 were not enumerated on purpose: they turn up as unintended transition states, which biases them towards easy ones.</p>
<figure><img loading="lazy" src="fig/rgd1_fig3b.png" alt="RGD1 Fig. 3b: ΔE‡max and ΔE‡min by bonds broken" style="width:100%;max-width:520px;height:auto" /><figcaption>RGD1's own figure (Fig. 3b in Zhao, Vaddadi, Woulfe, Ogunfowora, Garimella, Isayev &amp; Savoie, <i>Sci. Data</i> 10, 145 (2023), <a href="https://doi.org/10.1038/s41597-023-02043-z">doi:10.1038/s41597-023-02043-z</a>; CC BY 4.0). File from the authors' repository, <a href="https://github.com/zhaoqy1996/RGD1">github.com/zhaoqy1996/RGD1</a>.</figcaption></figure>
<p>RDB7 enumerates differently (it comes from GDB-7 reactants and a single-ended search), and its barriers do what you would naively expect: the median ΔE‡max goes 71.4, 82.5, 84.9, 95.3 and 100.8 kcal/mol from b1 to b5, and ΔE‡min 25.5 → 51.7. That is consistent with the RGD1 explanation: when b3+ reactions are sampled like everything else, they are harder, not easier.</p>
<figure class="rxf" data-rxfig="fig/p21_violin.json"><noscript><img loading="lazy" alt="Median barriers by bonds broken in RDB7" src="fig/p21_violin.png" /></noscript><figcaption>Figure 1. RDB7 (ωB97X-D3/def2-TZVP), the 11,861 forward/reverse pairs split into the higher and lower barrier, by bonds broken. Hover for the IQR and n; b5 has only 29 pairs.</figcaption></figure>
<h2>Result 2: datasets differ hugely in how often they repeat themselves</h2>
<p>RGD1's other idea is the <i>model reaction</i>: cut every reaction down to the reacting atoms plus their neighbours out to depth k, and count how many distinct ones you have. At depth 1 RGD1 is unique by construction, and the gold sample reproduces that: 1,176 distinct depth-1 models for 1,200 reactions (1.02 per model). The others are much more repetitive. RDB7 has 14,477 depth-1 models (1.65 reactions each), Rad-6-RE 8,327 (3.83), and E2/SN2 only 536 (6.76) — and just 24 distinct bare centres.</p>
<figure class="rxf" data-rxfig="fig/p21_models.json"><noscript><img loading="lazy" alt="Reactions per model reaction at depths 0 to 2" src="fig/p21_models.png" /></noscript><figcaption>Figure 2. Reactions per distinct model reaction at depth 0 (the reacting atoms only), 1 and 2, log scale. Hover for the counts and the share of model reactions that occur once.</figcaption></figure>
<p>For a modeller this is the number that tells you what a random split is actually testing. In E2/SN2 every test reaction's depth-1 model has, on average, five or six siblings in training.</p>
<h2>Result 3: RDB7 samples 3% of what its reactants allow, unevenly</h2>
<p>For 120 RDB7 reactant sets I enumerated every b2f2 product RGD1-style. That gives 4,458 distinct reachable reactions; RDB7 contains 140 of them (3.1%), and those 140 are 44% of RDB7's reactions from the same reactants. The other 56% are reaction types outside depth-1 b2f2 (b3f3 and friends).</p>
<p>What is sampled is not a random 3%. Comparing the share of each bond change among RDB7's b2f2 reactions with its share among all reachable b2f2 reactions, RDB7 over-samples C–O changes (×1.54) and O–H (×1.57) and under-samples H–H (×0.44), O–O (×0.54) and C–H (×0.69). No bond-change type is missing entirely. The B97-D3 version of the same reactions points the same way for C–O, O–H, H–H and C–H.</p>
<figure class="rxf" data-rxfig="fig/p21_bias.json"><noscript><img loading="lazy" alt="Sampling ratio by bond type" src="fig/p21_bias.png" /></noscript><figcaption>Figure 3. Sampling ratio by bond type: share among the dataset&#39;s own b2f2 reactions divided by share among every reachable b2f2 reaction of the same reactants (1 = unbiased). The RGD1 gold row is a stratified sample, so treat it as a sanity check, not a property of RGD1.</figcaption></figure>
<h2>Caveats</h2>
<ul>
<li>bNfM here counts hydrogens explicitly; with hydrogens folded into their heavy atoms (as in the next two posts) RDB7 reads 40% b2f2.</li>
<li>Coverage uses 120 reactant sets, not all of RDB7, and only b2f2 enumeration.</li>
<li>The ratios in Figure 3 rest on 140 sampled reactions, so single-digit bond types (N–N, O–O) are noisy.</li>
</ul>
<h3>Reproduce it</h3>
<p><code>examples/rgd1_style_cards/</code> in the InteractiveRxn repo: <code>cards.py</code> builds the cards, <code>model_rxn.py</code> the depth-k model reactions, and <code>results.json</code> / <code>model_reactions.json</code> hold every number quoted here. The data are the Parquet files in <code>hf_datasets/</code> (Heid's reaction database) and the gold set.</p>
