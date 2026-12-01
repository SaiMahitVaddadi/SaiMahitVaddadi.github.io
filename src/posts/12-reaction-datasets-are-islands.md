---
{
 "title": "Reaction datasets are islands",
 "slug": "reaction-datasets-are-islands",
 "order": 12,
 "date": "2026-12-01",
 "read_minutes": 5,
 "thread": "data",
 "icon": "reaction-datasets-are-islands",
 "hero": "fig/pA_bnfm.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "I counted bonds broken and formed for 62,199 atom-mapped reactions from eight datasets. Each dataset sits in one or two bNfM cells, and one bond out from the reaction centre no two datasets share anything.",
 "dek_html": "I counted bonds broken and formed for 62,199 atom-mapped reactions from eight datasets. Each dataset sits in one or two bNfM cells, and one bond out from the reaction centre no two datasets share anything.",
 "blurb": "I counted bonds broken and formed for 62,199 atom-mapped reactions from eight datasets. Each dataset sits in one or two bNfM cells, and one bond out from the reaction centre no two datasets share anything."
}
---
<p>Every reaction-ML paper I read trains on one reaction dataset and, sooner or later, implies the model has learned something about reactions in general. So I asked a dumb question: what do the reaction datasets I've been collecting actually contain, if you describe each reaction only by how many bonds break and how many form?</p>
<p>That's the bNfM label RGD1 and YARP are organised around: <code>b2f2</code> means two bonds broken, two formed, counted on the bond-electron matrix with every hydrogen explicit, so a C=C going to C–C counts as one bond broken. I computed it, plus the reaction centre, for 62,199 atom-mapped reactions from eight datasets (every one ships its own atom map, so nothing here is a mapper's guess), and took RGD1's own counts for all 176,992 of its reactions. Two results:</p>
<ol>
<li><strong>Each dataset lives in one or two bNfM cells.</strong> Five of the eight put at least 92% of their reactions into their two biggest classes. The typical pair of datasets has a Jensen–Shannon divergence of 0.69 between their bNfM distributions, on a scale where 1 means no class in common.</li>
<li><strong>One bond out from the reaction centre, nothing is shared.</strong> Across 56 ordered pairs of datasets, the best case is 0.9% of one dataset's reactions whose centre plus its first shell appears anywhere in the other. Identical reactions across datasets: six.</li>
</ol>
<h2>Where each dataset sits</h2>
<figure class="rxf" data-rxfig="fig/pA_bnfm.json"><noscript><img loading="lazy" alt="Share of each dataset in each bNfM class" src="fig/pA_bnfm.png" /></noscript><figcaption>Figure 1. Share of each dataset in each bNfM class (bond-electron count, hydrogens explicit). RGD1's row is its full 176,992 reactions; the "RGD1 sample" row is the 1,200-reaction gold set, which was drawn stratified by bNfM, so its spread is by design.</figcaption></figure>

