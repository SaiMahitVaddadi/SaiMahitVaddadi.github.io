---
{
 "series": "New molecular fingerprints",
 "status": "published",
 "date": "2026-12-01",
 "title": "My atom-rooted control ties ECFP4. That's the only good news",
 "slug": "against-ecfp4",
 "order": 40,
 "read_minutes": 6,
 "thread": "molfp",
 "icon": "against-ecfp4",
 "description": "Against the ECFP4 count reference, my own atom-rooted implementation lands at +0.15 and +0.11 margin units — a tie, which validates the pipeline. The atom+bond fingerprint lands at −0.77 and −0.60, and at 4096 bits the random forest's interval spans six margin units, which is what an underpowered benchmark looks like.",
 "dek_html": "Against the ECFP4 count reference, my own atom-rooted implementation lands at +0.15 and +0.11 margin units — a tie, which validates the pipeline. The atom+bond fingerprint lands at −0.77 and −0.60, and at 4096 bits the random forest's interval spans six margin units, which is what an underpowered benchmark looks like.",
 "blurb": "Against the ECFP4 count reference, my own atom-rooted implementation ties — which validates the pipeline. The atom+bond fingerprint lands below it, and at 4096 bits the random forest's interval spans six margin units."
}
---
<p>Post 39 compared my fingerprints with each other. That is the cleanest comparison available, and also the one a reviewer should trust least, because every arm of it shares my code. The reference that matters is the one in everyone's pipeline: the ECFP4 count fingerprint, out of scikit-fingerprints, which the <a href="https://arxiv.org/abs/2508.06199">representation benchmarks</a> keep finding that neural embeddings fail to beat.</p>
<table>
<thead><tr><th>vs ECFP4 counts</th><th>random forest</th><th>linear</th></tr></thead>
<tbody>
<tr><td><b>AM2</b> — atoms only</td><td>+0.15 (−0.73 to +1.05)</td><td>+0.11 (−0.57 to +0.81)</td></tr>
<tr><td><b>AB2</b> — atoms + bonds</td><td>−0.77 (−1.43 to −0.05)</td><td>−0.60 (−1.33 to +0.16)</td></tr>
<tr><td><b>AB2 at 4096 bits</b>, vs ECFP4 at 4096</td><td>−0.42 (−3.63 to +2.75)</td><td>−0.62 (−1.04 to −0.21)</td></tr>
</tbody>
</table>
<p><em>Posterior mean difference from the ECFP4 count fingerprint in margin units, with the 89% highest-density interval in brackets. One margin unit is 0.01 AUROC or 2% relative RMSE. Positive is better than ECFP4. The 4096-bit random forest arm covers five datasets rather than eight.</em></p>
<h2>The control that earns the rest</h2>
<p>My atom-rooted fingerprint, AM2, is an ECFP-like fingerprint written from scratch: my invariants, my hashing, my fold. Against RDKit's ECFP4 counts it lands at <b>+0.15</b> margin units under the random forest (−0.73 to +1.05) and <b>+0.11</b> under the linear model (−0.57 to +0.81). Both intervals are centred almost exactly on zero.</p>
<p>That is the result I most wanted, and it is worth more than it looks. It says the feature extraction, the hashing, the fold, the splits, the models and the scoring are all behaving: a re-implementation of a known-good fingerprint scores like the known-good fingerprint. Had AM2 come out a unit ahead, I would be reading this series as a bug hunt rather than a benchmark. Every negative result that follows rests on this tie.</p>
<h2>Atoms plus bonds, against the thing people actually use</h2>
<p>The atom+bond fingerprint lands at <b>−0.77</b> under the random forest (−1.43 to −0.05) and <b>−0.60</b> under the linear model (−1.33 to +0.16). So: roughly equal to ECFP4, or slightly worse, with the random forest's interval just clear of zero and the linear model's just touching it.</p>
<p>Put next to post 39's internal comparison, the picture is consistent. Atoms alone reproduce ECFP4. Bonds alone are much worse. Atoms plus bonds sit between them, closer to atoms. Nothing about adding a bond notation moves the benchmark in the direction a new fingerprint needs to move.</p>
<h2>The wide-vector row, and what it teaches</h2>
<p>At 4096 bits — AB2 against ECFP4 at the same width — the two models disagree in an instructive way. The linear model gives <b>−0.62</b> with a tight interval (−1.04 to −0.21). The random forest gives <b>−0.42</b> with an interval from <b>−3.63 to +2.75</b>: six margin units wide, consistent with a large win and a large loss at once.</p>
<p>That spread is not a property of the fingerprint. It is the benchmark running out of evidence. The random forest arm at that width covers five datasets instead of eight, the trees were cut down on the three largest sets to fit the compute I had, and a hierarchical model given five noisy dataset means with heavy tails returns exactly this: a posterior that declines to commit. The useful reading is "this comparison was not measured", not "the result is −0.42".</p>
<p>I report it because leaving it out would make the series look tidier than the evidence is. An interval that wide is a cost line, and the honest response is to say which comparisons the design could actually resolve. Post 43 does that properly.</p>
<h2>The surviving candidate</h2>
<p>One configuration in the whole grid does beat ECFP4 with an interval clear of zero: a radius-1 ECFP concatenated with a radius-1 bond fingerprint, <b>+1.10</b> units under the random forest and <b>+1.09</b> under the linear model. That is the Godin-style construction — concatenate a bond-centred fingerprint onto a circular one — and for an afternoon it looked like the series had a positive result after all.</p>
<p>It has one obvious confound. Next post.</p>
