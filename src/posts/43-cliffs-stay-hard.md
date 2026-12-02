---
{
 "series": "New molecular fingerprints",
 "status": "published",
 "date": "2026-12-02",
 "title": "Activity cliffs stay hard for every fingerprint, new ones included",
 "slug": "cliffs-stay-hard",
 "order": 43,
 "read_minutes": 7,
 "thread": "molfp",
 "icon": "cliffs-stay-hard",
 "hero": "fig/p43_auc.json",
 "description": "On all 30 MoleculeACE potency datasets — 48,714 compounds with labelled cliff molecules — the bond-rooted and atom+bond fingerprints cut cliff-molecule error by 0.5–0.8% against ECFP4, inside the margin. Cliff molecules stay 22–26% harder than non-cliff ones for all of them, and fingerprint similarity detects cliff pairs at AUC 0.59.",
 "dek_html": "On all 30 MoleculeACE potency datasets — 48,714 compounds with labelled cliff molecules — the bond-rooted and atom+bond fingerprints cut cliff-molecule error by 0.5–0.8% against ECFP4, inside the margin. Cliff molecules stay 22–26% harder than non-cliff ones for all of them, and fingerprint similarity detects cliff pairs at AUC 0.59.",
 "blurb": "On all 30 MoleculeACE potency datasets, the bond-rooted and atom+bond fingerprints cut cliff-molecule error by under 1% against ECFP4. Cliff molecules stay 22–26% harder for every fingerprint, and similarity detects cliff pairs at AUC 0.59."
}
---
<p>An activity cliff is the case a fingerprint is supposed to be bad at: two molecules a chemist would call near-identical, with potencies that differ tenfold or more. Any representation built from local substructure puts them next to each other, so a model that interpolates over that representation has to be wrong about one of them.</p>
<p>I came to this from the reaction side, where <a href="../one-edit-away-reaction-cliffs/">one-edit cliffs</a> showed that which pairs count as cliffs depends on the fingerprint you measure similarity with. The molecular version has a published benchmark to test against, so the question can be answered rather than illustrated.</p>
<p>This is the sharpest available test of the bond notation, and the one I should have run first. If rooting features at bonds carries information that atom-rooted features miss, the place that information has to show up is exactly here: pairs that the atom-rooted fingerprint calls the same and chemistry calls different. A benchmark average can hide a win on 2% of the data. A cliff benchmark is that 2%.</p>
<h2>The setup</h2>
<p>All 30 potency datasets from <a href="https://github.com/molML/MoleculeACE">MoleculeACE</a> — 48,714 compounds, each dataset with its own cliff-molecule labels and its own official train/test split. Every fingerprint uses the same count-Tanimoto similarity, so nothing differs but the features. Two models, a support vector regressor and a 5-nearest-neighbour regressor, on the official split plus five random ones.</p>
<p>Three questions, which are not the same question:</p>
<ul>
<li><b>Prediction.</b> What is the error on the molecules labelled as cliffs?</li>
<li><b>Detection.</b> Given a pair of near-identical molecules, does low fingerprint similarity flag the ones whose potencies differ?</li>
<li><b>Resolution.</b> Does the fingerprint give close analogues distinct vectors at all, or does it collapse them? (The last column: the share of near-identical pairs it cannot tell apart.)</li>
</ul>
<table>
<thead><tr><th>Fingerprint</th><th>Cliff RMSE</th><th>Cliff ÷ non-cliff error</th><th>Pair AUC</th><th>Unresolved pairs</th></tr></thead>
<tbody>
<tr><td>ECFP4 — reference</td><td>0.727</td><td>1.24</td><td>0.590</td><td>0.1%</td></tr>
<tr><td>ECFP4 + bond fingerprint</td><td><b>0.721</b></td><td>1.24</td><td>0.591</td><td>0.0%</td></tr>
<tr><td>AB2 — atoms + bonds</td><td>0.722</td><td>1.22</td><td>0.590</td><td>0.0%</td></tr>
<tr><td>AM2 — atoms only</td><td>0.724</td><td>1.23</td><td>0.589</td><td>0.1%</td></tr>
<tr><td>BM2 — bonds only</td><td>0.727</td><td>1.22</td><td>0.590</td><td>0.0%</td></tr>
<tr><td>AB1 — atoms + bonds, radius 1</td><td>0.734</td><td>1.24</td><td>0.584</td><td>0.1%</td></tr>
<tr><td>ECFP2 — radius 1</td><td>0.757</td><td>1.26</td><td>0.578</td><td>0.7%</td></tr>
</tbody>
</table>
<h2>Prediction: a sub-1% difference</h2>
<p>The best of the new fingerprints improves cliff-molecule RMSE by <b>0.5 to 0.8%</b> relative to ECFP4. The margin for this series is 2% relative error, fixed before any of it ran, so these differences are inside the region where I committed in advance to calling two representations equivalent. As everywhere else in the series, nothing reaches the 0.95 probability threshold, so the formal verdict is inconclusive.</p>
<p>It is worth being precise about what a 0.008 RMSE difference means. It is not a small win. It is a difference of the size you get from re-running with a different random seed, reported on the subset of the data where the differences between fingerprints were supposed to be largest.</p>
<h2>Cliffs are 22–26% harder, for all of them</h2>
<p>The ratio column is the one I would keep if I could keep only one. Every fingerprint — the published baseline, mine, bond-rooted, atom-rooted, the union — has <b>22 to 26% higher error on cliff molecules than on non-cliff molecules</b>. The spread across seven representations is four percentage points of a 24% penalty.</p>
<p>So the cliff penalty is not a property of ECFP that a better fingerprint fixes. It is a property of doing regression on substructure-similarity features at all, and changing what the substructures are rooted at does not touch it. If you want cliffs, the thing to change is probably not the fingerprint.</p>
<h2>Detection: barely above chance</h2>
<figure class="rxf" data-rxfig="fig/p43_auc.json"><figcaption>Figure 1. Whether low fingerprint similarity flags an activity cliff, across 30 MoleculeACE datasets. Bars start at 0.5, which is chance, so the bar length is the entire discriminative signal. Pairs are near-identical SMILES (Levenshtein similarity ≥ 0.9), chosen without using any fingerprint, and a "cliff" is a tenfold or greater potency difference.</figcaption></figure>
<p>For detection I needed pairs of similar molecules chosen <em>without</em> a fingerprint, or the test would be circular. So pairs come from the notation: SMILES strings with Levenshtein similarity of 0.9 or more. Then the question is whether, among those pairs, the ones with lower fingerprint similarity are the ones with the tenfold potency gaps.</p>
<p>AUC is about <b>0.59</b> for everything. Chance is 0.5. A representation that could tell you which near-identical pairs are cliffs would be worth a great deal, and none of these is within reach of that — including the one in everybody's pipeline. This is the result I'd point a reader to if they only read one row of the table, because it is not a finding about my fingerprints at all: fingerprint similarity is a weak cliff detector in general, and the practice of using it as a cliff proxy deserves more scepticism than it gets.</p>
<h2>Resolution: where bonds genuinely help, and why it doesn't matter</h2>
<p>At radius 2 every fingerprint resolves essentially every close analogue — 0.0 to 0.1% of near-identical pairs get identical vectors. There is nothing to improve.</p>
<p>At radius 1 there is. ECFP2 collapses <b>0.7%</b> of close pairs into identical vectors; adding the bond-rooted features at the same radius drops that to <b>0.1%</b>, and cliff RMSE improves by about 2.7% — the largest effect in this post, and outside the margin. Bonds really do add resolving power.</p>
<p>And it still doesn't matter, because AB1 at 0.734 is worse than plain ECFP4 at 0.727. The bond features rescue a fingerprint whose radius is too small, and the cheaper rescue is to increase the radius. That is the same shape as the width result two posts ago: the bond notation helps a deficient configuration and adds nothing to a good one. Twice now, the apparent gain has turned out to be the baseline being handicapped.</p>
<h2>What would undercut this</h2>
<ul>
<li><b>The SVR is untuned.</b> MoleculeACE tunes its regularisation per dataset; I used one fixed value for every dataset and every fingerprint. Fair across arms, but the absolute errors are above what a tuned pipeline reports.</li>
<li><b>The cliff labels are partly ECFP-defined.</b> MoleculeACE's cliff flags were built using substructure similarity, including ECFP similarity. That gives ECFP-like fingerprints a structural advantage in the prediction columns, and it is a reason to trust the ratio and the pair-AUC results more than the head-to-head RMSE.</li>
<li><b>The pair-AUC uncertainty</b> comes from random half-subsamples of molecules, not from independent datasets, so it is an optimistic error bar.</li>
<li><b>Stereochemistry cliffs are untested</b>, which is the one cliff class where bond features ought to win outright: an E/Z or R/S pair is identical to an atom-rooted fingerprint without chirality invariants and distinct to a bond-rooted one with them. That experiment is the strongest remaining case for the bond notation and I have not run it.</li>
<li><b>No breakdown by target class</b> — 30 datasets averaged together can hide a real effect on kinases or GPCRs alone.</li>
</ul>
<p>The honest summary of the series so far: four ways of asking whether a bond-rooted notation helps a molecular fingerprint, and four answers of "not measurably". The next and last post is about what "not measurably" is worth when you only have a few dozen datasets to measure with.</p>
