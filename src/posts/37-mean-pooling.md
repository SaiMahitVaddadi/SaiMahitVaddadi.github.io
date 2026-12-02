---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "Mean pooling is why your GNN can't count atoms",
 "slug": "mean-pooling",
 "order": 37,
 "read_minutes": 15,
 "thread": "gnn-perf",
 "icon": "mean-pooling",
 "description": "A frozen CheMeleon embedding is 2048 numbers per molecule. I wanted to know what's in them, so I fit linear probes from the embedding to 37 RDKit properties. Most of it went as expected — functional groups are trivially decodable, AUROC 0.989 to 1.000 — and then molecular weight came back at R² = 0.679.",
 "dek_html": "A frozen CheMeleon embedding is 2048 numbers per molecule. I wanted to know what&#x27;s in them, so I fit linear probes from the embedding to 37 RDKit properties. Most of it went as expected — functional groups are trivially decodable, AUROC 0.989 to 1.000 — and then molecular weight came back at R² = 0.679.",
 "blurb": "A frozen CheMeleon embedding is 2048 numbers per molecule. I wanted to know what's in them, so I fit linear probes from the embedding to 37 RDKit properties. Most of it went as expected — functional groups are trivially decodable, AUROC 0.989 to 1.000 — and then molecular weight came back at R² = 0.679."
}
---
<p>A frozen CheMeleon embedding is 2048 numbers per molecule. I wanted to know what's in them, so I fit linear probes from the embedding to 37 RDKit properties. Most of it went as expected — functional groups are trivially decodable, AUROC 0.989 to 1.000 — and then molecular weight came back at <b>R² = 0.679</b>.</p>
<p>That's badly wrong. Molecular weight is a sum over atoms. ECFP4 counts get it at R² = 0.996. Every published probing result I know of puts molecular weight at essentially 1.00. A pretrained molecular encoder that can't linearly predict molecular weight is either broken or being measured wrong.</p>
<p>It was being measured wrong, and the fix is one multiplication.</p>
<h2>The embedding is a mean</h2>
<p>Chemprop's default readout is <code>MeanAggregation</code>: the molecule vector is the <b>average</b> of its per-atom vectors. So the cached embedding <code>Z</code> relates to the sum-aggregated embedding by exactly one factor:</p>
<pre><code>Z_sum = Z × n_heavy_atoms</code></pre>
<p>Multiply the embedding by the molecule's heavy-atom count — recovering what sum pooling would have produced — and re-fit the identical probe:</p>
<table>
<thead>
<tr>
<th>target</th>
<th>mean-pooled R²</th>
<th>sum-pooled R²</th>
</tr>
</thead>
<tbody>
<tr>
<td>molecular weight</td>
<td>0.679</td>
<td><b>0.999</b></td>
</tr>
<tr>
<td>heavy-atom count</td>
<td>0.694</td>
<td><b>1.000</b></td>
</tr>
<tr>
<td>TPSA</td>
<td>0.680</td>
<td><b>0.999</b></td>
</tr>
<tr>
<td>heteroatom count</td>
<td>0.657</td>
<td><b>1.000</b></td>
</tr>
<tr>
<td>graph diameter</td>
<td>0.778</td>
<td>0.951</td>
</tr>
</tbody>
</table>
<p>And in the other direction, for an <em>intensive</em> property — one that doesn't scale with size:</p>
<table>
<thead>
<tr>
<th>target</th>
<th>mean-pooled R²</th>
<th>sum-pooled R²</th>
</tr>
</thead>
<tbody>
<tr>
<td>fraction sp³ carbon</td>
<td><b>0.972</b></td>
<td>0.862</td>
</tr>
</tbody>
</table>
<p>The information was never missing. <b>Mean pooling divides it out.</b> An average over atoms is size-invariant by construction, so every extensive quantity — anything that grows with the number of atoms — has its scale destroyed at the readout, after the message passing has already computed it.</p>
<p>This is not a subtle effect. It is the difference between R² = 0.68 and R² = 1.00 on the single most basic molecular property there is.</p>
<h2>Why this matters beyond probing</h2>
<p>Chemprop ships four aggregations — <code>mean</code>, <code>sum</code>, <code>norm</code>, <code>attentive</code> — and <code>mean</code> is the default. The choice is in the hyperparameter search space, so a tuned run can find <code>sum</code>. But most people don't tune aggregation, and the default is actively wrong for an identifiable class of targets:</p>
<ul>
<li><b>Extensive targets</b> should prefer <code>sum</code> or <code>norm</code>: anything that scales with molecular size. Enthalpies and free energies of formation, molar volume, polarizability, total surface area.</li>
<li><b>Intensive targets</b> should prefer <code>mean</code>: logP, logD, pKa, melting point, fraction sp³.</li>
</ul>
<p>Solubility and most ADMET endpoints sit awkwardly in between, which is presumably why <code>mean</code> became the default — it's the safer choice when you don't know. But "safer" here means systematically discarding size, and the probe says the encoder <em>computed</em> size and the readout <em>threw it away</em>.</p>
<p><code>NormAggregation</code> is the obvious compromise and is already implemented. Worth being exact about what it does, because the word "norm" means three incompatible things across codebases:</p>
<pre><code>class NormAggregation(SumAggregation):
    def forward(self, H, batch):
        return super().forward(H, batch) / self.norm     # norm = 100.0 by default</code></pre>
