---
{
 "series": "Caching and quantizing Chemprop",
 "status": "draft",
 "date": "2026-11-08",
 "title": "The cache tolerates 4 bits. The weights don't.",
 "slug": "quantization-asymmetry",
 "order": 31,
 "read_minutes": 7,
 "thread": "gnn-perf",
 "icon": "quantization-asymmetry",
 "description": "Having built a cache for a D-MPNN's hidden states, the obvious next question is how small you can make it. Memory is what limits how many environments stay resident, and resident environments are what drive the hit rate.",
 "dek_html": "Having built a cache for a D-MPNN&#x27;s hidden states, the obvious next question is how small you can make it. Memory is what limits how many environments stay resident, and resident environments are what drive the hit rate.",
 "blurb": "Having built a cache for a D-MPNN's hidden states, the obvious next question is how small you can make it. Memory is what limits how many environments stay resident, and resident environments are what drive the hit rate."
}
---
<p>Having built a cache for a D-MPNN's hidden states, the obvious next question is how small you can make it. Memory is what limits how many environments stay resident, and resident environments are what drive the hit rate.</p>
<p>The answer turned out to be lopsided in a useful direction, and getting to it required throwing out most of what I concluded from my first pass.</p>
<h2>Start with the noise floor</h2>
<p>My first version of this study used one dataset, one split, and one seed. Every number in it was wrong by enough to matter, and the reason is that <b>molecular property prediction is noisier than the effects you're trying to measure.</b></p>
<p>Across 5 MoleculeNet regression tasks × 10 splits each (6 random + 4 Bemis-Murcko scaffold), the fp32 baseline's own split-to-split coefficient of variation:</p>
<table>
<thead>
<tr>
<th>dataset</th>
<th>fp32 random-split CV</th>
</tr>
</thead>
<tbody>
<tr>
<td>BACE pIC50</td>
<td>2.98%</td>
</tr>
<tr>
<td>ESOL logS</td>
<td>3.97%</td>
</tr>
<tr>
<td>FreeSolv ΔG</td>
<td>7.10%</td>
</tr>
<tr>
<td>Lipophilicity logD</td>
<td>7.10%</td>
</tr>
<tr>
<td>QM9 (12 targets)</td>
<td>12.14%</td>
</tr>
</tbody>
</table>
<p>Including scaffold splits it runs 8–56%. Median paired-delta standard error is 1.07–2.27% per dataset, which gives the number that makes everything else readable:</p>
<blockquote><p><b>A paired delta below ~2.3% is not distinguishable from split noise.</b></p></blockquote>
<p>Pairing deltas per split rather than comparing means buys 3–5× in resolution and is the only reason any of this is measurable at all. For scale: <b>switching from random to scaffold splits roughly doubles fp32 RMSE</b> — a larger effect than any 8-bit quantization scheme in this study.</p>
<p>Protocol throughout: frozen CheMeleon encoder, mean aggregation, ridge head (λ=100, chosen once on fp32 by mean rank across all 11 datasets) fitted on <b>fp32</b> train embeddings and evaluated on <b>quantized</b> test embeddings. That's the deployment case — you don't get to retrain the head for your quantization scheme.</p>
<h2>The asymmetry</h2>
<table>
<thead>
<tr>
<th>bit width</th>
<th>cache damage</th>
<th>weight damage</th>
<th>ratio</th>
</tr>
</thead>
<tbody>
<tr>
<td>8-bit int</td>
<td>+0.00%</td>
<td>+0.61%</td>
<td><b>235×</b></td>
</tr>
<tr>
<td>6-bit int</td>
<td>+0.08%</td>
<td>+2.25%</td>
<td><b>37×</b></td>
</tr>
<tr>
<td>4-bit int</td>
<td><b>+0.25%</b></td>
<td><b>+46.97%</b></td>
<td><b>187×</b></td>
</tr>
<tr>
<td>2-bit int</td>
<td>+13.3%</td>
<td>+3037%</td>
<td><b>224×</b></td>
</tr>
</tbody>
</table>
<p>At matched bit width the cache is one to two orders of magnitude cheaper to compress than the weights. Two reasons, both structural:</p>
<p><b>Cache error is injected once and then averaged twice.</b> A quantized hidden state enters the neighbour summation, then the mean-aggregation over ~13 atoms. Independent rounding noise averages down. Weight error is <em>systematic</em> — the same perturbed matrix is applied to every edge, at every layer, so errors correlate rather than cancel.</p>
<p><b>And the cache is the big tensor anyway.</b> The activations are ~6.6× the bytes of <code>W_h</code>. <code>W_h</code> has a reuse factor of 13,600 in a typical batch, so its DRAM traffic is essentially nil and it fits in L2 from an A100 onward. Compressing weights saves memory you weren't short of; compressing the cache buys resident environments, which buys hit rate.</p>
<p>So: <b>int4 group-32 for the cache</b>, +0.25% mean with a +0.39% worst case, for a 7.5× reduction — 0.008–0.183 GiB instead of 0.06–1.38 GiB across the 11 datasets.</p>
<h2>The weights, in full</h2>
<table>
<thead>
<tr>
<th>config</th>
<th>bits</th>
<th>mean</th>
<th>median</th>
<th>worst</th>
<th>resolved-worse</th>
</tr>
</thead>
<tbody>
<tr>
<td>bf16 / fp16</td>
<td>16</td>
<td>+0.00</td>
<td>+0.00</td>
<td>+0.02</td>
<td>0–1/5</td>
</tr>
<tr>
<td><b>int8 per-channel</b></td>
<td>8</td>
<td><b>+0.47</b></td>
<td>+0.14</td>
<td>+2.20</td>
<td>1/5</td>
</tr>
<tr>
<td><b>MXFP8-e4m3</b></td>
<td>8.25</td>
<td><b>+0.50</b></td>
<td>+0.47</td>
<td>+1.13</td>
<td>1/5</td>
</tr>
<tr>
<td>int8 group-32</td>
<td>8.25</td>
<td>+0.61</td>
<td>+0.25</td>
<td>+2.29</td>
<td>1/5</td>
</tr>
<tr>
<td>MXFP8-e5m2</td>
<td>8.25</td>
<td>+8.65</td>
<td>+4.91</td>
<td>+21.95</td>
<td>4/5</td>
</tr>
<tr>
<td><b>MXFP6-e2m3</b></td>
<td>6.25</td>
<td><b>+1.95</b></td>
<td>+1.24</td>
<td>+5.86</td>
<td>3/5</td>
</tr>
<tr>
<td>int6 group-32</td>
<td>6.25</td>
<td>+2.25</td>
<td>+1.25</td>
<td>+7.26</td>
<td>2/5</td>
</tr>
<tr>
<td>MXFP6-e3m2</td>
<td>6.25</td>
<td>+8.80</td>
<td>+4.83</td>
<td>+22.31</td>
<td>4/5</td>
</tr>
<tr>
<td>int6 per-channel</td>
<td>6</td>
<td>+5.18</td>
<td>+4.43</td>
<td>+10.41</td>
<td>5/5</td>
</tr>
<tr>
<td>NVFP4</td>
<td>4.5</td>
<td>+27.41</td>
<td>+16.41</td>
<td>+51.13</td>
<td>5/5</td>
</tr>
<tr>
<td>MXFP4-e2m1</td>
<td>4.25</td>
<td>+38.53</td>
<td>+23.37</td>
<td>+104.26</td>
<td>5/5</td>
</tr>
<tr>
<td>int4 group-32</td>
<td>4.25</td>
<td>+46.97</td>
<td>+35.10</td>
<td>+121.66</td>
<td>5/5</td>
</tr>
<tr>
<td>int4 per-channel</td>
<td>4</td>
<td>+114.86</td>
<td>+87.22</td>
<td>+228.17</td>
<td>5/5</td>
</tr>
<tr>
<td>int3 group-32</td>
<td>3.25</td>
<td>+246</td>
<td>+168</td>
<td>—</td>
<td>5/5</td>
</tr>
<tr>
<td>ternary group-32</td>
<td>1.6</td>
<td>+263</td>
<td>+281</td>
<td>—</td>
<td>5/5</td>
</tr>
<tr>
<td>int1 group-32</td>
<td>1.25</td>
<td>+1865</td>
<td>+1135</td>
<td>—</td>
<td>5/5</td>
</tr>
<tr>
<td>int2 group-32</td>
<td>2.25</td>
<td>+3038</td>
<td>+2631</td>
<td>—</td>
<td>5/5</td>
</tr>
</tbody>
</table>
<p><b>8 bits is free. 4 bits breaks. ≤2 bits is dead</b> — and dead rather than degraded: int1, int2 and ternary give <b>R² ≤ 0 on every dataset</b> (Lipophilicity int2 reaches R² = −1233), meaning worse than predicting the training mean. There is no normalization layer anywhere in the message-passing loop to absorb per-layer bias, which is plausibly why a D-MPNN tolerates this so much worse than a transformer, where LayerNorm rescales after every block.</p>
<h2>Mantissa bits dominate exponent range</h2>
<p>The cleanest mechanism in the study falls out of two format pairs at matched bit width:</p>
<table>
<thead>
<tr>
<th></th>
<th>3 mantissa bits</th>
<th>2 mantissa bits</th>
<th>ratio</th>
</tr>
</thead>
<tbody>
<tr>
<td>8-bit</td>
<td>e4m3: <b>+0.50%</b></td>
<td>e5m2: +8.65%</td>
<td>17×</td>
</tr>
<tr>
<td>6-bit</td>
<td>e2m3: <b>+1.95%</b></td>
<td>e3m2: +8.80%</td>
<td>4.5×</td>
</tr>
</tbody>
</table>
<p>Spending a bit on exponent range instead of mantissa precision costs 4.5–17×. CheMeleon's weights are heavy-tailed (kurtosis 6–12.7) but <em>narrow in dynamic range</em> — so the exponent bits are wasted on range that isn't used, while the mantissa bits are doing all the work.</p>
<p>That single observation replaces a more complicated recommendation. My earlier recipe was mixed precision: protect <code>W_i</code> at 8 bits, run everything else at MXFP6-e3m2. Adding a fifth dataset broke it (+3.80% mean, +12.06% worst on BACE). <b>Plain uniform MXFP6-e2m3 is both better and simpler.</b></p>
<h2>Four things I had to retract</h2>
<ul>
<li><b>"4-bit is survivable at +20.7%"</b> → +38.5% across five datasets. The single-dataset number was optimistic by nearly 2×.</li>
<li><b>"MX float beats int for weights"</b> → refuted; int wins <b>5/5</b> at 6 bits. It holds strongly for <em>activations</em>, where int4 at +0.25% beats MXFP4 at +37.27% — a 150× gap. Match the format to the distribution, and weights and activations have different distributions.</li>
<li><b>"NVFP4 underperforms MXFP4"</b> → refuted; NVFP4 is better on 4/5 for weights and <b>5/5</b> for the cache (+0.74% vs +37.27%). My original was an ESOL artifact.</li>
<li><b>"<code>W_i</code> is sensitive because <code>H_0</code> is re-injected every layer, so its error amplifies 6×"</b> → the sensitivity is real (<code>W_i</code> is worst on 4/5; +16.19% vs <code>W_h</code>'s +4.26% under MXFP4) but my mechanism was wrong. Measured Jacobian amplification per unit weight error across depths 1–5 is <b>flat</b>: 0.69, 0.58, 0.62, 0.61, 0.66. No growth with depth. <code>W_i</code>'s edge is a constant ~1.6–1.8×, and the real driver is weight tying — one <code>W_h</code> reused across all iterations, so its error compounds in a way a per-layer bound captures and my residual story did not. Protecting <code>W_i</code> buys 2.6×, not the 10× I claimed.</li>
</ul>
<p>One more, which I'd call useful rather than embarrassing: I said cosine similarity was a useless diagnostic because int1 weights kept cos = 0.844 while RMSE rose 11×. It is in fact an excellent <em>ranker</em> — Spearman(cos, damage) = <b>−0.941</b> across 76 configurations. What it cannot do is give absolute scale, because the entire usable range compresses into cos ∈ [0.996, 1.000], where 0.9964 means +40.6% and 0.9996 means +3.9%. <b>Rank with it; never threshold on it.</b></p>
<h2>Independent corroboration</h2>
<p>Two results from groups with no connection to this work, which is the strongest evidence here since everything else is my own measurement:</p>
<ul>
<li><b>J. Cheminformatics 2025</b> measures W4A4 on a GCN with ESOL at <b>+25.4% RMSE</b>. I measured +28% on CheMeleon — different architecture, different group, same conclusion.</li>
<li><b>Degree-Quant</b>'s ZINC table shows INT8 is free or <em>better</em> on molecular graphs (GIN 0.414 → 0.357), matching the 8-bit verdict.</li>
</ul>
<h2>The hardware catch</h2>
<p>The accuracy table above says MXFP6-e2m3. The hardware says you may not be able to use it.</p>
<p>All MX formats are <b>block-32 with a UE8M0 shared scale</b>, so <code>d_h=300</code> violates <code>K % 32</code> and is categorically excluded from every hardware MX path. Padding 300 → 384 wastes 28% to buy 2×, which is a wash. MX acceleration is Blackwell and CDNA4 only; Hopper has FP8 per-tensor only and accumulates in FP22. And on Apple Silicon, fp8 measures <b>1.007–1.15× versus fp16</b> — no compute advantage at all; only INT8 gets ~2×, on M5 and later.</p>
<p>So the portable recommendation is <b>bf16/fp16 activations with fp32 accumulators</b> — free on accuracy, 2× ceiling, works everywhere, no alignment constraints. Treat the MX results as what they are: an accuracy characterisation that becomes actionable when you're on silicon that implements the format and a <code>d_h</code> divisible by 32.</p>
<p>Related, from the kernel work in Part 4: low precision does nothing for the scatter on MPS, which takes a compare-and-swap path regardless of dtype. <b>Low precision only starts paying once the scatter is gone.</b></p>
<h2>Recipe</h2>
<p><b>Weights MXFP6-e2m3 (or bf16 for portability); environment cache int4 group-32.</b> +1.95% and +0.25%. If 8 bits is acceptable, int8 per-channel or MXFP8-e4m3 are free. Avoid e5m2 and e3m2. <b>Do not use 4-bit weights</b> — the cheapest 4-bit configuration tested still costs +13.3%.</p>
<h2>Not validated</h2>
<p>Stated plainly because the gaps are substantial:</p>
<ul>
<li><b>Every classification verdict is inconclusive.</b> The sweep completed on regression only; BACE, BBBP, ClinTox, SIDER, Tox21 and HIV are encoded but unswept.</li>
<li>No trained MLP head — ridge only. Encoder-side deltas are head-independent by construction, but the absolute numbers are not.</li>
<li>Nothing above 2,200 molecules.</li>
<li>A bug in my own quantizer, found and corrected mid-study: <code>fq()</code> used the generic <code>(2 − 2^−m)·2^emax</code> maximum, giving e4m3 max = 480. The OCP spec reserves the all-ones mantissa at emax for NaN, so the true max is <b>448</b>. It affected ~0.5% of weights and made MXFP8-e4m3 slightly optimistic (+0.50% versus +0.71% spec-correct). Both are reported.</li>
</ul>
<h2>Reproducing</h2>
<pre><code>python scripts/run_sweep.py results_main.jsonl   # the full sweep
python scripts/hypotheses.py                     # verdict tables + noise floor</code></pre>
