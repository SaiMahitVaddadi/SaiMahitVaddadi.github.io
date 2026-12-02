---
{
 "series": "New molecular fingerprints",
 "status": "published",
 "date": "2026-12-01",
 "title": "Bonds alone are worse than atoms alone, and adding them to atoms doesn't help",
 "slug": "bonds-alone-are-worse",
 "order": 39,
 "read_minutes": 6,
 "thread": "molfp",
 "icon": "bonds-alone-are-worse",
 "hero": "fig/p39_vs_atom.json",
 "description": "The bond-rooted Morgan fingerprint lands about 1.6–1.9 margin units below the atom-rooted one in both model families, with the credible interval clear of zero; concatenating the two notations is still 0.7–1.1 units below atoms alone. The information bonds add is information the atoms already carried.",
 "dek_html": "The bond-rooted Morgan fingerprint lands about 1.6–1.9 margin units below the atom-rooted one in both model families, with the credible interval clear of zero; concatenating the two notations is still 0.7–1.1 units below atoms alone. The information bonds add is information the atoms already carried.",
 "blurb": "The bond-rooted Morgan fingerprint lands about 1.6–1.9 margin units below the atom-rooted one in both models, and concatenating the two notations is still below atoms alone. The information bonds add is information the atoms already carried."
}
---
<p>The first comparison is the internal one, and it needs no baseline library at all: same feature extractor, same hash, same fold, same datasets, same splits, same models. The only thing that differs is what the features are rooted at. If rooting at bonds helps, it should show here.</p>
<figure class="rxf" data-rxfig="fig/p39_vs_atom.json"><figcaption>Figure 1. Posterior mean shortfall against the atom-rooted fingerprint (AM2), in margin units — longer is worse. One margin unit is 0.01 AUROC for classification or 2% relative RMSE for regression, the region of practical equivalence fixed before the runs. Hover a bar for its 89% highest-density interval; all four exclude zero. Eight MoleculeNet datasets, scaffold splits.</figcaption></figure>
<h2>Bonds alone: clearly worse</h2>
<p>BM2 sits <b>1.87 margin units</b> below AM2 under the random forest (89% HDI −2.51 to −1.28) and <b>1.62</b> below it under the linear model (−2.58 to −0.58). Both intervals exclude zero, and the direction is the same in two model families that fail in different ways. In units you can feel, that is roughly 0.02 AUROC or 3–4% relative RMSE of lost performance.</p>
<p>The gap is widest on the regression sets, FreeSolv worst of all. That is the opposite of what the construction predicts. If bonds were the right unit for describing a molecule's hydration free energy, this is the set where a polarity-carrying bond description should pay.</p>
<h2>Why the line graph loses</h2>
<p>Three explanations, in decreasing order of how much I believe them.</p>
<p><b>The atom-rooted features already contain the bonds.</b> An ECFP feature at radius 2 is a hash of a subgraph, and a subgraph is atoms <em>and</em> their bonds. Walking out from an atom, you traverse bond orders, aromaticity and ring closures on the way. Rooting at bonds does not add a channel; it re-describes the same subgraph from a different centre. The only genuinely new information is the bond-specific invariants from post 38 — stereo, conjugation — which are a handful of bits in a vector of thousands.</p>
<p><b>A line graph is a coarser carrier of locality.</b> Radius 2 from an atom reaches a fixed, chemically familiar neighbourhood. Radius 2 through shared atoms spreads differently: a quaternary carbon joins six bond pairs at once, so one crowded atom collapses a large neighbourhood into a single step, while a linear chain stretches it out. The notion of "local environment" gets less uniform across a dataset, and a tree-based model that splits on individual features suffers for it.</p>
<p><b>Bond counts are larger and flatter.</b> There are more bonds than heavy atoms in any ring system, so a bond-rooted fingerprint spends more of its vector on features that discriminate less. Post 42 has the collision numbers; they are real, but too small to explain a gap this size on their own.</p>
<h2>Atoms plus bonds: still worse than atoms</h2>
<p>The obvious rescue is not to choose. Tag each hash with its notation, merge, fold into one vector, and let the model decide which features matter. The union can't lose information relative to either part.</p>
<p>It loses performance anyway: AB2 is <b>1.05</b> units below AM2 under the random forest (−1.56 to −0.53) and <b>0.69</b> below it under the linear model (−1.26 to −0.14). Adding features to a fingerprint made it worse, in both models, with intervals clear of zero.</p>
<p>That sounds paradoxical and isn't. Concatenating a weak representation onto a strong one at <em>fixed total width</em> is not free:</p>
<ul>
<li><b>The fold gets crowded.</b> Two feature sets now share 2048 slots, so collisions roughly double — 2.4% of AB2's features collide against 1.1% for the atom-rooted fingerprint.</li>
<li><b>The useful features get diluted.</b> A random forest sampling √p features per split now draws from a pool where a growing share are bond features that carry less signal. Dilution is a real cost in a model that samples, and ridge pays it too, through the shared penalty.</li>
</ul>
<p>So there is a width confound sitting inside the union, and it has to be controlled rather than argued about. Post 41 controls it, and that control is where the series' only apparent win dies.</p>
<h2>What this does not say</h2>
<p>Every verdict here is formally <em>inconclusive</em>: no comparison reaches the 0.95 probability threshold the test demands, because eight datasets is not much evidence. The intervals above are the honest summary — directional, consistent across models, not decisive. Post 44 is about why that distinction matters and why I'm reporting it rather than rounding it up.</p>
