---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "The one feature that attacks radius",
 "slug": "rwse-radius",
 "order": 34,
 "read_minutes": 5,
 "thread": "gnn-perf",
 "icon": "rwse-radius",
 "description": "This series has circled one tension for seven posts. The cache from Part 2 is governed by receptive-field radius: 87.9% hit rate at radius 2, 60.6% at radius 5. Everything that would shrink the radius turned out to cost accuracy (Part 6) or not shrink it at all.",
 "dek_html": "This series has circled one tension for seven posts. The cache from Part 2 is governed by receptive-field radius: 87.9% hit rate at radius 2, 60.6% at radius 5. Everything that would shrink the radius turned out to cost accuracy (Part 6) or not shrink it at all.",
 "blurb": "This series has circled one tension for seven posts. The cache from Part 2 is governed by receptive-field radius: 87.9% hit rate at radius 2, 60.6% at radius 5. Everything that would shrink the radius turned out to cost accuracy (Part 6) or not shrink it at all."
}
---
<p>This series has circled one tension for seven posts. The cache from Part 2 is governed by <b>receptive-field radius</b>: 87.9% hit rate at radius 2, 60.6% at radius 5. Everything that would shrink the radius turned out to cost accuracy (Part 6) or not shrink it at all. Ring 2-cells, junction trees and multi-hop-per-layer all cut <em>layer count</em> by making each layer reach further, which buys FLOPs and gradient flow and does nothing for the cache.</p>
<p>So the question I ended up with was narrow: <b>is there anything that gives a D-MPNN longer-range information without enlarging the radius its hidden states depend on?</b></p>
<p>There is one, and it isn't an architecture change.</p>
<h2>Random-walk structural encodings</h2>
<p>RWSE is a per-atom feature vector whose <em>k</em>-th entry is the return probability of a <em>k</em>-step random walk starting at that atom. It's standard in graph transformers (GraphGPS uses it) and it is cheap — a few matrix powers of the normalised adjacency, computed once in preprocessing.</p>
<p>Fed into Chemprop as extra atom features via <code>--atom-features-path</code>, with no architecture change at all, on ESOL trained from scratch at depth 3:</p>
<table>
<thead>
<tr>
<th></th>
<th>RMSE</th>
<th>seed sd</th>
</tr>
</thead>
<tbody>
<tr>
<td>baseline</td>
<td>1.0609</td>
<td>—</td>
</tr>
<tr>
<td><b>+ RWSE (K=6)</b></td>
<td><b>0.9933 (−6.4%)</b></td>
<td><b>3× lower</b></td>
</tr>
</tbody>
</table>
<p>The variance reduction is arguably the more interesting half. Lower seed-to-seed spread on a small noisy dataset means the feature is doing work the message passing was previously having to discover unreliably.</p>
<h2>Why it doesn't break the cache</h2>
<p>Here is the part that makes it fit this series rather than being a generic "add features" result.</p>
<p><code>RWSE_k</code> at an atom is an <b>exact function of the radius-⌈k/2⌉ ball around that atom, plus the true degrees of the atoms on that ball's boundary.</b> That's provable and was verified to machine precision — a <em>k</em>-step closed walk cannot stray further than ⌈k/2⌉ hops and still return, and the only thing it needs from outside the ball is how many ways there are to step off and come back, which is the boundary degree.</p>
<p>So K=6 is a <b>radius-3 local feature</b>. It can be computed from a bounded neighbourhood, cached by the same WL-style key as everything else in Part 2, and it carries information about 6-step walk structure into a model whose hidden states only depend on radius 3.</p>
<p>That is the only measured thing I found that attacks radius rather than trading against it.</p>
<p>The cost is real but one-off: adding atom features changes the width of <code>W_i</code>, so a pretrained encoder like CheMeleon would need re-pretraining to use it. For from-scratch Chemprop training it is a command-line flag.</p>
<h2>While we're here: over-squashing is not Chemprop's problem</h2>
<p>A large literature — rewiring, expander propagation, graph transformers — exists to fix over-squashing, the exponential compression of a growing receptive field into a fixed-size vector. I spent a while assuming it applied. It doesn't, and the measurement is clean.</p>
<p>Over-squashing severity is governed by how fast walk multiplicity grows with length. For a <em>d</em>-regular graph that's <code>d^T</code>. For molecules, the relevant quantity is the spectral radius of the non-backtracking operator <code>B</code> from Part 7, and on ESOL:</p>
<ul>
<li>median <b>ρ(B) = 1.126</b> — walk multiplicity grows at <b>1.13^t</b>, not <code>d^T</code></li>
<li><b>26.8% of molecules are acyclic</b>, which makes <code>B</code> <em>nilpotent</em> — non-backtracking walks on a tree terminate, so beyond some length there is literally nothing to squash</li>
<li><b>18.6% have no non-backtracking walk of length 6 at all</b></li>
</ul>
<p>Chemprop's non-backtracking message rule is doing more than removing redundancy. It is keeping the walk count almost flat in depth, which is why a 6-layer D-MPNN on a 20-atom molecule doesn't exhibit the pathology the rewiring literature is designed around.</p>
<p>What <em>does</em> grow is plain coverage — at radius 6, 69.2% of atom environments are the whole molecule. That is a caching problem, not an over-squashing problem, and it's the one this series actually ran into. It also explains why Part 6's depth result went the way it did: there is no bottleneck to relieve, so deepening neither helps via longer range nor hurts via squashing. It just moves you further from whatever depth you trained at.</p>
<h2>Where that leaves the ranking</h2>
<table>
<thead>
<tr>
<th>change</th>
<th>measured effect</th>
<th>reduces layers?</th>
<th>reduces radius?</th>
<th>cacheable?</th>
</tr>
</thead>
<tbody>
<tr>
<td><b>RWSE K=6 atom features</b></td>
<td><b>−6.4% RMSE, 3× lower seed sd</b></td>
<td>no</td>
<td><b>effectively yes</b></td>
<td><b>yes, radius 3</b></td>
</tr>
<tr>
<td>local edge-aware attention in <code>message()</code></td>
<td>best-supported in a tuned 2025 sweep</td>
<td>no</td>
<td>no</td>
<td>yes, if softmax stays local</td>
</tr>
<tr>
<td>ring/cycle counts as bond features</td>
<td>free, preprocessing only</td>
<td>no</td>
<td>no</td>
<td>yes</td>
</tr>
<tr>
<td>synthetic distance/angle on bond triplets</td>
<td>mixed — see below</td>
<td>no</td>
<td>no</td>
<td>yes</td>
</tr>
<tr>
<td>γ on the reverse term</td>
<td>γ=1 already optimal (Part 3)</td>
<td>—</td>
<td>—</td>
<td>yes</td>
</tr>
<tr>
<td>ring 2-cells / junction trees / multi-hop</td>
<td>cuts layers</td>
<td><b>yes</b></td>
<td><b>no</b></td>
<td>worse</td>
</tr>
<tr>
<td>depth reduction</td>
<td>unresolved (Part 6)</td>
<td>yes</td>
<td>yes</td>
<td>yes</td>
</tr>
</tbody>
</table>
<p>Two caveats on that table. The synthetic-coordinate approach — the conformer-free half of DimeNet, which adds distance and angle features to bond triplets without needing 3D — has a specific problem for Chemprop: its own results show the line-graph configuration <em>Chemprop is permanently in</em> is where the method backfires, with QM9 U₀ going from 106 to 204 meV. And "reduces radius: effectively yes" for RWSE is a claim about what the model can <em>know</em> at a given radius, not a literal shrinking of the message-passing receptive field.</p>
<h2>The honest summary of eight posts</h2>
<p>The cache works, is exact, and is worth a median 2.89× under scaffold shift and 9–11× on congeneric series. The fastest real win is a one-line kernel fix plus a compile flag, at 4.6×. The quantization frontier is 8-bit weights and 4-bit cache. Depth reduction is unresolved rather than dead, and settling it costs a pretraining run.</p>
<p>And the architecture investigation ended up mostly <em>validating</em> Chemprop rather than improving it: the non-backtracking rule is a sharp optimum worth 14–18%, the operator it implements has a name nobody attached to it, the synchronous schedule is the algorithmically aligned one, and the over-squashing literature is solving a problem these graphs don't have. The one clear addition is a preprocessing feature that costs a flag.</p>
<p>I started this expecting to find an architectural lever. The levers were in the featurizer, the kernel, and the arithmetic.</p>
<h2>Reproducing</h2>
<pre><code>python scripts/depth_rwse.py        # RWSE locality proof + depth grid
python scripts/train_depth_rwse.py  # the from-scratch RWSE comparison
python scripts/nb_stats.py          # Ihara spectrum, nilpotency, coverage</code></pre>
