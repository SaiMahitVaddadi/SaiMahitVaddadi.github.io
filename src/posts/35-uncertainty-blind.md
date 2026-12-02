---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "Chemprop ships eleven uncertainty estimators, and none of them can see a molecule",
 "slug": "uncertainty-blind",
 "order": 35,
 "read_minutes": 6,
 "thread": "gnn-perf",
 "icon": "uncertainty-blind",
 "description": "Chemprop has an unusually complete uncertainty stack: 11 estimators, 10 calibrators, 9 evaluators. MVE, deep ensembles, three flavours of evidential regression, MC dropout, quantile regression, two Dirichlet variants. Then you go looking for the thing the literature actually recommends, and it isn't there — and the reason it isn't there is architectural rather than an oversight.",
 "dek_html": "Chemprop has an unusually complete uncertainty stack: 11 estimators, 10 calibrators, 9 evaluators. MVE, deep ensembles, three flavours of evidential regression, MC dropout, quantile regression, two Dirichlet variants. Then you go looking for the thing the literature actually recommends, and it isn&#x27;t there — and the reason it isn&#x27;t there is architectural rather than an oversight.",
 "blurb": "Chemprop has an unusually complete uncertainty stack: 11 estimators, 10 calibrators, 9 evaluators. MVE, deep ensembles, three flavours of evidential regression, MC dropout, quantile regression, two Dirichlet variants. Then you go looking for the thing the literature actually recommends, and it isn't there — and the reason it isn't there is architectural rather than an oversight."
}
---
<p>Chemprop has an unusually complete uncertainty stack: <b>11 estimators, 10 calibrators, 9 evaluators.</b> MVE, deep ensembles, three flavours of evidential regression, MC dropout, quantile regression, two Dirichlet variants. You can calibrate with z-scaling, Zelikman intervals, MVE-weighting, conformal regression, Platt scaling or isotonic regression, then evaluate with NLL, miscalibration area, ENCE, Spearman or conformal coverage.</p>
<p>Then you go looking for the thing the literature actually recommends, and it isn't there — and the reason it isn't there is architectural rather than an oversight.</p>
<h2>The interface</h2>
<p>Every calibrator in <code>chemprop/uncertainty/calibrator.py</code> has one of two signatures:</p>
<pre><code>def fit(self, preds: Tensor, uncs: Tensor, targets: Tensor, mask: Tensor) -&gt; Self
def fit(self, uncs: Tensor, targets: Tensor, mask: Tensor) -&gt; Self
def apply(self, uncs: Tensor) -&gt; Tensor</code></pre>
<p>Predictions, uncertainties, targets, a mask. <b>No molecule. No dataset. No training set.</b> The evaluators are the same. And it isn't that the chemistry is reached indirectly either:</p>
<ul>
<li><code>rdkit</code> is imported <b>nowhere</b> in <code>chemprop/uncertainty/</code></li>
<li><code>DataStructs</code> — RDKit's fingerprint-similarity module — is imported <b>nowhere in <code>chemprop/</code> at all</b></li>
</ul>
<p>So the entire UQ stack is a pure post-processor over numeric columns. It can rescale a variance; it cannot ask <em>how far is this molecule from anything I was trained on.</em></p>
<p>That matters because of what four independent studies converged on. Hirschfeld et al. found a random forest on MPNN features beat the network's own UQ heads. Tran et al. got the same from a convolution-fed Gaussian process. Wollschläger et al. (ICML 2023) formalised it as a GP on GNN features. Parrondo-Pizarro et al. (JCIM 2026) landed on error models over learned features. Four groups, four methods, one shape: <b>a learned secondary model over the representation beats the uncertainty head.</b> Chemprop ships none of it, and the interface above is why — a secondary model needs the features and the training set, and <code>fit(preds, uncs, targets, mask)</code> has neither.</p>
<p>There's also no Venn-ABERS calibrator and no CRPS evaluator, ever, in any version.</p>
<h2>Three things I verified in the source</h2>
<p><b>1. The <code>spearman</code> evaluator is mathematically invariant to two of the four regression calibrators.</b></p>
<p><code>ZScalingCalibrator.apply</code> and <code>ZelikmanCalibrator.apply</code> are both, verbatim:</p>
<pre><code>return uncs * self.scalings**2</code></pre>
<p>A per-task multiplication by a non-negative scalar. And <code>SpearmanEvaluator</code> computes a <em>rank</em> correlation between uncertainties and absolute errors. Rank correlation is invariant under any strictly increasing transform, so it cannot move. Measured, over four orders of magnitude of scaling:</p>
<table>
<thead>
<tr>
<th>scalings²</th>
<th>Spearman</th>
<th>Δ from uncalibrated</th>
</tr>
</thead>
<tbody>
<tr>
<td>0.01</td>
<td>0.968254630085</td>
<td>+0.000e+00</td>
</tr>
<tr>
<td>1.00</td>
<td>0.968254630085</td>
<td>+0.000e+00</td>
</tr>
<tr>
<td>3.70</td>
<td>0.968254630085</td>
<td>+0.000e+00</td>
</tr>
<tr>
<td>10000.00</td>
<td>0.968254630085</td>
<td>+0.000e+00</td>
</tr>
</tbody>
</table>
<p>Identical to twelve decimal places. So <code>--calibration-method zscaling --evaluation-methods spearman</code> is a no-op, silently. It's not a bug — both halves are correct in isolation — but the CLI will happily let you spend a calibration set proving nothing, and nothing warns you.</p>
<p><b>2. The ENCE evaluator mishandles masked labels, and another evaluator in the same file gets it right.</b></p>
<p><code>ExpectedNormalizedErrorEvaluator.evaluate</code> begins:</p>
<pre><code>masked_preds = preds * mask
masked_targets = targets * mask
masked_uncs = uncs * mask
errors = torch.abs(masked_preds - masked_targets)
sort_idx = torch.argsort(masked_uncs, dim=0)</code></pre>
<p>Multiplying by a boolean mask <b>zeroes masked entries rather than removing them</b>:</p>
<pre><code>uncs        = [5. 3. 9. 1.]
mask        = [T  F  T  F]
uncs * mask = [5. 0. 9. 0.]      &lt;- masked rows become 0.0
argsort     = [1 3 0 2]          &lt;- and sort into the lowest bins</code></pre>
<p>ENCE then chunks the sorted array into 100 bins and computes <code>|RMV − RMSE| / RMV</code> per bin. Every masked row lands in the low-uncertainty bins carrying a fake zero error, so the bottom bins are filled with absent data, <code>RMV → 0</code>, and the normalisation divides by approximately zero.</p>
<p>For a dense single-task set this never fires. For <b>sparse multi-task data it dominates</b> — Tox21 and SIDER are mostly missing labels, which is the regime ENCE is most useful in. And the <code>SpearmanEvaluator</code> eleven lines away does the masking correctly, with boolean indexing:</p>
<pre><code>uncs_j = uncs[:, j][mask_j]</code></pre>
<p>Two evaluators, one file, two different masking conventions, one of them wrong.</p>
<p><b>3. Ensemble variance is biased low, at five call sites.</b></p>
<pre><code>vars = torch.var(stacked_preds, dim=0, correction=0)</code></pre>
<p><code>correction=0</code> is the population variance, dividing by <em>M</em> rather than <em>M − 1</em>. For a 5-model ensemble that understates the variance by 20%; for the 2-model ensembles people actually run under compute pressure, by 50%. Ensemble variance is already known to under-estimate — Kahle &amp; Zipoli measured deep ensembles underestimating uncertainty "by an order of magnitude" far from data, because members "deviate in a very similar fashion, most probably due to common biases" — so a further systematic factor in the same direction is the wrong direction to be sloppy in.</p>
<h2>What the literature says the heads can't do anyway</h2>
<p>Even fixed, the architectural problem stands, because the failure modes are not calibration failures.</p>
<p><b>MVE's real pathology is a training failure, not a scaling one.</b> Seitzer et al.'s "rich get richer" effect: a mean-variance network down-weights high-error points through the variance term, so it stops fitting exactly the regions it is uncertain about. The standard mitigations are β-NLL, a variance floor, or warming up the mean head before the variance head. Chemprop has <b>none of the three</b>. And Hirschfeld's datum is the one to lead with: MPNN MVE's <b>most confident 25% of Lipophilicity predictions had a higher RMSE than the entire test set.</b> The ranking was worse than useless — it was inverted.</p>
<p><b>The classic OOD scores don't work on molecules.</b> MSP, Energy and ODIN score 45–57 AUROC on BACE/BBBP/HIV while the same backbone reaches 79–97% in-distribution accuracy (SGOOD, CIKM 2024). On BACE all three are <em>below</em> 50 — anti-correlated. There's a theorem for it: ReLU networks produce almost always high-confidence predictions far from the training data (Hein et al., CVPR 2019), and a D-MPNN is a ReLU network.</p>
<p><b>And conformal prediction doesn't answer the question people ask it.</b> Marginal coverage is explicitly a population-average guarantee. Barber, Candès, Ramdas &amp; Tibshirani (2021) proved exact distribution-free <em>conditional</em> coverage is <b>impossible</b> without distributional assumptions. So "is this particular prediction trustworthy" is not a question marginal conformal answers, and no assumption-free method can. Empirically it shows up exactly as the theory predicts: under temporal shift, Morger et al. measured aggregated conformal prediction at a nominal 0.80 validity delivering <b>0.81 in cross-validation and 0.56 on the temporal holdout</b> — 0.50 on the active class, and 0.47 on liver toxicity with <b>0.00</b> active-class validity. A descriptor-space applicability check would have raised no alarm; their UMAP plots of the two sets "seem to cover a similar area."</p>
<p>One smaller thing with real blast radius: the uncertainty column's <b>units differ by estimator</b>. Some return variance, some return a half-interval. Nothing validates which you have, and nothing stops you feeding a half-interval to a calibrator expecting variance. It was raised in Discussion #1320 and never answered.</p>
<h2>What I'd actually build</h2>
<p>The interface is the fix, not the estimators. <code>fit(preds, uncs, targets, mask)</code> needs to become something that also receives the featurized training set and the model's representation, because every method with a positive track record needs one or both.</p>
<p>Concretely, and in order of how cheap it is:</p>
<ol>
<li><b>An input-space distance baseline.</b> ECFP4 nearest-neighbour Tanimoto to the training set as an uncertainty column. Remarkably, <b>none of the four graph-OOD benchmarks — GOOD-D, UB-GOLD, PGR-MOOD, SGOOD — contains a fingerprint or Tanimoto baseline at all.</b> The obvious control has never been run, and MOOD's authors concluded "the input space distance is a good surrogate for the internal model representation distance," i.e. the latent space adds nothing over it.</li>
<li><b>A secondary error model</b> over the frozen representation — the thing four papers agree on.</li>
<li><b>Mondrian (class- or distance-conditional) conformal prediction</b>, since Vovk gave the recipe for conditional validity in 2013 and the stack only implements the marginal version.</li>
</ol>
<p>Two honest caveats on my own enthusiasm. "Distance beats learned UQ" is <b>not</b> the field's consensus — Tetko, Sushko, Sheridan and Toplak all find ensemble variance beating distance on diverse data, with distance winning only in the far tail. The consensus is <em>combine them in an error model</em>, which is recommendation 2, not 1. And a distance-based signal <b>cannot</b> flag activity cliffs by construction: a cliff compound is near the training set and still mispredicted, and cliff prevalence runs 7–52% depending on target (van Tilborg et al., JCIM 2022). Any honest evaluation has to split errors into "far from training" versus "near but cliff-like," which nobody appears to have reported.</p>
<h2>Verification notes</h2>
<p>The code claims here — 11 estimators, the calibrator signatures, the absent RDKit import, the Spearman invariance to twelve decimals, the ENCE mask multiply, <code>correction=0</code> at five sites — I read and ran against Chemprop 2.3.1 myself. The literature claims are cited above and several come from single papers; the SGOOD table in particular is one table in one CIKM paper, and is cheap to re-run if you want to lean on it.</p>