<p>It divides the <b>sum</b> by a <em>constant</em>. So it preserves extensive scaling exactly — it is sum aggregation with the units changed, and the constant is tunable (<code>--aggregation-norm</code>, searched over 1–200 in hpopt). Compare:</p>
<table>
<thead>
<tr>
<th>aggregation</th>
<th>formula</th>
<th>extensive info</th>
</tr>
</thead>
<tbody>
<tr>
<td><code>sum</code></td>
<td>Σ h_v</td>
<td>preserved</td>
</tr>
<tr>
<td><b>chemprop <code>norm</code></b></td>
<td><b>Σ h_v / c</b></td>
<td><b>preserved (rescaled)</b></td>
</tr>
<tr>
<td><code>mean</code></td>
<td>Σ h_v / n</td>
<td><b>destroyed</b></td>
</tr>
<tr>
<td>L2 row-normalisation</td>
<td>h / ‖h‖₂</td>
<td>destroyed, and magnitude too</td>
</tr>
</tbody>
</table>
<p>That last row matters because several graph libraries call it "norm aggregation." It is the most aggressively intensive option of the four, not a compromise. "We used norm aggregation" does not identify an experiment.</p>
<h2>The principled fix already exists, and it isn't a binary choice</h2>
<p>I posed this as extensive-vs-intensive, pick one. That framing is too coarse, and the better answer is in the <b>PNA</b> family (Corso et al., NeurIPS 2020): don't choose an aggregator, use several, and attach a <b>degree scaler</b></p>
<pre><code>S(d, α) = (log(d+1) / δ)^α</code></pre>
<p>with α ∈ {−1, 0, +1} giving attenuation, identity and amplification. <b>α = 0 is mean, α = +1 is extensive, α = −1 attenuates</b> — so the mean/sum decision becomes a selectable (or learnable) exponent rather than a fork in the road. If you're building this, that's the thing to build.</p>
<p>PNA's other half is multiple aggregators in parallel — mean, max, min, std, var, and higher <b>moments (3rd, 4th, 5th)</b>. I called this underexplored and then measured it, and the answer is mostly no.</p>
<p>Probing RDKit targets from the moments 1..k of the per-atom states (random encoder, 250 molecules, R²):</p>
<table>
<thead>
<tr>
<th>target</th>
<th>k=1</th>
<th>k=2</th>
<th>k=3</th>
<th>k=4</th>
<th>k=5</th>
<th>sum</th>
</tr>
</thead>
<tbody>
<tr>
<td>molecular weight</td>
<td>−0.230</td>
<td>0.292</td>
<td>0.298</td>
<td>−0.408</td>
<td>−1.939</td>
<td><b>0.989</b></td>
</tr>
<tr>
<td>heavy atoms</td>
<td>−0.208</td>
<td>0.238</td>
<td>0.218</td>
<td>−0.539</td>
<td>−2.166</td>
<td><b>0.999</b></td>
</tr>
<tr>
<td>heteroatoms</td>
<td>−0.256</td>
<td>−0.038</td>
<td>0.212</td>
<td>−0.307</td>
<td>−1.823</td>
<td><b>0.982</b></td>
</tr>
<tr>
<td>TPSA</td>
<td>−0.142</td>
<td>−0.472</td>
<td>0.170</td>
<td>−0.309</td>
<td>−1.499</td>
<td><b>0.935</b></td>
</tr>
<tr>
<td>rotatable bonds</td>
<td>−0.275</td>
<td>−0.026</td>
<td>−0.466</td>
<td>−2.050</td>
<td>−5.324</td>
<td><b>0.956</b></td>
</tr>
<tr>
<td><b>ring count</b></td>
<td>0.388</td>
<td><b>0.809</b></td>
<td>0.826</td>
<td>0.756</td>
<td>0.614</td>
<td>0.959</td>
</tr>
<tr>
<td><b>frac sp³</b></td>
<td><b>0.966</b></td>
<td>0.967</td>
<td>0.954</td>
<td>0.931</td>
<td>0.883</td>
<td>0.608</td>
</tr>
<tr>
<td>logP</td>
<td><b>0.585</b></td>
<td>0.227</td>
<td>0.245</td>
<td>0.014</td>
<td>−0.430</td>
<td>0.745</td>
</tr>
</tbody>
</table>
<p>Three things fall out. <b>Moments saturate at k=2 and k≥3 actively hurts</b> — fourth and fifth central moments are tiny, noisy and wreck the probe's conditioning, so the PNA moments 3/4/5 are not justified by this. <b>Ring count is the one target where variance genuinely helps</b> (0.388 → 0.809 at k=2), so heterogeneity across atoms does carry ring information. And the sharpest version of this post's thesis: <b>every extensive target is near-zero or negative from <em>any</em> number of central moments and ~1.0 from the sum.</b> That is structural, not empirical — central moments are size-invariant by construction, so size information exists only in the un-normalised sum. It isn't mean pooling specifically; it's every normalised statistic.</p>
<p>The mirror image holds too: fraction sp³ scores 0.966 from the first moment and 0.608 from the sum. Intensive targets want the normalised statistic, extensive ones want the raw sum, and no single pooling serves both.</p>
<p>One negative worth recording: I also looked for exact collisions — real molecule pairs whose atom-type histograms are <em>proportional</em>, which mean pooling must map together. At exact proportionality there are <b>none</b> in a 250-molecule sample. The theorem is real and the collision set is empty in practice, so the injectivity failure shows up as the gradual degradation in the table rather than as outright collisions. A tolerance sweep for near-proportional pairs would be the stronger test and isn't run.</p>
<p>A wider aggregation design space than Chemprop's four is worth knowing about, and a reference implementation of most of it exists in <a href="https://github.com/SaiMahitVaddadi/EGAT-Private/tree/v2">EGAT</a> (<code>src/models/aggregators/</code>): PNA with moments 3–5, weighted sum/mean, attentive variants that return a global <b>edge</b> feature alongside the node one, bond- and edge-level pooling, learned hierarchical pooling (DiffPool, SAGPool, cluster pooling), and a path-integral pooling layer with learned per-walk-length weights.</p>
<p>Two of those deserve calling out. <b>Edge-level readout</b> is a real structural difference: Chemprop scatters its final edge states to atoms and then discards them, even though the edge states are the thing message passing actually computes — and Part 2 measured atom-level environments caching far worse (12–54%) than edge-level ones, so there's an efficiency argument on the same side. And <b>path-integral pooling with learned weights over walk lengths</b> is a learned generating function over powers of the walk operator, which is the same object as the Ihara zeta function from Part 7 — a learned Ihara-style readout over the non-backtracking operator is an interesting thing nobody appears to have built.</p>
<p>One convenient fact about all of this: <b>aggregation is downstream of the cache.</b> The environment cache from Part 2 stores per-edge hidden states, and readout happens afterwards, so you can change aggregation freely without touching any of the caching work. The exception is learned hierarchical pooling (DiffPool, SAGPool), which assigns clusters globally and therefore breaks the locality rule from Part 3 — those interact with the cache, the rest don't.</p>
<p>I'd temper expectations on the hierarchical-pooling family specifically: their record on molecular property prediction is mixed, they add learned-assignment cost, and the evidence from Part 8 is that molecular graphs don't suffer the bottlenecks that motivate them.</p>
<p>There's also a direct tie to Part 6's depth result. Truncating CheMeleon from depth 6 to depth 3 costs 15–30% RMSE, and probing says a large part of what's lost is heavy-atom count and molecular weight (+0.23 probe score each from depth 4–6). Those are <em>size</em> quantities. The network spends deep layers reconstructing information that mean pooling then partially discards — which is a strange division of labour, and suggests the readout, not the depth, is the thing to fix first.</p>
<h2>Two findings that should temper the enthusiasm</h2>
<p><b>Most of what probes detect is architectural, not learned.</b> I ran the same probes on a <b>randomly initialised</b> CheMeleon. Functional-group AUROC: random encoder <b>0.993–1.000</b> against the pretrained encoder's 0.989–1.000. The lift from pretraining is ≤ +0.005 — within noise. A control task (probing for a random label) scores 0.48–0.55, so the probes are working; it's the pretraining that isn't adding anything on this class of target.</p>
<p>Pretraining does add real, specific things, and they're all topological: bridgehead-atom count <b>+0.292</b>, max ring size +0.218, rotatable bonds and valence electrons +0.202, graph diameter +0.201. So CheMeleon's pretraining buys ring-system and shape awareness, not functional-group recognition — the message-passing architecture gets the latter for free.</p>
<p><b>And against classical descriptors it's a dead heat.</b> Downstream, with a frozen ridge head across 11 datasets, ~200 native RDKit 2-D descriptors score <b>−2.19% mean</b> against CheMeleon — i.e. slightly <em>better</em> — though that mean is dominated by QM9 at −40% and sits around +1.6% excluding it. ECFP4 counts are +13.59% worse. The interesting number is the combination: CheMeleon plus ECFP4 plus RDKit2D is <b>−5.44%</b>, better than CheMeleon alone on 6 of 11 datasets and worse on 1. They are <b>complementary, not redundant.</b></p>
<p>Linear CKA between CheMeleon and RDKit2D is only 0.189 on z-scored features — they are not computing the same thing. But under <em>sum</em> aggregation that jumps to 0.884, and removing the size axis drops it back to 0.326. So the apparent similarity between a learned embedding and a descriptor vector is largely <b>one shared size direction</b>, which is exactly the direction mean pooling removes.</p>
<h2>The bigger loss is bonds, not scale</h2>
<p>Everything above is about <em>how</em> atoms are pooled. The larger omission is <em>what</em> is pooled, and it's the one I'd now put first.</p>
<p>Chemprop's <code>MPNN.fingerprint</code> is three lines:</p>
<pre><code>H_v = self.message_passing(bmg, V_d)   # atom states only
H   = self.agg(H_v, bmg.batch)         # atoms -&gt; molecule
H   = self.bn(H)</code></pre>
<p>Message passing computes its hidden states on <b>directed bonds</b>. Those states are consumed <em>inside</em> <code>_MessagePassingBase.forward</code> — scattered into atoms via <code>M_v = Σ_{f: dest(f)=v} H_f</code> — and never returned. Every readout in the standard model therefore operates on atoms, and the per-bond states are gone before the aggregation layer ever sees them.</p>
<p>This is not a missing capability. <code>mol_atom_bond.py:229</code> already has <code>edge_finalize(H, E, E_d)</code> with its own learned projection <code>W_eo = nn.Linear(d_e + d_h, d_h)</code>, and line 304 returns <code>(H_v, H_e)</code>. The bond readout exists, is trained, and the plain <code>MPNN</code> has no path to it.</p>
<p>What the atom scatter destroys, precisely:</p>
<ul>
<li><b>Per-bond identity.</b> Which bond contributed what is gone.</li>
<li><b>Every non-linear bond statistic.</b> The atom sum is a <em>linear</em> functional of the edge states, so anything non-linear across the bonds at an atom — variance, max, min, skew — is unrecoverable from it in principle, not just in practice.</li>
<li><b>The directed pairing.</b> <code>H_{u→v}</code> and <code>H_{v→u}</code> are different vectors, and the sum at <em>v</em> receives only the inbound half. The total "mass" survives (each directed edge lands in exactly one atom sum) but the pairing does not.</li>
</ul>
<p>For reactions this is the sharpest version of the problem. In a condensed graph of reaction the bonds <em>are</em> the signal — which bonds break and form is the reaction — and the standard model projects them through an atom sum before any readout.</p>
<p>So here is the whole family, implemented for edge-level pooling in <code>experiments/bond_aggregation.py</code>, with the measured participation ratio of each on a 100-molecule batch at <code>d_h=300</code> as a conditioning check:</p>
<table>
<thead>
<tr>
<th>mode</th>
<th>out dim</th>
<th>participation ratio</th>
<th>character</th>
</tr>
</thead>
<tbody>
<tr>
<td><code>sum</code></td>
<td>d_h</td>
<td>5.0</td>
<td>extensive</td>
</tr>
<tr>
<td><code>norm</code> (÷ constant)</td>
<td>d_h</td>
<td>5.0</td>
<td>extensive, rescaled</td>
</tr>
<tr>
<td><code>mean</code></td>
<td>d_h</td>
<td>15.1</td>
<td>intensive</td>
</tr>
<tr>
<td><code>l2row</code></td>
<td>d_h</td>
<td>16.5</td>
<td>intensive, magnitude-free</td>
</tr>
<tr>
<td><code>max</code></td>
<td>d_h</td>
<td><b>37.9</b></td>
<td>order statistic</td>
</tr>
<tr>
<td><code>min</code></td>
<td>d_h</td>
<td>17.9</td>
<td>order statistic</td>
</tr>
<tr>
<td><code>std</code></td>
<td>d_h</td>
<td><b>30.3</b></td>
<td>spread — <em>not</em> recoverable from an atom sum</td>
</tr>
<tr>
<td><code>var</code></td>
<td>d_h</td>
<td>20.7</td>
<td>spread</td>
</tr>
<tr>
<td><code>moment3/4/5</code></td>
<td>d_h</td>
<td>15.8 / 4.7 / 3.6</td>
<td>skew, kurtosis</td>
</tr>
<tr>
<td><code>pna</code></td>
<td>4 × |scalers| × d_h</td>
<td>28.4</td>
<td>PNA stats × degree scalers</td>
</tr>
<tr>
<td><code>attention</code></td>
<td>d_h</td>
<td>15.1</td>
<td>learned, softmax weighted</td>
</tr>
<tr>
<td><code>gated</code></td>
<td>d_h</td>
<td>4.7</td>
<td>learned soft selection</td>
</tr>
<tr>
<td><code>bondtype</code></td>
<td>n_types × d_h</td>
<td>18.8</td>
<td>one pool per bond order</td>
</tr>
</tbody>
</table>
<p>The participation ratios are the interesting column. <code>sum</code> and <code>norm</code> sit at <b>5.0</b> — nearly all of their variance in a handful of directions — while <code>max</code> reaches <b>37.9</b> and <code>std</code> <b>30.3</b>. The order statistics and the spread spread information across many more directions than the sum does, which is consistent with them carrying something the sum cannot express.</p>
<p>Two implementation notes. The <code>attention</code> mode subtracts a per-molecule maximum before exponentiating; Chemprop's <code>AttentiveAggregation</code> calls <code>.exp()</code> directly on its logits with no max-subtraction, which is a textbook overflow hazard (<code>exp</code> of a large logit gives <code>inf</code>, then <code>inf/inf</code> gives <code>nan</code>). And <code>bondtype</code> pooling — a separate pool per bond order, concatenated — is the cheapest chemistry-aware option in the list and has no analogue in Chemprop at all.</p>
<p><b>What this does not yet show is that any of it helps.</b> The table measures shape and conditioning on a model whose weights were trained with an atom-only readout, so these edge states are not what a bond-readout model would learn. The number that would settle it is the probe suite from earlier in this post, run on atom-only versus atom-plus-bond readout: if bond pooling decodes bond-flavoured targets — rotatable-bond count, conjugation, aromatic-bond count, ring-bond count — that the atom sum cannot, that quantifies the loss instead of arguing it. That experiment is wired up and unrun.</p>
<h2>Environment aggregation, and the one readout that is itself cacheable</h2>
<p>The variants above all pool straight to the molecule. An alternative is to pool to <b>per-atom environments</b> first and then to the molecule — which is what EGAT's <code>AggregatorFunctions</code> does with two quantities:</p>
<pre><code>h_env_v = AGG over u in N(v) of h_u       neighbour node features
f_env_v = AGG over e incident to v of e_e  incident bond features</code></pre>
<p><code>f_env</code> is the interesting half: it keeps bond information at <b>node granularity</b>, a middle path between Chemprop (scatter edges into atoms, discard) and pooling all bonds globally. And the two global vectors get combined by a learned <code>nn.Linear</code> or <code>nn.Bilinear</code>. The bilinear form matters — Chemprop concatenates and projects (<code>W_o([V ‖ M])</code>), which cannot express multiplicative node×edge interactions that a bilinear form can.</p>
<p>But the property that makes this family different from every other readout is about caching. Earlier I noted that aggregation sits <em>downstream</em> of the environment cache and is therefore a free design axis. <b>Environment aggregation is the exception, and in a good way:</b> it operates at a chosen radius, which is the same granularity the cache is keyed on. So an environment readout is cacheable <em>in the same table</em> — a cache hit delivers the readout too. And the hit-rate curve gives you the price list:</p>
<table>
<thead>
<tr>
<th>readout radius</th>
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
<td>cacheable fraction</td>
<td>99.9%</td>
<td>97.2%</td>
<td>87.9%</td>
<td>77.1%</td>
<td>67.9%</td>
<td>60.6%</td>
</tr>
</tbody>
</table>
<p>Readout radius becomes a cache-budget knob with a known cost. I haven't seen that connection made anywhere, and it only exists because the readout and the cache share a key.</p>
<h2>Forward flow, reverse flow, and a conservation law</h2>
<p>Chemprop keeps only the <b>inbound</b> half of the flow: <code>M_v = Σ_{f: dest(f)=v} H_f</code>. Since <code>H_{u→v}</code> and <code>H_{v→u}</code> are different vectors, each atom actually has two distinct aggregates — messages arriving and messages leaving — and the obvious thing to do is pool both and combine them: concatenate, sum, take the difference, or mix bilinearly.</p>
<p>The difference is the one with an interpretation. In the flow reading of the update from Part 12 — advection–diffusion with a source term — <code>in_v − out_v</code> is the net flux at atom <em>v</em>, the <b>discrete divergence</b> of the message field. Atoms where it's large are sources or sinks of representation.</p>
<p>Measured, it is <b>exactly zero</b>:</p>
<table>
<thead>
<tr>
<th>combine</th>
<th>out dim</th>
<th>mean |z|</th>
<th>participation ratio</th>
</tr>
</thead>
<tbody>
<tr>
<td>concat</td>
<td>2 d_h</td>
<td>4.26</td>
<td>5.0</td>
</tr>
<tr>
<td>sum</td>
<td>d_h</td>
<td>8.52</td>
<td>5.0</td>
</tr>
<tr>
<td><b>diff</b></td>
<td>d_h</td>
<td><b>0.0000</b></td>
<td><b>1.4</b></td>
</tr>
<tr>
<td>bilinear</td>
<td>d_h</td>
<td>20.77</td>
<td>6.2</td>
</tr>
</tbody>
</table>
<p>That's not a bug, it's a theorem. Every directed edge is counted exactly once as inbound at its destination and exactly once as outbound at its source, so</p>
<pre><code>Σ_v (in_v − out_v) = Σ_e H_e − Σ_e H_e = 0</code></pre>
<p><b>Message flow on a molecular graph is conserved, so the global divergence vanishes identically.</b> The divergence theorem, on a closed graph with no boundary. Which means <code>diff</code> is useless as a molecule-level readout and only meaningful <b>per atom</b> — exactly the granularity <code>mol_atom_bond.py</code> uses for atom-level targets, where it would be a genuinely new feature.</p>
<p>Per atom it is not small. The ratio ‖in − out‖ / ‖in + out‖ has <b>mean 0.32, median 0.27, and a 90th percentile of 0.64</b> — so roughly a third of the flow magnitude at a typical atom is directional, and the inbound-only sum discards all of it.</p>
<h2>Does it matter where a message came from?</h2>
<p>Chemprop's atom sum is origin-blind: <code>Σ_e H_e</code> records that messages arrived, not which neighbour sent each one. Two measurements, no training needed:</p>
<ul>
<li><b>Origin-tagged pooling</b> — one bucket per coarse bin of the source atom's features, concatenated — raises the participation ratio of the atom-level representation from <b>43.5 to 62.5 (+18.9)</b>. Origin was carrying information the blind sum collapsed.</li>
<li><b>Permuting which edge lands at which atom moves the atom sums by 0.569 relative.</b> If origin were irrelevant, reassignment would barely move the aggregate.</li>
</ul>
<p>One honest limit on that second number: my permutation is global, so atoms change <em>degree</em> as well as origin. It bounds the origin effect from above rather than isolating it; a degree-preserving shuffle is the tighter control and isn't implemented.</p>
<h2>Three bugs in the reference implementation</h2>
<p>Since the EGAT aggregators are the reference I worked from, three things worth fixing there:</p>
<ol>
<li><b><code>nodeaggstatement</code> has <code>'mean'</code> twice</b>, and the second branch (which calls <code>fn.sum</code>) is dead. <code>'sum'</code> is missing from the node dispatch entirely while present in the edge one — so <code>node_agg='sum'</code> raises <code>NotImplementedError</code> while <code>edge_agg='sum'</code> works.</li>
<li><b><code>learned_attn</code> and <code>calced_attn</code> call <code>.exp()</code> on raw logits with no max-subtraction</b> — the same overflow hazard as Chemprop's <code>AttentiveAggregation</code>. My implementations subtract a per-segment max.</li>
<li><b><code>weighted_sum_node</code> and <code>learned_attn_node</code> return a global <code>[d_node]</code> vector</b> but are assigned into <code>g.ndata['h_env']</code>, which expects <code>[N, d_node]</code> — a global aggregator in a per-node slot.</li>
</ol>
<h2>Caveats</h2>
<p>These are <b>linear</b> probes on <b>frozen</b> embeddings. A linear probe failing does not show information is absent — only that it isn't linearly available. I have not run nonlinear probes, and there's a good reason to distrust them here: probe capacity confounds everything, which is why the control task matters.</p>
<p>The descriptor comparison uses RDKit's ~200 native 2-D descriptors because <code>mordred</code> and <code>descriptastorus</code> weren't installed. CheMeleon was pretrained on 1,613 <b>Mordred</b> descriptors, so the real descriptor-equivalence is probably <em>closer</em> than measured — this understates the case against the learned representation.</p>
<p>And the frozen-CheMeleon-versus-descriptors comparison specifically is <b>already published twice</b> (Praski et al., arXiv:2508.06199; Ben Hicham et al., arXiv:2604.16123). The mean-pooling result and the depth decomposition are, as far as I can find, not.</p>
<h2>Reproducing</h2>
<pre><code>python experiments/rep2_probes.py        # the 37-target probe suite, both aggregations
python experiments/rep3_descriptor_equiv.py
python experiments/rep4_depth_probes.py  # probe score vs truncated depth</code></pre>