<p>Read across a row and most of the colour is in one or two cells:</p>
<ul>
<li><strong>Gas-phase rate constants</strong> (Heid's <code>lograte</code> set): 99.2% <code>b1f1</code>, mostly hydrogen abstractions.</li>
<li><strong>E2/SN2</strong> (von Rudorff et al.): <code>b1f1</code> and <code>b2f2</code> and nothing else. SN2 is one bond out, one in; E2 breaks C–H and C–X and forms H–Nu.</li>
<li><strong>Experimental SNAr</strong> (Jorner et al. 2021): 65.8% <code>b2f2</code>, the rest <code>b1f1</code>. The extra pair is the amine N–H that hands its proton to the leaving group.</li>
<li><strong>Phosphatase</strong> (Huang et al. 2015): 100% <code>b2f2</code>, phosphate hydrolysis every time.</li>
<li><strong>RGD1</strong>: 74.2% <code>b2f2</code>, 92.0% in its top two. RGD1 is a b2f2 enumeration and its own table says so.</li>
<li><strong>RDB7/Grambow</strong> (ωB97X-D3): 47.9% <code>b2f2</code>, 70.0% in its top two. The broadest of the computed sets.</li>
<li><strong>Rad-6-RE</strong>: 41.5% <code>b1f0</code>, single bond homolysis.</li>
<li><strong>USPTO patents</strong> (the 213 of my 500 gold reactions that balance): the only set that spreads out, 39.9% in its top two, because patent "reactions" are several elementary steps written as one.</li>
</ul>
<p>The closest pair is E2/SN2 against SNAr (divergence 0.27; both are substitutions). RGD1 against RDB7 is 0.33. The gas-phase rate set and the phosphatase set share no class at all (1.0).</p>
<h2>One bond out, they're strangers</h2>
<p>bNfM is a coarse label. Two datasets can both be mostly <code>b2f2</code> and share no chemistry. So I also wrote down each reaction's centre (the atoms whose bonds, charge or unpaired electrons change) as a reactant-fragment&gt;&gt;product-fragment string, maps cleared, hydrogens explicit, at depth k = 0 (the bare centre), 1 and 2 bonds out. Then, for every ordered pair of datasets, I asked what share of the first dataset's reactions have a centre that appears anywhere in the second.</p>
<figure class="rxf" data-rxfig="fig/pA_scaffold.json"><noscript><img loading="lazy" alt="Shared reaction centres across datasets at k = 0, 1, 2" src="fig/pA_scaffold.png" /></noscript><figcaption>Figure 2. For each depth k, the best case over the 56 ordered pairs of datasets: the share of one dataset's reactions whose depth-k centre also appears in the other (log scale; the median pair is 0% at every depth). Hover the bars for the pair.</figcaption></figure>

<p>At k = 0 some bare centres are shared: 16 of the 56 pairs are above 1%, and 98% of the phosphatase reactions have a bare centre that also occurs among the patents. Add one bond of context and it's over. The best pair at k = 1 is 0.9% (patents → RDB7); at k = 2 it's 0.6% (RGD1 sample → RDB7). The median pair is 0% at every depth.</p>
<p>Fingerprints say the same thing. With DRFP (2048 bits, radius 3) the median nearest-neighbour Tanimoto similarity of a reaction to its own dataset is 0.42; to another dataset it is 0.07. The closest cross pair is the gas-phase rates against Rad-6-RE (0.27), which makes sense: both are small radicals moving hydrogens.</p>
<figure class="rxf" data-rxfig="fig/pA_drfp.json"><noscript><img loading="lazy" alt="Nearest-neighbour DRFP similarity between datasets" src="fig/pA_drfp.png" /></noscript><figcaption>Figure 3. Median nearest-neighbour DRFP Tanimoto similarity from each reaction in a row dataset to the closest reaction in a column dataset (up to 1,500 unique reactions per set; the diagonal excludes the reaction itself).</figcaption></figure>

<p>And identical reactions? Six, all between the RGD1 gold sample and RDB7. (My RDB7 gold sample is itself drawn from RDB7, so I left it out of these comparisons.)</p>
<h2>So what</h2>
<p>If you train on RDB7 and test on SNAr, you're not testing generalisation within a distribution, you're testing transfer to chemistry the model has never seen one bond out from the centre. That might be exactly the test you want, but it should be named as that. "Pre-train on a big computed set, fine-tune on a small experimental one" is a reasonable plan; it just isn't interpolation.</p>
<p>The sizes don't line up either: the median reaction has 6 heavy atoms in RDB7, Rad-6-RE and the gas-phase set, 8 in RGD1 and E2/SN2, 19 in SNAr and 21 in the patents.</p>
<p>Caveats I'd want to know as a reader:</p>
<ul>
<li>The RGD1 sample is stratified by bNfM, so for RGD1's distribution I used RGD1's own feature table for all 176,992 reactions.</li>
<li>287 of the 500 patent reactions don't balance or aren't fully mapped, so only 213 are profiled.</li>
<li>Heid's copies are de-duplicated by mapped SMILES here (SNAr: 409 unique of 443 rows), and RDB7 contains each reaction in both directions.</li>
</ul>
<h3>Reproduce it</h3>
<p><code>examples/bnfm_across_datasets/</code> in the InteractiveRxn repo: <code>profile.py</code> computes the per-reaction profile (with InteractiveRxn's <code>bond_changes</code> and <code>rgd1_index.bond_delta</code>), <code>summarize.py</code> writes <code>results.json</code>, and <code>figdata.py</code> builds these figures and prints every number quoted here. The datasets are the Parquet files in <code>hf_datasets/</code> (Heid's reaction database, RGD1's feature table) plus the 2,100-reaction gold set.</p>
