---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "Two one-line fixes worth 4.6×, and one that looks right and isn't",
 "slug": "kernel-fixes",
 "order": 30,
 "read_minutes": 8,
 "thread": "gnn-perf",
 "icon": "kernel-fixes",
 "description": "Everything so far in this series has been about avoiding work. This post is about doing the same work faster, and it is the shortest path to a real speedup in Chemprop today: about twenty lines across three files, plus one runtime flag.",
 "dek_html": "Everything so far in this series has been about avoiding work. This post is about doing the same work faster, and it is the shortest path to a real speedup in Chemprop today: about twenty lines across three files, plus one runtime flag.",
 "blurb": "Everything so far in this series has been about avoiding work. This post is about doing the same work faster, and it is the shortest path to a real speedup in Chemprop today: about twenty lines across three files, plus one runtime flag."
}
---
<p>Everything so far in this series has been about avoiding work. This post is about doing the same work faster, and it is the shortest path to a real speedup in Chemprop today: about twenty lines across three files, plus one runtime flag.</p>
<p>It also contains the clearest cautionary tale I found, because the obvious version of the fix is wrong — and I got the reason for <em>that</em> wrong too, which I'll come back to.</p>
<h2>The line</h2>
<p>Here is how Chemprop builds its scatter index, in <code>nn/message_passing/mixins.py</code> and seven other places:</p>
<pre><code>index_torch = bmg.edge_index[1].unsqueeze(1).repeat(1, H.shape[1])
M = torch.zeros(...).scatter_reduce_(0, index_torch, H, reduce="sum", include_self=False)</code></pre>
<p><code>.repeat</code> <b>materialises</b> that index. At CheMeleon's <code>d_h=2048</code> with 13,634 directed bonds, it allocates and writes a 223 MB <b>int64</b> tensor — on every message call, at every depth iteration. Since int64 is exactly twice fp32, <em>the index is twice the byte volume of the features it indexes</em>, at every <code>d_h</code>.</p>
<p>That's the version of the story I believed first, and it's the less interesting half. The bigger effect is <b>kernel eligibility</b>. PyTorch gates its fast GNN scatter paths on the index being stride-0 along the feature dimension:</p>
<ul>
<li><b>CPU</b>: <code>can_use_expanded_index_path()</code> in <code>TensorAdvancedIndexing.cpp</code> — the code is literally comment-headed <code>// fast paths for GNN usage</code> — requires <code>index_strides[0] == 1</code> and stride-0 elsewhere. When it fires you get a COO→CSR sort followed by an spmm-reduce: a structurally different and much better algorithm. The PR that added it measured <code>scatter_add_</code> going from 37.8 s to 6.0 s.</li>
<li><b>CUDA</b>: <code>fast_scatter_kernel_eligible&lt;16&gt;()</code> requires stride-0 on the feature dim plus 16-byte alignment, routing to <code>tma_scatter_kernel_launch</code> on sm_90+.</li>
</ul>
<p><code>.repeat</code> fails that test, so Chemprop is disqualified from both. This is a Chemprop bug, not a PyTorch limitation — PyG has shipped the correct form for years.</p>
<p>There is a second waste in the same line. <code>include_self=False</code> calls <code>scatter_reduce_exclude_self_helper()</code>, which performs <b>an entire extra scatter traversal</b> writing the identity element — to accomplish what <code>torch.zeros()</code> already did. Into a fresh zero buffer it is mathematically redundant. Measured in isolation at <code>d_h=2048</code>: <b>50.3 ms with <code>include_self=False</code> versus 24.7 ms with <code>include_self=True</code>.</b></p>
<p>Both problems disappear with one substitution: <b><code>index_add_</code> with a 1-D index.</b> It takes the index natively, so materialising one is impossible to write by accident.</p>
<h2>What it's worth</h2>
<p>Full forward, 500 molecules (6,635 atoms, 13,634 directed bonds), verified against an fp64 reference:</p>
<table>
<thead>
<tr>
<th>variant</th>
<th>MPS <code>d_h=300 d=3</code></th>
<th>MPS <code>d_h=2048 d=6</code></th>
<th>rel err vs fp64</th>
</tr>
</thead>
<tbody>
<tr>
<td>stock (<code>.repeat</code>)</td>
<td>24.54 ms — 1.00×</td>
<td>654.6 ms — 1.00×</td>
<td>5.7e-7 / 7.3e-7</td>
</tr>
<tr>
<td><code>index_add_</code></td>
<td>12.62 ms — <b>1.95×</b></td>
<td>302.2 ms — <b>2.17×</b></td>
<td>5.7e-7 / 6.5e-7</td>
</tr>
<tr>
<td><b><code>index_add_</code> + <code>torch.compile(dynamic=True)</code></b></td>
<td><b>5.37 ms — 4.57×</b></td>
<td><b>178.1 ms — 3.68×</b></td>
<td>6.0e-7 / 6.7e-7</td>
</tr>
</tbody>
</table>
<p>On CPU the patch alone gives <b>2.15×</b> at the default size and 1.31× at CheMeleon dimensions.</p>
<p>The equivalence is better than "close enough": <code>index_add_</code> is <b>bitwise identical</b> to the current output on CPU at both model sizes, including the empty-group edge case in <code>agg.py</code> (a group with no members stays zero under both forms). On MPS the variants differ by ~3e-6, but that's fp32 reduction-order noise — MPS scatter is not bitwise reproducible in <em>any</em> variant, which is worth knowing independently.</p>
<p>The pattern turned out to be far more widespread than I first thought. Nine sites across five files: <code>mixins.py</code> ×2, <code>base.py</code>, <code>mol_atom_bond.py</code>, <code>agg.py</code> ×3 (<code>MeanAggregation</code>, <code>SumAggregation</code>, <code>AttentiveAggregation</code>), and <code>ffn.py</code> ×2 in the constrained-prediction path.</p>
<h2>The fix that looks right</h2>
<p>The naive repair is <code>.expand</code> instead of <code>.repeat</code> — a zero-copy view, same semantics, one word changed. Index construction goes from 14.477 ms to 0.002 ms, a factor of seven thousand.</p>
<p>It makes the large model <b>slower</b>:</p>
<table>
<thead>
<tr>
<th></th>
<th>CPU <code>d_h=300 d=3</code></th>
<th>CPU <code>d_h=2048 d=6</code></th>
</tr>
</thead>
<tbody>
<tr>
<td><code>.repeat</code></td>
<td>91.7 ms</td>
<td>1279.9 ms</td>
</tr>
<tr>
<td><code>.expand</code></td>
<td>61.1 ms (1.50×)</td>
<td><b>1459.9 ms (0.88×)</b></td>
</tr>
<tr>
<td><code>index_add_</code></td>
<td><b>42.5 ms (2.16×)</b></td>
<td><b>1094.1 ms (1.17×)</b></td>
</tr>
</tbody>
</table>
<p>A contiguous materialised index gives <code>scatter_reduce_</code> a better memory access pattern than a broadcast view does, and at <code>d_h=2048</code> that outweighs the 14 ms you saved building it. The cheapest-looking fix regresses the model you most wanted to speed up.</p>
<p><b>Here I need to correct myself.</b> I also warned that <code>.expand</code> was a <em>correctness</em> hazard, citing pytorch#203078 — an open silent wrong-answer bug for indices with strides <code>(1,0)</code> where <code>self.size(1) &gt; index.size(1)</code>. On closer inspection that trigger is <b>structurally unreachable</b> in Chemprop's <code>message()</code>, because the scatter target and the expanded index both have width <code>d_h</code>, so the sizes always match. The bug is real and worth knowing about if you write this pattern elsewhere, but it does not fire here. <code>.expand</code> fails on performance grounds alone, which is sufficient — I just had the second reason wrong.</p>
<h2>The flag</h2>
<p><code>torch.compile(dynamic=True)</code> roughly doubles the patch's win again, and both of my predictions about it were wrong.</p>
<p>I expected a recompile per distinct <code>(n_atoms, n_bonds)</code> shape, since molecular batches vary. With three distinct shape pairs I measured <b>two graph compilations, not three</b> — torch 2.11's <code>automatic_dynamic_shapes</code> specialises once and then goes dynamic on its own.</p>
<p>I also expected <code>dynamic=True</code> to give back most of the fusion win, which is the usual trade. It gives back <b>nothing</b>: 2.16× with <code>dynamic=True</code> against 2.15× for the default and 2.02× for <code>mode="reduce-overhead"</code>, with zero recompiles and a single graph. So the configuration with the best shape behaviour is also the fastest.</p>
<p>Numerics were checked against eager on every compiled variant — max relative difference 1.2e-6, no mismatches. That check was not optional: pytorch#201455 reports a <code>torch.compile</code> + MPS bug where a reduction fusing with <code>index_add</code> produced results off by <b>exactly 64×</b>, on the pattern "average per-atom channels, then <code>index_add</code> atoms into molecules" — structurally Chemprop's <code>MeanAggregation</code>. It did not reproduce on 2.11 (the named versions are 2.14.x), but a compiled speedup without a correctness check would have been worthless.</p>
<h2>Why I kept calling this memory-bound, and why that was wrong</h2>
<p>Three times in this project I described the message-passing loop as memory-bandwidth-bound. The roofline says otherwise, and the correction is more interesting than the error.</p>
<p>Scaling <code>d_h</code> from 300 to 2048 (6.83×), the <code>W_h</code> GEMM time scales <b>50.95×</b> on CPU — almost exactly the 46.6× that pure FLOP-bound behaviour predicts — running at <b>637–969 GFLOP/s</b> against a measured machine peak around 830. The GEMM is <em>compute-bound</em>, with arithmetic intensity of 476 FLOP/byte at <code>d_h=2048</code>.</p>
<p>The message step scales 6.38× (byte-bound predicts 6.83×), so it is clearly the bandwidth-ish half. But it achieves only <b>2.9–8.1 GB/s on CPU and 15–45 GB/s on MPS</b> — nowhere near memory bandwidth. It is <b>latency- and gather-bound</b>, not bandwidth-bound. The distinction matters because it changes what fixes help: reducing bytes moved is worth less than reducing the number of irregular accesses and kernel launches.</p>
<p>Which is consistent with a wider signal. A Chemprop maintainer notes in discussion #1019 that low GPU utilisation is expected because "the number of add operations for each batch of graphs is inconsistent between batches"; <code>pyg_chemprop</code> measured 15 s → 7 s per epoch against v1; TorchMD-Net 2.0 got 2–10× from CUDA graphs alone on molecules under 300 atoms. Small sparse graphs are an overhead-bound regime, and <code>torch.compile</code> beating a 2× traffic reduction is exactly what that predicts.</p>
<p>One corollary worth stating because it sinks an obvious idea: <b>low precision does nothing for the scatter on MPS.</b> <code>index_add_</code> at <code>d_h=2048</code> measures 25.53 ms in fp32, 26.01 in bf16, 26.64 in fp16 — slightly <em>slower</em>. It takes the compare-and-swap path, since the upcast only triggers at <code>indices/size ≥ 16</code> and molecules sit at 2.05. Halving the dtype halves nothing. Low precision only starts paying once the scatter is gone.</p>
<h2>Two more silent-wrong-answer bugs, found the hard way</h2>
<p>Both are new, neither is #203078, and both cost real implementation work:</p>
<ol>
<li><b><code>torch.index_select(..., out=&lt;view with nonzero storage offset&gt;)</code> is silently wrong on MPS, torch 2.11.</b> The offset is ignored. Measured <b>99% relative error</b> on the real message step. Offset 0 works; offset ≥ 1 fails; CPU is fine; <code>index_copy_</code> and <code>view.copy_</code> are fine. This was the <em>fastest</em> formulation of the next post's kernel — 5.37 ms versus 19.18 ms for the safe form, a 3.57× difference — and it had to be abandoned.</li>
<li><b><code>index_copy_</code> is ~200× slower than contiguous slice writes on MPS</b>: 295.5 ms versus 1.41 ms at <code>d_h=300</code>; 2006 ms versus 4.69 ms at <code>d_h=2048</code>.</li>
</ol>
<p>The general lesson, which I'd now apply reflexively: on a less-travelled backend, verify numerics against a reference <em>before</em> you believe a timing. Two of the four fastest formulations I tried were silently incorrect.</p>
<h2>Measurement hygiene</h2>
<p>This machine ran at load average 85–110 on 10 cores from unrelated processes for the whole session. All CPU numbers come from interleaved round-robin races — every variant timed once per round, minimum over 7–21 rounds — so <b>ratios are sound but CPU absolutes drift by about 2×</b>. MPS numbers were stable to under 10% spread. I'd treat the MPS table as the reliable one.</p>
<p>One claim I could not verify: that <code>index_add_</code> lowering to ONNX <code>ScatterND</code> avoids a silent CPU fallback that <code>scatter_reduce_</code>'s <code>ScatterElements(reduction="add")</code> triggers on ORT's MLX execution provider. There's no <code>onnxruntime</code> in this environment and I wasn't willing to install into the system Python to find out.</p>
<h2>What to ship</h2>
<p>Patch 1 plus <code>torch.compile(dynamic=True)</code>. That's 4.57× at the default model size on MPS, with numerics verified against fp64 and against eager, no new dependencies, and no export risk if you keep an uncompiled path. The patch is in <code>patches/</code> and applies cleanly.</p>
<p>The next post is about a better kernel than patch 1 — one that is algebraically exact, strictly more accurate in bf16, and which I am nonetheless not recommending yet.</p>
<h2>Reproducing</h2>
<pre><code>python scripts/bench_scatter.py   # isolated scatter, all variants
python scripts/bench_fwd.py       # end-to-end, both devices and sizes
python scripts/p11.py             # torch.compile recompiles and numerics
python scripts/p5_roofline.py     # the compute-bound / latency-bound split</code></pre>
