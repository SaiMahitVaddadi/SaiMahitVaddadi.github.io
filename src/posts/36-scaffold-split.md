---
{
 "series": "Caching and quantizing Chemprop",
 "status": "draft",
 "date": "2026-11-08",
 "title": "Half of FreeSolv shares one \"scaffold\", and it is the empty string",
 "slug": "scaffold-split",
 "order": 36,
 "read_minutes": 5,
 "thread": "gnn-perf",
 "icon": "scaffold-split",
 "description": "Scaffold splitting is the field's standard answer to \"is my model learning chemistry or memorising neighbours.\" You group molecules by Bemis-Murcko scaffold, put whole groups on one side of the split, and report the result as a harder, more honest number than a random split.",
 "dek_html": "Scaffold splitting is the field&#x27;s standard answer to &quot;is my model learning chemistry or memorising neighbours.&quot; You group molecules by Bemis-Murcko scaffold, put whole groups on one side of the split, and report the result as a harder, more honest number than a random split.",
 "blurb": "Scaffold splitting is the field's standard answer to \"is my model learning chemistry or memorising neighbours.\" You group molecules by Bemis-Murcko scaffold, put whole groups on one side of the split, and report the result as a harder, more honest number than a random split."
}
---
<p>Scaffold splitting is the field's standard answer to "is my model learning chemistry or memorising neighbours." You group molecules by Bemis-Murcko scaffold, put whole groups on one side of the split, and report the result as a harder, more honest number than a random split.</p>
<p>I went to measure how much harder. The answer is: much less than advertised, for a reason sitting in plain sight.</p>
<h2>Every acyclic molecule has the same scaffold, and that scaffold is <code>""</code></h2>
<p>A Bemis-Murcko scaffold is what remains after you strip side chains, keeping ring systems and the linkers between them. For a molecule with no rings, nothing remains. RDKit returns the empty string.</p>
<p>So <b>every acyclic molecule in a dataset lands in a single scaffold group.</b> Measured on three standard sets:</p>
<table>
<thead>
<tr>
<th>dataset</th>
<th>molecules</th>
<th>unique scaffolds</th>
<th>mol/scaffold</th>
<th>empty-scaffold group</th>
<th>largest group</th>
</tr>
</thead>
<tbody>
<tr>
<td>ESOL</td>
<td>1,128</td>
<td>269</td>
<td>4.19</td>
<td><b>317 (28.1%)</b></td>
<td>317 (28.1%)</td>
</tr>
<tr>
<td>FreeSolv</td>
<td>642</td>
<td>63</td>
<td>10.19</td>
<td><b>320 (49.8%)</b></td>
<td>320 (49.8%)</td>
</tr>
<tr>
<td>Lipophilicity</td>
<td>4,200</td>
<td>2,408</td>
<td>1.74</td>
<td>5 (0.1%)</td>
<td>76 (1.8%)</td>
</tr>
</tbody>
</table>
<p><b>Half of FreeSolv is one scaffold group.</b> On ESOL it's 28%, and in both cases the empty-string group is the <em>largest</em> group in the dataset. Scaffold splitters typically assign the largest groups to the training set first, to hit the target ratio — which means on these two datasets every acyclic molecule is structurally guaranteed to be in train and never in test. Your test set is all-cyclic by construction, and your reported generalisation is specifically generalisation to ring-containing chemistry.</p>
<p>Lipophilicity shows the opposite failure, and it's the more general one.</p>
<h2>At 1.74 molecules per scaffold, a scaffold split <em>is</em> a random split</h2>
<p>Lipophilicity has 2,408 scaffolds for 4,200 molecules. Most groups are singletons. Grouping by a key that is nearly unique per item and then partitioning the groups is, to a first approximation, partitioning the items at random.</p>
<p>That is exactly what the measurement literature finds. Fooladi et al. (JCIM 2025) ran 14 models across 8 datasets and 10 splitting strategies and report median train-test Tanimoto distance of <b>0.577 for random, 0.610 for scaffold, 0.614 for generic scaffold</b> — against <b>0.705–0.714</b> for UMAP or Lo-Hi clustering splits. A scaffold split moves the distance by 0.03; a clustering split moves it by 0.13. Their stated mechanism is the same number I measured: "on average, there are only 1.93 molecules per scaffold... this low scaffold-to-molecule ratio means that most scaffolds contain very few molecules, increasing the probability that structurally similar molecules land on opposite sides of the split."</p>
<p>The summary statistic is the one to remember: in-distribution and out-of-distribution performance correlate at <b>r ≈ 0.9 under scaffold splitting</b> and <b>r ≈ 0.4 under clustering</b>. A scaffold split tells you almost nothing a random split didn't.</p>
<p>And leakage survives it directly. Steshin (NeurIPS 2023 D&amp;B) measured the fraction of test molecules with a training neighbour at ECFP4 Tanimoto &gt; 0.4: <b>MoleculeNet HIV, under HIV's own recommended scaffold split, is 56%.</b> TDC's CYP2D6_Veith scaffold split is 78%. QM9 is 0.99, QM8 0.98, MUV 0.96. Zero scaffold sharing and near-total neighbour leakage are perfectly compatible, because scaffold identity is not similarity.</p>
<h2>The convention isn't the benchmark's recommendation</h2>
<p>Here's the part that surprised me most. <b>MoleculeNet prescribed <em>random</em> splitting, not scaffold splitting, for ESOL, FreeSolv, Lipophilicity, SIDER, ClinTox and Tox21.</b> Scaffold splitting became the default through convention and through downstream libraries' defaults, not because the benchmark asked for it. So a large fraction of published comparisons are using a split the benchmark didn't specify, which is weaker than it looks, on datasets where a quarter to a half of the molecules can't appear in the test set at all.</p>
<h2>And "scaffold split" is not one thing</h2>
<p>This is the part I could not finish verifying, and I'd rather flag it than publish it as settled.</p>
<p>A companion analysis compared the test sets produced by three implementations — <code>astartes</code> (which Chemprop v2 uses), Chemprop v1's own, and DeepChem's — and reports <b>Jaccard overlap between 0.012 and 0.29</b>. Two implementations of the same documented concept, agreeing on as little as 1% of which molecules are in the test set. It also reports Chemprop v2 with a different seed differing from itself about as much as it differs from DeepChem, and 1.5–6% near-duplicates remaining under all three despite zero scaffold sharing, with no consistent ordering between them.</p>
<p><b>Those numbers come from re-implementations read out of upstream source, because <code>chemprop</code> and <code>astartes</code> don't import in the environment where they were measured.</b> They are plausible — the implementations differ in whether they use generic scaffolds, how they break ties, whether they sort groups by size, and how they handle the empty-scaffold group — but they are not verified, and I'm not going to assert them until they've been re-derived against real installs of all three libraries plus DeepChem. The empty-scaffold and molecules-per-scaffold numbers in the tables above <em>are</em> mine, measured directly with RDKit.</p>
<p>If it holds up, the implication is uncomfortable: "we used a scaffold split" does not identify an experiment, and two papers reporting scaffold-split numbers on the same dataset may not be comparable.</p>
<h2>What to do instead</h2>
<ul>
<li><b>Report molecules-per-scaffold and the empty-scaffold fraction</b> alongside any scaffold-split result. They take one line of RDKit and they tell a reader immediately whether your split is a real shift (Lipophilicity: no) or has a structural hole in it (FreeSolv: yes, half the dataset).</li>
<li><b>Use a clustering split when you want a shift.</b> UMAP or Butina on ECFP4 moves the distance ~4× further and drops the ID/OOD correlation from 0.9 to 0.4. Chemprop exposes <code>KMEANS</code> and <code>KENNARD_STONE</code> splitter keys already.</li>
<li><b>Name the implementation and the seed</b>, not just "scaffold split."</li>
<li><b>Quote the leakage number.</b> Fraction of test molecules with a training neighbour above a Tanimoto threshold is one line of RDKit and it's the number that actually describes the difficulty of your split.</li>
</ul>
<h2>Why this matters for the rest of this series</h2>
<p>I have been quoting "median 2.89× cache speedup under scaffold shift" as my conservative number for seven posts. It isn't conservative. It's a mild-shift case, and the genuinely-novel-chemistry number is probably lower. I've corrected Part 2 to say so, and re-measuring hit rates under a clustering split is the obvious follow-up I haven't run.</p>
<p>The same caution applies to every quantization result in Part 5, where the noise floor was estimated across random and scaffold splits. The floor is real; whether it covers real distribution shift is now an open question rather than an assumption.</p>
<h2>Reproducing</h2>
<pre><code>python scripts/split_audit.py     # scaffold statistics; the cross-implementation
                                  # comparison needs chemprop + astartes + deepchem installed</code></pre>
