---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-01",
 "title": "Most reaction datasets are a handful of reaction centres",
 "slug": "datasets-are-a-handful-of-centres",
 "order": 23,
 "read_minutes": 6,
 "thread": "space",
 "icon": "datasets-are-a-handful-of-centres",
 "hero": "fig/p23_coverage.json",
 "description": "Across 19 reaction datasets, ten bare reaction centres cover 98% of AHO, 96% of SNAr and 70% of Rad-6-RE, while RDB7 and RMG keep adding a new centre almost every reaction (Heaps β ≈ 0.97); E2/SN2 averages 151 reactions per centre against RGD1's 1.35.",
 "dek_html": "Across 19 reaction datasets, ten bare reaction centres cover 98% of AHO, 96% of SNAr and 70% of Rad-6-RE, while RDB7 and RMG keep adding a new centre almost every reaction (Heaps β ≈ 0.97); E2/SN2 averages 151 reactions per centre against RGD1's 1.35.",
 "blurb": "Across 19 reaction datasets, ten bare reaction centres cover 98% of AHO, 96% of SNAr and 70% of Rad-6-RE, while RDB7 and RMG keep adding a new centre almost every reaction (Heaps β ≈ 0.97); E2/SN2 averages 151 reactions per centre against RGD1's 1.35."
}
---
<p>The previous post found that, inside an exploding reaction space, the number of distinct reaction centres grows slowly. So how many centres does a real dataset contain? I reduced every reaction in 19 local datasets to its bare centre — the atoms whose bonds, charges or H counts change, with elements and bond orders only — and counted. Datasets without atom maps (RMG libraries and training sets, NIST, AHO, the HTE yield plates, LSFML) were mapped with RXNMapper first; hydrogens are folded into their heavy atoms so explicit-H and RXNMapper maps compare (the cost: H–H bonds don't show).</p>
<h2>Result 1: a 100-fold range in reactions per centre</h2>
<figure class="rxf" data-rxfig="fig/p23_per_centre.json"><noscript><img loading="lazy" alt="Reactions per bare centre in each dataset" src="fig/p23_per_centre.png" /></noscript><figcaption>Figure 1. Reactions per distinct bare centre, log scale. Hover for the most common centre and the share the top ten hold.</figcaption></figure>
<p>E2/SN2 has 151 reactions per bare centre (24 centres), AHO 60, USPTO-1K-TPL 52, Rad-6-RE 30. At the other end RDB7 has 5.3, the RMG kinetics libraries 2.8 and the RGD1 sample 1.35. These are different kinds of dataset wearing the same file format: one varies the environment around a few fixed bond changes, the other varies the bond changes themselves.</p>
<h2>Result 2: ten centres are most of a dataset, or almost none of it</h2>
<figure class="rxf" data-rxfig="fig/p23_coverage.json"><noscript><img loading="lazy" alt="Coverage by the N most common bare centres" src="fig/p23_coverage.png" /></noscript><figcaption>Figure 2. Share of each dataset covered by its N most common bare centres.</figcaption></figure>
<p>Ten bare centres cover 98% of AHO (asymmetric hydrogenation is, unsurprisingly, mostly one centre), 96% of SNAr, 70% of Rad-6-RE — and 15% of RDB7.</p>
<p>A cleaner way to say "saturating" is the Heaps exponent β: if the number of distinct radius-1 centres grows like (reactions)<sup>β</sup>, β ≈ 1 means nearly every new reaction brings a new centre. RDB7 (0.97) and RMG's family training set (0.99) are at 1; SNAr (0.44), USPTO-1K-TPL (0.55), AHO (0.57) and E2/SN2 (0.68) saturate.</p>
<figure class="rxf" data-rxfig="fig/p23_heaps.json"><noscript><img loading="lazy" alt="Heaps exponent per dataset" src="fig/p23_heaps.png" /></noscript><figcaption>Figure 3. Heaps exponent for radius-1 centres (datasets with at least 300 profiled reactions). Red: β above 0.9.</figcaption></figure>
<h2>Result 3: overlap is mostly hydrogenation and radicals</h2>
<figure class="rxf" data-rxfig="fig/p23_overlap.json"><noscript><img loading="lazy" alt="Overlap of bare centres between datasets" src="fig/p23_overlap.png" /></noscript><figcaption>Figure 4. Share of the row dataset&#39;s reactions whose bare centre also occurs in the column dataset.</figcaption></figure>
<p>Where the sets do meet, it is at the simplest centres. The AHO hydrogenation centre (C=C plus two H) occurs in most of the others, so 93% of AHO's reactions have a bare centre found in RDB7 or the RMG libraries. 99% of the gas-phase log k set has a centre that appears in RMG's kinetics libraries. E2/SN2, SNAr and the borylation set share almost nothing with anything.</p>
<p>And against what the reactants allow: RDB7 contains 3.1% of the depth-1 b2f2 products of its own reactants (B97-D3 Grambow 3.0%), and AHO, which is 95% one-step b2f2 chemistry, contains 0.23% of that space.</p>
<h2>Caveats</h2>
<ul>
<li>Big sets are subsampled: USPTO-1K-TPL 3,000 of 445,115; the RMG kinetics libraries and family training 2,000 each; AHO 2,000 of 3,339 substrate→product pairs.</li>
<li>RXNMapper maps are not gold maps; 72 LSFML reactions had a median map confidence of 0.17 and failed to parse.</li>
<li>The two HTE plates are a handful of reactions under many conditions (15 and 12 reactions), so their centre counts say little.</li>
</ul>
<h3>Reproduce it</h3>
<p><code>examples/rgd1_style_cards/</code>: <code>loaders.py</code> reads every dataset, <code>mapall.py</code> runs RXNMapper (cached in <code>cache/rxnmapper.json</code>, so nothing needs installing to rerun), <code>centres.py</code> + <code>alldata.py</code> write <code>alldata_stats.json</code> and <code>comparison_table.json</code>.</p>
