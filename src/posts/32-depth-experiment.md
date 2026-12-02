---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "The depth experiment that didn't work",
 "slug": "depth-experiment",
 "order": 32,
 "read_minutes": 10,
 "thread": "gnn-perf",
 "icon": "depth-experiment",
 "description": "Earlier in this series I built an exact cache for a D-MPNN's hidden states. The depth-t hidden state of a directed bond is a pure function of its non-backtracking walk tree of depth t, so a Weisfeiler-Lehman hash over that tree is a sound cache key — two edges with the same key provably have the same hidden state, verified to float32 roundoff.",
 "dek_html": "Earlier in this series I built an exact cache for a D-MPNN&#x27;s hidden states. The depth-t hidden state of a directed bond is a pure function of its non-backtracking walk tree of depth t, so a Weisfeiler-Lehman hash over that tree is a sound cache key — two edges with the same key provably have the same hidden state, verified to float32 roundoff.",
 "blurb": "Earlier in this series I built an exact cache for a D-MPNN's hidden states. The depth-t hidden state of a directed bond is a pure function of its non-backtracking walk tree of depth t, so a Weisfeiler-Lehman hash over that tree is a sound cache key — two edges with the same key provably have the same hidden state, verified to float32 roundoff."
}
---
<p>Earlier in this series I built an exact cache for a D-MPNN's hidden states. The depth-<em>t</em> hidden state of a directed bond is a pure function of its non-backtracking walk tree of depth <em>t</em>, so a Weisfeiler-Lehman hash over that tree is a sound cache key — two edges with the same key provably have the same hidden state, verified to float32 roundoff.</p>
<p>The catch is that reuse falls off hard with the radius of that tree. Pooled across 11 MoleculeNet datasets, the maximum achievable hit rate by radius:</p>
<table>
<thead>
<tr>
<th>radius</th>
<th>0</th>
<th>1</th>
<th>2</th>
<th>3</th>
<th>4</th>
<th>5</th>
</tr>
</thead>
<tbody>
<tr>
<td>hit rate</td>
<td>99.9%</td>
<td>97.2%</td>
<td>87.9%</td>
<td>77.1%</td>
<td>67.9%</td>
<td><b>60.6%</b></td>
</tr>
</tbody>
</table>
<p><a href="https://doi.org/10.1021/acs.jcim.6c01546">CheMeleon</a>, the pretrained Chemprop foundation encoder, runs at <code>depth=6</code>, which means radius 5, which means the 60.6% column. If it ran at <code>depth=3</code> it would sit at 87.9%.</p>
<p>So I had what looked like a very good idea. If depth 3 matched depth 6 on accuracy, you would get two compounding wins from one change: roughly <b>half the FLOPs</b>, and a cache moving from the 60% regime into the 88% regime. Nothing else on my list did two things at once.</p>
<p>The literature was encouraging, too. <a href="https://arxiv.org/abs/2404.11568">Sypetkowski et al. (NeurIPS 2024)</a> ran the largest molecular GNN scaling study to date and found depth is the <em>weakest</em> of the three scaling axes — Spearman correlation with downstream performance of <b>−0.11 to 0.55 for depth</b> against <b>0.69–0.82 for width</b> — with the explanation that molecular properties "can be well predicted only from small local substructures." Chemprop's own hyperparameter search has never looked above <code>depth=6</code>, and its default is 3.</p>
<p>Then I measured it.</p>
<h2>The measurement</h2>
<p>I truncated the pretrained depth-6 checkpoint at each depth, re-ran the standard protocol (frozen encoder, ridge head fitted on fp32 train embeddings, 10 splits per dataset: 6 random plus 4 Bemis-Murcko scaffold), and paired the deltas per split against depth 6.</p>
<p>Pairing matters here. The fp32 baseline's own split-to-split coefficient of variation is 4–12% on random splits, so the first thing to establish is the noise floor: <b>a paired delta below about 2.3% is not distinguishable from split noise.</b> Without that number none of the rest is readable.</p>
<table>
<thead>
<tr>
<th>dataset</th>
<th>noise CV</th>
<th>depth 3</th>
<th>depth 4</th>
<th>depth 5</th>
</tr>
</thead>
<tbody>
<tr>
<td>ESOL</td>
<td>3.97%</td>
<td><b>+24.4%</b></td>
<td>+14.9%</td>
<td>+2.5% <em>(unresolved)</em></td>
</tr>
<tr>
<td>FreeSolv</td>
<td>7.10%</td>
<td><b>+23.7%</b></td>
<td>+20.3%</td>
<td>+4.6% <em>(unresolved)</em></td>
</tr>
<tr>
<td>Lipophilicity</td>
<td>7.10%</td>
<td><b>+15.0%</b></td>
<td>+8.0%</td>
<td>+4.3%</td>
</tr>
<tr>
<td>QM9 (12 targets)</td>
<td>12.14%</td>
<td><b>+30.0%</b></td>
<td>+16.3%</td>
<td>+7.1%</td>
</tr>
</tbody>
</table>
<p>Depth 3 costs 2.1 to 6.1 noise widths, on 4 of 4 datasets. That is not a marginal call. Accuracy keeps accruing all the way to depth 6, with the largest single increment between depth 4 and 5.</p>
<p>Depth 5 is the only near-free truncation — and it is nearly worthless for the cache, because it moves the pooled hit rate from 60.6% to 67.9%. The regime change I wanted lives at depth 3 specifically, and depth 3 is exactly where the accuracy goes.</p>
<h2>The obvious objection, and why it needed an instrument</h2>
<p>There is a real confound in that table. <code>W_o</code>, the readout matrix, was trained to consume depth-5 edge states. Feeding it depth-2 states is a <em>readout mismatch</em> stacked on top of whatever genuine information loss there is. My protocol refits only the ridge head downstream of <code>W_o</code>, so some unknown fraction of that +15–30% could be the readout being pointed at the wrong thing.</p>
<p>If refitting <code>W_o</code> closed most of the gap, the information would largely be present at depth 3 and a retrain would be clearly worth running. If it closed little, the information genuinely accrues and depth reduction is dead.</p>
<p>Testing that turned out to be harder than the original experiment, and the failures are the most useful thing I learned.</p>
<p><b>Attempt 1: fit a fresh linear readout from the truncated pre-readout states to the labels.</b> Catastrophic overfitting. The giveaway was that it came out <em>worse than the frozen readout at depth 6</em> — FreeSolv RMSE 9.35 against 1.56. At depth 6 the information is by construction identical, so a gap there cannot be information loss; it can only be variance. The experiment was measuring its own estimator.</p>
<p>The arithmetic says why. The readout maps 2120 → 2048 dimensions. ESOL has 902 training molecules and FreeSolv has 511. Fitting roughly 4.3 million parameters from 511 scalar labels is not an experiment.</p>
<p><b>Attempt 2: distil instead of fit — regress the truncated states onto the depth-6 embedding.</b> Better idea, because the target is label-free and 2048-dimensional rather than scalar, so there is vastly more signal per molecule. Same identifiability problem though: fitted on one dataset's training rows, test reconstruction error was 0.057 on ESOL and 0.313 on FreeSolv. At depth 6 the map <code>Z₆ = W_o A₆ + b_o</code> is <em>exactly linear</em>, so recovery must be perfect, and it wasn't. Still underdetermined.</p>
<p><b>Attempt 3, which works:</b> the distillation target is label-free, so the fit doesn't need the evaluation dataset at all. Fit the readout on 8,000 molecules pooled from the <em>other</em> eight datasets, with evaluation-set molecules removed — 3.8× overdetermined, no label leakage, no transduction.</p>
<p>The same depth-6 identity now serves as a sanity check instead of a failure: in-pool reconstruction error 0.0014, test reconstruction 0.004–0.007, and distilled task RMSE matching the true depth-6 model (ESOL 0.7517 vs 0.7508; FreeSolv 1.4735 vs 1.4825). The instrument works.</p>
<h2>The answer</h2>
<table>
<thead>
<tr>
<th>dataset</th>
<th>depth</th>
<th>reconstruction err</th>
<th>frozen <code>W_o</code></th>
<th>distilled <code>W_o</code></th>
<th>gap closed</th>
</tr>
</thead>
<tbody>
<tr>
<td>ESOL</td>
<td>6</td>
<td>0.004</td>
<td>+0.00%</td>
<td>+0.10%</td>
<td><em>(reference)</em></td>
</tr>
<tr>
<td>ESOL</td>
<td>5</td>
<td>0.068</td>
<td>+2.49 ±1.30%</td>
<td>+4.32 ±0.54%</td>
<td>−73%</td>
</tr>
<tr>
<td>ESOL</td>
<td><b>3</b></td>
<td><b>0.151</b></td>
<td>+24.39 ±2.85%</td>
<td><b>+30.41 ±3.20%</b></td>
<td><b>−25%</b></td>
</tr>
<tr>
<td>FreeSolv</td>
<td>6</td>
<td>0.007</td>
<td>+0.00%</td>
<td>−0.52%</td>
<td><em>(reference)</em></td>
</tr>
<tr>
<td>FreeSolv</td>
<td>5</td>
<td>0.084</td>
<td>+4.61 ±2.75%</td>
<td>+1.49 ±2.28%</td>
<td>+68%</td>
</tr>
<tr>
<td>FreeSolv</td>
<td><b>3</b></td>
<td><b>0.242</b></td>
<td>+23.72 ±5.82%</td>
<td><b>+41.79 ±6.81%</b></td>
<td><b>−76%</b></td>
</tr>
</tbody>
</table>
<p><b>The refit closes nothing.</b> At depth 5 the depth-6 representation genuinely is largely recoverable by a linear map (reconstruction 0.068–0.084), and on FreeSolv the distilled readout lands within noise of true depth-6 accuracy. At depth 3 it is not recoverable (0.151–0.242), and distilling <em>worsens</em> task RMSE rather than closing the gap — which is interpretable rather than anomalous: forcing an imperfect imitation of an unreachable target is worse than letting the ridge head adapt to whatever the depth-3 embedding actually is.</p>
<p>So the +15–30% is genuine information loss, not readout mismatch. The cheap explanation is gone.</p>
<p>Probing the truncated embeddings says <em>what</em> is lost, and it isn't what I'd have guessed. I expected local properties to saturate early and global ones to keep improving. They improve equally: the fraction of the depth-6 probe score already reached at depth 3 is <b>0.762 for local targets and 0.791 for global ones</b>, with gains of +0.163 and +0.154 from depth 3 to 6. The only thing that saturates is functional-group detection, and it saturates at <b>depth 1</b> — 99.6% of its final score, with +0.002 left to gain.</p>
<p>What depth 4–6 actually buys is ring-system topology and size: bridgehead-atom count <b>+0.318</b> (0.335 → 0.653), max ring size +0.287, spiro-atom count +0.245, heavy-atom count and molecular weight +0.23 each, graph diameter +0.214. So truncating to depth 3 loses <b>ring topology and molecular size, not chemistry</b> — the functional groups are all present after one layer. And size is on that list for a reason that turns out to be the readout's fault rather than the depth's; see Part 11.</p>
<p>One asymmetry is worth stating carefully, because it is the kind of thing that is easy to overclaim in either direction. These are truncations of a checkpoint <em>trained</em> at depth 6, with the depth-6 embedding as the distillation target. A <em>small</em> gap would have been strong evidence that shallow models are viable. A <em>large</em> gap is only weak evidence against a <b>retrained</b> depth-3 encoder — it shows depth-6 features are not reconstructible from three rounds, not that no good depth-3 representation exists. What it does do is remove the cheap explanation. A full retrain is now the only route, and it is a much more expensive experiment than this one.</p>
<h2>And then the other direction disagreed</h2>
<p>Everything above truncates a checkpoint trained at depth 6. The complementary experiment is to <em>train</em> at each depth from scratch and see what you get. On ESOL, <code>d_h=300</code>, scaffold-grouped 5-fold, two seeds:</p>
<table>
<thead>
<tr>
<th>trained depth</th>
<th>RMSE</th>
</tr>
</thead>
<tbody>
<tr>
<td>3</td>
<td><b>1.0326</b></td>
</tr>
<tr>
<td>6</td>
<td>1.1031</td>
</tr>
</tbody>
</table>
<p><b>Trained from scratch, depth 3 beats depth 6</b> — the opposite sign from the truncation result.</p>
<p>Before reading too much into that: these are small from-scratch models on one 500-molecule dataset, not CheMeleon, and they are not comparable to the frozen-encoder numbers above in absolute terms. But the sign is the point, and there is a second clue pointing the same way. A probe around the trained configuration finds error rising on <em>both</em> sides of it — depth 7 is +9.7% and depth 8 is +15.0% relative to the trained depth. Error that grows in both directions is the signature of <b>distance from the trained configuration</b>, not of information content. Which is precisely what truncation measures and cannot separate.</p>
<p>So the two tests bracket the question rather than settling it. Truncation says depth-6 <em>features</em> need six rounds to construct. From-scratch training says a depth-3 <em>model</em> can be at least as good as a depth-6 one. Both can be true: a shallow network can learn a different, equally predictive representation rather than a degraded copy of the deep one — which is exactly the scenario the distillation experiment was unable to rule out, because its target was the depth-6 embedding.</p>
<p>The decisive experiment is to <b>re-pretrain CheMeleon at depth 3 or 4</b> and compare on downstream tasks. That is a far more expensive run than anything in this series, and it is unrun. So the honest status is: <em>depth reduction is not dead, it is unresolved, and the cheap ways of resolving it are exhausted.</em> I had written "dead" here before the from-scratch numbers came in, which was overclaiming from one direction of evidence.</p>
<h2>The part I got wrong twice</h2>
<p>Having measured this, I then claimed something worse than the null result: that cache headroom and tolerance for shallowness were <em>in tension</em> — that the datasets with the most to gain from caching were the ones that could least afford a shallower model. I had one comparison in front of me, Lipophilicity against QM9, and I read the direction off it.</p>
<p>That was backwards. Across all the pairings:</p>
<table>
<thead>
<tr>
<th>dataset</th>
<th>atoms/mol</th>
<th>warm hit rate (r=2)</th>
<th>truncation cost (depth 3)</th>
</tr>
</thead>
<tbody>
<tr>
<td>QM9</td>
<td>5.5</td>
<td><b>0.820</b> (lowest)</td>
<td><b>+30.0%</b> (worst)</td>
</tr>
<tr>
<td>FreeSolv</td>
<td>8.8</td>
<td>0.859</td>
<td>+23.7%</td>
</tr>
<tr>
<td>ESOL</td>
<td>13.3</td>
<td>0.887</td>
<td>+24.4%</td>
</tr>
<tr>
<td>Lipophilicity</td>
<td>27.1</td>
<td><b>0.946</b> (highest)</td>
<td><b>+15.0%</b> (best)</td>
</tr>
</tbody>
</table>
<p>Spearman <b>−0.800</b>, Pearson −0.97. The correlation is <em>negative</em>: the datasets with the most cache headroom lose the <b>least</b> accuracy when truncated. The two effects align rather than conflict.</p>
<p>The mechanism is almost certainly molecule size, which is a perfect rank confounder here — <code>atoms_per_mol</code> against hit rate ranks at <b>+1.000</b>. Large drug-like molecules have many repeated local environments (so more reuse) and more additive, local properties (so a smaller receptive field suffices). Small rigid molecules like QM9 at 5.5 heavy atoms have global electronic properties needing the full receptive field, and few repeated environments to cache.</p>
<p>And this is n=4. A Spearman correlation on four points has p ≥ 0.33 for any |ρ| &lt; 1. It is a consistent sign with a mechanism-plausible confounder, not a measured relationship, and I am reporting it as one.</p>
<p>So: my original framing was right, my correction to it was wrong, and the corrected version still doesn't rescue depth 3 — because the alignment is real but the accuracy cost is also real.</p>
<h2>What survives</h2>
<p>The depth lever is open but unresolved, and resolving it costs a pretraining run. What stands regardless is that the caching result holds on its own at depth 6, with no architectural multiplier: a median <b>2.89× under scaffold shift</b>, 9–11× on congeneric series like BACE, and 1.65× on diverse sets like QM9.</p>
<p>It is also worth noting what the literature does <em>not</em> offer here. Across the rewiring and expander-graph work (EGP, DRew, GTR, FoSR, SDRF) there is not a single explicit depth-reduction claim with numbers attached. DRew goes to <b>23 layers</b> and its selling point is making depth <em>usable</em>. Exphormer's theory explicitly requires O(log n) layers. Graph transformers use the same or more layers than Chemprop on molecules — GPS uses 10 on ZINC and molhiv, Graphormer 12 — against Chemprop's default 3.</p>
<p>The methods that do cut layer count — CIN's ring 2-cells at 2 layers, HIMP's junction trees at 2–3 — do it by making each layer reach <em>further</em>. That helps optimization and FLOPs. It does nothing for the cache, because cache hit rate is governed by receptive-field <b>radius</b>, not by layer count. Those are different quantities, and conflating them was the original error behind this entire line of investigation.</p>
<h2>Reproducing</h2>
<pre><code>python scripts/depth_accuracy.py      # the truncation table
python scripts/wo_distill_pooled.py   # the identifiable readout refit
python scripts/tension.py             # the headroom/cost correlation
python scripts/depth_sweep.py         # from-scratch training at each depth</code></pre>
<p>Every results JSON carries its caveat in a top-level <code>caveat</code> field, so the depth-6-training caveat travels with the numbers rather than living only in this post.</p>
