---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "Why KV-cache intuitions don't transfer to graph networks",
 "slug": "kv-cache-intuitions",
 "order": 29,
 "read_minutes": 9,
 "thread": "gnn-perf",
 "icon": "kv-cache-intuitions",
 "description": "When I started this, my mental model was \"a GNN forward pass is like an LLM forward pass, so I should be able to do something KV-cache-shaped.\" That intuition is wrong in a specific and instructive way, and working out exactly how it fails turned out to be more useful than the cache I eventually built.",
 "dek_html": "When I started this, my mental model was &quot;a GNN forward pass is like an LLM forward pass, so I should be able to do something KV-cache-shaped.&quot; That intuition is wrong in a specific and instructive way, and working out exactly how it fails turned out to be more useful than the cache I eventually built.",
 "blurb": "When I started this, my mental model was \"a GNN forward pass is like an LLM forward pass, so I should be able to do something KV-cache-shaped.\" That intuition is wrong in a specific and instructive way, and working out exactly how it fails turned out to be more useful than the cache I eventually built."
}
---
<p>When I started this, my mental model was "a GNN forward pass is like an LLM forward pass, so I should be able to do something KV-cache-shaped." That intuition is wrong in a specific and instructive way, and working out exactly how it fails turned out to be more useful than the cache I eventually built.</p>
<h2>What makes a KV cache work</h2>
<p>An LLM's KV cache is not really a memoization table. It works because of causal masking: the keys and values at position <em>i</em> depend only on tokens ≤ <em>i</em>, so once computed they are <b>final</b>, and every later decoding step reuses them. The reuse is <em>intra-sequence</em> and <em>temporal</em>. There is a direction of time, and the cache exploits it.</p>
<p>Now look at a D-MPNN forward. There is no autoregressive axis. All edges update simultaneously, <code>depth</code> times. Nothing is "final" partway through in a way later steps consume — each round overwrites the last. There is no temporal direction to exploit, so there is nothing to cache <em>within</em> a single molecule's forward pass.</p>
<p>The reuse that does exist is across <em>different molecules that happen to share substructures</em>. The right analogy is not per-sequence KV reuse; it is <b>cross-request prefix sharing</b> in a long-lived serving process, where two unrelated requests happen to begin with the same tokens.</p>
<h2>The attractive wrong idea</h2>
<p>If you accept the prefix-sharing framing, an obvious design follows. Medicinal chemists explore analog series: one scaffold, many small R-group edits. So cache the scaffold's partial state and recompute only the changed substituent. That's prefix caching, and the shared prefix is the scaffold.</p>
<p>It doesn't work, and the reason is structural rather than an implementation detail. <b>In a D-MPNN, messages flow inward.</b> The scaffold atoms receive messages from the substituents. So the scaffold's representation <em>depends on</em> the R-groups — there is no prefix whose value is independent of the suffix. Unlike attention with causal masking, the dependency runs both ways.</p>
<p>I measured how bad it is. Take one scaffold, change a single R-group, and count what fraction of atom environments change:</p>
<table>
<thead>
<tr>
<th>edit</th>
<th>dirty @ r=1</th>
<th>@ r=3</th>
<th>@ r=5</th>
</tr>
</thead>
<tbody>
<tr>
<td>R₂: CH₃ → F</td>
<td>11.8%</td>
<td>35.3%</td>
<td>47.1%</td>
</tr>
<tr>
<td>R₂: CH₃ → CF₃</td>
<td>25.0%</td>
<td>45.0%</td>
<td>55.0%</td>
</tr>
<tr>
<td>R₂: CH₃ → morpholine</td>
<td>45.5%</td>
<td>68.2%</td>
<td>81.8%</td>
</tr>
<tr>
<td>R₂: CH₃ → pyridyl</td>
<td>59.1%</td>
<td>72.7%</td>
<td><b>90.9%</b></td>
</tr>
</tbody>
</table>
<p>Swapping a methyl for a pyridyl invalidates <b>91% of a 22-atom molecule</b> at radius 5. There is no prefix left to reuse. Parent-child diffing — the thing that feels most like a KV cache — is the one strategy that definitively fails here.</p>
<h2>What actually works is the opposite of locality</h2>
<p>The cache from Part 2 gets 9–11× on congeneric series not because consecutive molecules are similar to their parents, but because <b>the same substituent-in-context recurs across the whole library</b>. 400 analogs from a 20 × 20 enumeration contain only 1,205 distinct radius-6 environments: once you've seen each substituent in each position, everything after is a lookup.</p>
<p>That is <em>recurrence</em>, not <em>locality</em>. It needs no provenance, no parent pointers, no edit tracking — just a global content-addressed table. And it explains the chemistry dependence from Part 2: congeneric libraries have high recurrence; QM9's small rigid molecules have almost none, which is why it bottoms out at 1.65×.</p>
<p>So the correct serving design is genuinely KV-cache-adjacent, just not in the way I first thought: a long-lived warm process holding a paged, content-addressed environment table shared across all requests, with recency-based eviction. Plus the trivial outer layer worth building first — an exact SMILES → prediction memo, since chemists resubmit identical structures constantly and that costs nothing.</p>
<h2>What <em>would</em> restore prefix caching</h2>
<p>Here is the part I find most interesting, and it's an open question rather than a result.</p>
<p>The objection above only applies to <em>synchronous</em> message passing, where every edge updates at once. A <b>canonical ordered traversal</b> would impose a causal order — process edges in a deterministic sequence derived from the graph alone (canonical SMILES order, Morgan canonical ranking, a minimum-DFS code), updating each as you go. At that point the computation becomes autoregressive-like, and shared <em>prefixes of the traversal</em> across molecules become legitimately reusable. That is prefix caching in the real sense.</p>
<p>There is published work in the neighbourhood — asynchronous and sequential message passing, which is motivated by propagating information further per sweep rather than by caching. And the scheduling connection runs deeper than it looks: priority-ordered relaxation <em>is</em> Dijkstra, and GNN aggregation is known to align with Bellman-Ford, so "traversal order" and "graph algorithm" are the same question wearing different hats.</p>
<p>Prefix reuse is genuinely available, too: with <em>rooted</em> canonical SMILES, <b>75.9% of token positions are reusable</b> across a 400-analog library, against 63.2% unrooted. So the mechanism isn't the problem.</p>
<p>Three objections are, and the first is the one that actually kills it:</p>
<ol>
<li><b>The causality it needs is physically false.</b> Ordered traversal only buys prefix reuse if the scaffold's representation doesn't depend on its substituents. But that dependence is <em>real chemistry</em> — it is the Hammett effect. An electron-withdrawing para substituent genuinely changes the electronic environment of the ring it sits on. So the 47–91% dirty fraction above is not cache inefficiency waiting to be engineered away; <b>it is the model correctly reporting a physical effect.</b> A cache that skipped it would be a worse model. This is the real reason the idea fails, and unlike the other two it is not fixable.</li>
<li><b>Imposing an order breaks permutation invariance, and the canonical order isn't stable.</b> Canonicalisation recovers invariance in principle, but RDKit canonical ranks shift for up to <b>69% of scaffold atoms</b> on a single R-group swap — so the key is unsound on exactly the edits that constitute the workload. It also breaks <code>mol_atom_bond.py</code>, where per-atom and per-bond targets must stay aligned to input order.</li>
<li><b>Serialisation is poison for throughput.</b> Chemprop's forward is fully vectorised over a flat batch of ~13,600 directed bonds. A priority-ordered sweep might cross the graph in fewer parameterised layers while being far slower in wall-clock. This is the kind of idea that wins on hops-per-sweep and loses on GPU utilisation, and I would expect it to lose.</li>
</ol>
<p>The scheduling idea also has a cleaner negative than I expected. Algorithmic-alignment work favours <b>Bellman-Ford</b> — a <em>synchronous</em> relaxation — over Dijkstra's priority order. Chemprop's forward pass already <em>is</em> synchronous Bellman-Ford over the line graph, so it implements the aligned algorithm; a Dijkstra schedule would align it with the wrong one while destroying batching and breaking ONNX export, which is already fragile (issue #1335).</p>
<p>RNN- and transformer-over-traversal models (tree-LSTMs over DFS order, SMILES sequence models) already have the causal property and already support KV caching trivially. They have also historically underperformed D-MPNN on molecular property prediction, which is some evidence that the order-imposing trade is not free.</p>
<h2>What the reverse term is actually worth</h2>
<p>Chemprop has hard-coded that coefficient at 1 since 2019, justified by analogy to avoiding "totters". Yang et al. reported the comparison as largely not statistically significant, which has been read loosely ever since as "it doesn't much matter." It matters. Sweeping γ on ESOL (<code>d_h=300</code>, scaffold-grouped 5-fold, two seeds):</p>
<table>
<thead>
<tr>
<th>γ</th>
<th>depth 3</th>
<th>depth 6</th>
</tr>
</thead>
<tbody>
<tr>
<td>0.0 — ordinary random walk</td>
<td>1.1982</td>
<td>1.3453</td>
</tr>
<tr>
<td>0.5</td>
<td>1.1805</td>
<td>—</td>
</tr>
<tr>
<td><b>1.0 — Chemprop / Hashimoto</b></td>
<td><b>1.0326</b></td>
<td><b>1.1031</b></td>
</tr>
<tr>
<td>≈2.0</td>
<td>1.1725</td>
<td>—</td>
</tr>
</tbody>
</table>
<p>Non-backtracking is worth <b>13.8% at depth 3 and 18.0% at depth 6</b>, and γ=1 is a <em>sharp optimum</em> rather than a plateau — 0.5 and 2.0 are both clearly worse. The benefit <b>grows with depth</b>, which is what the operator algebra predicts: redundant back-and-forth walks accumulate faster the longer the walk.</p>
<p>The non-significant reading compared three confounded architectures. A one-parameter sweep isn't confounded, and it says Chemprop's hard-coded <code>−1</code> is right — better motivated than its own paper established.</p>
<p><b>And an important negative from the same experiment: a learned γ does not learn.</b> Initialised at 0, 1 and 2 it converged to 0.004, 1.001 and 1.996 — it stays wherever you put it. The gradient signal is too weak to move it. So this is a hyperparameter to sweep, not a parameter to fit. I recommended the learnable version before running it, and that was wrong.</p>
<h2>The design rule this gives you</h2>
<p>Generalising the message rule is where most architectural ideas for Chemprop live, and the cache sorts them cleanly. The message is currently an unweighted sum with a hard-coded coefficient of 1 on the reverse term:</p>
<pre><code>M_e = Σ_{f: dest(f)=src(e)} H_f  −  1 · H_rev(e)</code></pre>
<ul>
<li><b>Weighted walks</b> (learned attention over the directed line graph, or chemistry-derived weights from bond order and conjugation): the weights are functions of the local environment, so the WL key is unchanged and only the cached <em>value</em> changes. <b>Cacheability preserved exactly.</b></li>
<li><b>A γ coefficient on the reverse term</b> (γ=1 is Chemprop, γ=0 is an ordinary random walk): one scalar, same key. <b>Preserved.</b> This was the cheapest interesting experiment in the series and it has now been run — see below. Sweep γ as a fixed hyperparameter; do <em>not</em> make it learnable.</li>
<li><b>Bidirectional channels:</b> separate forward/reverse weights. <b>Preserved.</b></li>
<li><b>Multi-hop per layer</b> (aggregate 1-, 2-, 3-hop simultaneously): radius per layer grows, so each layer's key covers a larger environment. <b>Cacheability gets worse.</b> And it's FLOP-neutral — two GEMMs across half the layers — so it buys gradient flow, not speed.</li>
<li><b>Shortest-path distance as a pairwise bias</b> (Graphormer-style spatial encoding): O(n²) and global. <b>Breaks it outright.</b></li>
<li><b>Global attention, dataset-level motif graphs:</b> break it.</li>
</ul>
<p>The rule: <b>anything that stays local preserves the WL key; anything global destroys it.</b> Which happens to align with what the molecular GNN literature says actually works — local substructures carry most of the signal, and depth is the weakest scaling axis.</p>
<h2>Status</h2>
<p>The measurements here (dirty-set fractions, environment counts, hit rates) are real. The traversal direction is a research question I have <em>not</em> executed: no canonical-order model was trained, and the γ ablation is written but unrun. I'd rather label that clearly than imply the conclusion is settled.</p>
<p>What is <em>not</em> executed is a trained canonical-order model, so the traversal idea is argued down on three grounds rather than measured down. I think the physics objection is decisive on its own and needs no experiment; the other two are engineering objections a determined implementation might dent. Also unrun: γ at 0.5 and 2.0 at depth 6, and the wider depth sweep.</p>
<h2>There is no starting point to choose</h2>
<p>A natural follow-on: if ordering matters, pick a good <em>starting</em> atom — the most connected one, the centre, a random one — and propagate from there. It's an appealing study and the first result closes most of it.</p>
<p>Chemprop's update touches every directed edge simultaneously, <code>depth</code> times, with no ordering anywhere. The update is equivariant to atom relabelling and the readout is a permutation-invariant pool, so the molecule representation <b>cannot depend on which atom you call first.</b> Verified by permuting the featurized graph directly and re-encoding: max relative difference <b>3.0e-07</b>, which is float summation order in <code>index_add_</code>, not a broken symmetry.</p>
<p>So "where does message passing start" is not a question the architecture admits. It becomes one only if you deliberately break invariance, and there are three ways, in increasing invasiveness:</p>
<p><b>A. Anchor positional encoding.</b> Pick an anchor by some rule and add shortest-path-distance-from-anchor as an extra atom feature. No architecture change — it rides in through <code>--atom-features-path</code>. This is the cheap, testable version, and it has a measurable cost specific to this project: distance-from-anchor is a <b>global</b> feature, so unlike RWSE (provably a function of the radius-⌈k/2⌉ ball, Part 8) it is <b>not environment-cacheable.</b> Measured over nine single-substituent swaps on one scaffold:</p>
<table>
<thead>
<tr>
<th>anchor rule</th>
<th>anchor moves</th>
<th>atoms whose feature changed</th>
</tr>
</thead>
<tbody>
<tr>
<td><b>max degree</b></td>
<td><b>0%</b></td>
<td><b>9.2%</b></td>
</tr>
<tr>
<td><b>centroid (min eccentricity)</b></td>
<td><b>0%</b></td>
<td><b>9.2%</b></td>
</tr>
<tr>
<td>canonical rank 0</td>
<td>11%</td>
<td>17.6%</td>
</tr>
<tr>
<td>closeness centre</td>
<td>22%</td>
<td>27.5%</td>
</tr>
<tr>
<td>periphery</td>
<td>22%</td>
<td>26.1%</td>
</tr>
<tr>
<td><b>random</b></td>
<td><b>89%</b></td>
<td><b>84.3%</b></td>
</tr>
</tbody>
</table>
<p>Degree- and centroid-based anchors are stable; random and canonical-rank are not. Note the canonical-rank row — this is the same instability that sinks the traversal idea above, showing up in a milder form. And even the best rule changes the feature on ~1 atom in 11 per edit, each of which is a cache miss. So if you anchor, use max-degree or centroid, and budget for the cache cost.</p>
<p><b>B. Anchor ensembling.</b> Compute <em>k</em> rooted representations and pool them, recovering invariance by averaging over roots. Costs k× compute. Not implemented.</p>
<p><b>C. An asynchronous or priority-ordered schedule</b> from the anchor. This is the traversal idea argued down above, on physics, canonical-rank instability, and batching grounds.</p>
<p>My honest expectation is that A is worth one afternoon and B and C are not, because the measured anchor instability and the Hammett objection both point the same way. But A is cheap enough that the answer should be measured rather than predicted — the code is in <code>experiments/anchor_study.py</code>.</p>
<h2>Reproducing</h2>
<pre><code>python scripts/analog.py            # dirty-set locality, analog-series hit rates
python scripts/gamma_ablation.py    # the γ sweep
python scripts/traversal_prefix.py  # rooted-canonical prefix reuse, rank stability</code></pre>
