---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "Chemprop is already computing the Hashimoto matrix, in the wrong factorization",
 "slug": "hashimoto",
 "order": 33,
 "read_minutes": 8,
 "thread": "gnn-perf",
 "icon": "hashimoto",
 "description": "Part 2 established that a D-MPNN's message excludes the reverse edge, so its hidden states are functions of non-backtracking walk trees. That observation has a name in spectral graph theory, and once you attach it, a kernel optimization falls out that no GNN kernel paper proposes — for a reason that turns out to be about molecules specifically.",
 "dek_html": "Part 2 established that a D-MPNN&#x27;s message excludes the reverse edge, so its hidden states are functions of non-backtracking walk trees. That observation has a name in spectral graph theory, and once you attach it, a kernel optimization falls out that no GNN kernel paper proposes — for a reason that turns out to be about molecules specifically.",
 "blurb": "Part 2 established that a D-MPNN's message excludes the reverse edge, so its hidden states are functions of non-backtracking walk trees. That observation has a name in spectral graph theory, and once you attach it, a kernel optimization falls out that no GNN kernel paper proposes — for a reason that turns out to be about molecules specifically."
}
---
<p>Part 2 established that a D-MPNN's message excludes the reverse edge, so its hidden states are functions of non-backtracking walk trees. That observation has a name in spectral graph theory, and once you attach it, a kernel optimization falls out that no GNN kernel paper proposes — for a reason that turns out to be about molecules specifically.</p>
<h2>The identity</h2>
<p>Write <code>S</code> for the tail incidence operator, <code>T</code> for the head incidence operator, and <code>τ</code> for the edge-reversal involution. Chemprop's message step computes</p>
<pre><code>M = B H,        B = S Tᵀ − τ</code></pre>
<p><code>B</code> is the <b>Hashimoto non-backtracking edge-adjacency matrix</b> — the operator behind the Ihara zeta function, non-backtracking spectral clustering, and the message rule Chemprop has shipped since 2019. <code>B[e, f] = 1</code> exactly when <code>dest(f) = src(e)</code> and <code>f ≠ rev(e)</code>.</p>
<p>Chemprop doesn't evaluate <code>B</code>. It evaluates the factored form:</p>
<pre><code>M = S(Tᵀ H) − τ H        # gather-into-nodes, broadcast back out, subtract the reverse</code></pre>
<p>That factorization is the right one for high-degree graphs, where summing once per node and reusing the sum across many incident edges saves enormous work. For molecules it is the wrong one, and the crossover is derivable.</p>
<p>Row <code>e</code> of <code>B</code> has exactly <code>deg(src(e)) − 1</code> nonzeros. Averaged over <em>edges</em> rather than nodes — which weights by degree — that's <code>(mean(d²) − mean(d)) / mean(d)</code>. Comparing traffic for the two forms gives a clean condition:</p>
<blockquote><p>Explicit <code>B</code> wins iff <b><code>mean(d²) &lt; 4·mean(d) + 2</code></b> — degree <b>&lt; 4.45</b> for a regular graph.</p></blockquote>
<p>Molecules sit at <b>2.09</b>. Reddit, the benchmark that most GNN kernel papers optimize for, sits at ~492. It misses the crossover by three orders of magnitude, which is why nobody has proposed this: the entire kernel literature is tuned for the regime where the factored form is correct.</p>
<h2>Measured structure</h2>
<p>On 6,253 molecules from Chemprop's own test data, with the predicted histogram from an independent derivation alongside:</p>
<table>
<thead>
<tr>
<th>row nnz</th>
<th>predicted</th>
<th>measured</th>
</tr>
</thead>
<tbody>
<tr>
<td>0</td>
<td>10.7%</td>
<td><b>9.91%</b></td>
</tr>
<tr>
<td>1</td>
<td>43.5%</td>
<td><b>43.73%</b></td>
</tr>
<tr>
<td>2</td>
<td>40.7%</td>
<td><b>41.57%</b></td>
</tr>
<tr>
<td>3</td>
<td>5.1%</td>
<td><b>4.78%</b></td>
</tr>
<tr>
<td>≥4</td>
<td>0.05%</td>
<td>~0.01%</td>
</tr>
</tbody>
</table>
<p>Maximum deviation 0.87 percentage points. <code>nnz(B)/row = 1.413</code> — <b><code>B</code> is sparser than a gather</b>, with roughly 10% of rows entirely empty (terminal atoms, whose only incoming edge is the one they must exclude).</p>
<p>This was independently reproduced from the opposite direction. A separate strand of this project arrived at the same operator from inductive-bias reasoning rather than memory traffic, and measured <code>nnz(B)/row = 1.360</code> on a different molecule set — within 2% — along with 12.7% empty rows and the identity itself at <code>max |message(H) − B·H| = 0.000e+00</code>. It also noted a consequence I'd missed: <b><code>B</code> is nilpotent on acyclic molecules</b>, since a non-backtracking walk on a tree must eventually run out of edges. More on what that implies in Part 8. The crossover condition holds on <b>all 9 datasets tested</b>, including HIV with its larger fused-ring systems (5.17 against a threshold of 10.55). No outliers.</p>
<p>The bucketed implementation is pleasingly small. Group edges by <code>nnz</code>, and you get exactly four groups — <code>{0: 1734, 1: 5948, 2: 5268, 3: 684}</code> on the benchmark batch, with no <code>nnz ≥ 4</code> tail at all. Four gather-and-sum kernels, no padding waste, no sparse library. (This is SELL-C-σ, arrived at from the chemistry rather than from the format.) The index structure costs <b>0.148 MB — 0.13% of <code>H</code></b> at <code>d_h=2048</code>, and building it takes 2.39 ms per 500 molecules once the Python loop is vectorised out, which belongs in <code>collate</code> and dataloader workers anyway.</p>
<h2>It is exact, and that is checkable</h2>
<p>The claim is algebraic equality, not approximation, so it deserves a stronger test than fp32 agreement:</p>
<ul>
<li>fp64, across three activation distributions including one scaled by 1e4: <b>max absolute difference 1.78e-15, relative 2.4e-16.</b> Roundoff.</li>
<li>Independent cross-check against a <b>densely materialised</b> <code>B</code> on 40 real molecules: <b>max difference exactly 0.0.</b></li>
<li>Full forward against an fp64 reference with real CheMeleon weights: Hashimoto 7.3e-7 versus stock 6.7e-7 — same order, no accuracy cost.</li>
</ul>
<h2>The numerical bonus, which is lovely</h2>
<p>The factored form computes, for a degree-2 atom:</p>
<pre><code>M_e = (H_f + H_rev) − H_rev = H_f</code></pre>
<p>It builds a sum and then subtracts one of that sum's own terms. That's catastrophic cancellation, and <b>44.5% of all directed bonds are exactly this case.</b></p>
<p>In fp32 it's harmless (1.4e-7). In bf16 it is not: measured <b>8.2e-3 maximum relative error</b>, with median 2.0e-3 concentrated precisely at degree 2.</p>
<p>The Hashimoto form's error at degree 2 is <b>exactly 0.0</b> — because that row of <code>B</code> has a single nonzero, so the "sum" is a pure copy with no arithmetic at all. There is nothing to cancel.</p>
<p>One honest deflation here: I had predicted this would be worse than it is, on the assumption that <code>|H_f|</code> and <code>|H_rev|</code> would differ by 10–100×. Measured amplification <code>|N_src| / |M|</code> at degree 2 is only p50 2.0, p99 4.1, max 6.4. The mechanism is exactly as predicted; the magnitude is at the low end.</p>
<p>And there's a cheaper fix for the same problem: <b>bf16 GEMM with an fp32 reduction makes the factored form bit-for-bit identical to Hashimoto</b> at every layer and every degree. If bf16 message passing is the goal, two lines get you the numerics without the kernel.</p>
<h2>Why I'm not recommending it yet</h2>
<p>Three things came out against it, and they are the reason this post exists rather than a victory lap.</p>
<p><b>1. The traffic claim was overstated, by my own accounting error.</b> My arithmetic put explicit <code>B</code> at 2.06× less traffic than the <code>index_add_</code> form. It didn't count <code>torch.cat</code> — and assembling <code>M</code> from four buckets via <code>cat</code> materialises it twice. In <code>d_h</code>-vector units the real message step is <code>nnz + 3·2m = 59,438</code>, not <code>nnz + 2m = 32,170</code>. <b>That drops the traffic advantage from 2.11× to 1.14×.</b> Measured, a bare <code>cat</code> of the four parts costs 5.78 ms on CPU at <code>d_h=2048</code> — <b>30–35% of the entire message step.</b> Slice writes instead of <code>cat</code> recover 1.68× on CPU and are neutral on MPS, but see point 3.</p>
<p><b>2. On CPU the wall-clock win is near zero.</b> Full forward against the <code>index_add_</code> baseline: <b>1.11× at <code>d_h=300</code>, 1.00× at <code>d_h=2048</code>.</b> Against <em>stock</em> Chemprop it's 2.38× and 1.31×, but almost all of that is the Part 4 patch, which is one line instead of 150.</p>
<p>On MPS it does much better — <b>2.92× and 3.08× against stock</b>, 1.52× and 1.43× against <code>index_add_</code>. But note what that implies given only a 1.14× traffic advantage: <b>the MPS win isn't about traffic at all.</b> It's that MPS <code>index_add_</code> is slow (a compare-and-swap loop at these degrees) while gathers are fast. Right answer, wrong reason — and a reason that won't transfer to a backend with a good scatter.</p>
<p><b>3. It blocks the bigger win.</b> <code>torch.compile(dynamic=True)</code> on top of the Part 4 patch gives <b>4.57×</b> at the default model size, beating the Hashimoto kernel's 2.92×. And the two don't stack: compiling the bucketed form dies in an Inductor Metal codegen bug (<code>variable 'tmp_scoped_2' declared with deduced type 'auto' cannot appear in its own initializer</code>), reproducibly, at both model sizes. So today they are mutually exclusive and the simpler option wins.</p>
<p>The fastest formulation I wrote was also abandoned for correctness: <code>torch.index_select(..., out=&lt;view with nonzero storage offset&gt;)</code> is <b>silently wrong on MPS in torch 2.11</b> — the offset is ignored, giving 99% relative error. It was 3.57× faster than the safe form. The shipped patch uses <code>view.copy_</code> with a comment warning against the "optimisation."</p>
<h2>Two literatures that nearly met</h2>
<p>The satisfying part of this result is that two independent threads converge on the same operator from opposite directions, and neither cites the other.</p>
<p><b>NBA-GNN</b> (NeurIPS 2023) defines exactly Chemprop's update rule, including the <code>\{i}</code> exclusion, and identifies it with the non-backtracking matrix <code>B</code> — motivated by over-squashing and walk redundancy, with no mention of Hashimoto, D-MPNN, or Chemprop. Separately, Gasteiger et al. (2021) state the other half: <em>"we can transform any MPNN to a directed MPNN simply by executing it on the directed line graph."</em> Compose the two and you get the identity in this post. As far as I can tell <b>no single paper states it</b>.</p>
<p>It also explains a result that otherwise looks like a counterexample. NBA-GNN reports its non-backtracking variant costing 3–4× runtime and 6–7× memory on Cora. Cora's mean degree is around 4 — just past the 4.45 crossover. The same operator that is a win at degree 2 is a loss at degree 4, which is the entire point and is invisible unless you work out where the boundary is.</p>
<p>The broader lesson generalises past chemistry: <b>the right factorization of a sparse operator depends on the degree distribution, and the GNN kernel literature has a strong implicit prior toward high-degree graphs.</b> Molecules are the opposite corner of that design space. Anyone working on small sparse graphs — not just molecular ones — should check which side of their crossover they're on before adopting a technique benchmarked on Reddit.</p>
<h2>Status</h2>
<p>The structure is measured and the exactness is proven. The <em>speedup</em> is real on MPS, negligible on CPU, and currently mutually exclusive with a better one-line alternative. The patch exists (<code>patches/</code>, opt-in, adds one file and changes no existing behaviour) and I'd ship it only if the Inductor bug is fixed, or on a backend where the scatter is the bottleneck, or if bf16 message passing becomes the default — in which case its exactness at degree 2 starts to matter on its own.</p>
<p>One further negative worth recording: I also built the size-bucketed dense block-diagonal <code>bmm</code> formulation, on the theory that converting all irregular access into pure <code>bmm</code> would win on MPS where scatter is weak and there is no sparse support whatsoever. <b>It never wins.</b> It beats <code>index_add_</code> at <code>d_h=2048</code> (2.58× versus 2.17× against stock) and loses to the Hashimoto kernel everywhere, while costing +8–11% FLOPs at <code>d_h=2048</code> and +35–43% at <code>d_h=300</code>. Bucketing <em>is</em> what makes it viable at all — naive padding to batch maximum inflates the main GEMM 10.2× on a pooled 17,176-molecule distribution — but viable isn't the same as better.</p>
<h2>Reproducing</h2>
<pre><code>python experiments/hashimoto_bench.py   # structure, exactness, timings
python scripts/p67b.py                  # bf16 error stratified by degree
python scripts/p9_bmm.py                # the bmm formulation that doesn't win</code></pre>
