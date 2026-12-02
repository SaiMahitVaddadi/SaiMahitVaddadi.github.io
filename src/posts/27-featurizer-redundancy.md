---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-11-08",
 "title": "Your featurizer computes 102 distinct atom vectors 57,000 times",
 "slug": "featurizer-redundancy",
 "order": 27,
 "read_minutes": 5,
 "thread": "gnn-perf",
 "icon": "featurizer-redundancy",
 "description": "I was looking for somewhere to put a cache in Chemprop, and started by asking a question that seemed too simple to be interesting: across a real dataset, how many distinct atom feature vectors are there?",
 "dek_html": "I was looking for somewhere to put a cache in Chemprop, and started by asking a question that seemed too simple to be interesting: across a real dataset, how many distinct atom feature vectors are there?",
 "blurb": "I was looking for somewhere to put a cache in Chemprop, and started by asking a question that seemed too simple to be interesting: across a real dataset, how many distinct atom feature vectors are there?"
}
---
<p>I was looking for somewhere to put a cache in <a href="https://github.com/chemprop/chemprop">Chemprop</a>, and started by asking a question that seemed too simple to be interesting: across a real dataset, how many <em>distinct</em> atom feature vectors are there?</p>
<p>Chemprop's default atom featurizer produces a 72-dimensional multi-hot vector per atom — atomic number, degree, formal charge, chiral tag, hydrogen count, hybridization, aromaticity, mass. Bonds get 14 dimensions. These are computed one atom at a time, in Python, every time a molecule is featurized.</p>
<p>I pooled 2,727 molecules from Chemprop's own test data and counted:</p>
<ul>
<li><b>57,549 atoms → 102 distinct atom feature vectors</b></li>
<li><b>123,220 directed bonds → 17 distinct bond feature vectors</b></li>
</ul>
<p>So 99.82% of atom featurizer calls, and 99.99% of bond featurizer calls, recompute a vector that has already been computed. The bond feature space is small enough to enumerate exhaustively at import time.</p>
<p>That looks like a 576× win sitting in plain sight. It isn't, and the reason why is the actually useful part of this post.</p>
<h2>The cache that doesn't work</h2>
<p>The obvious fix is a lookup table. Key on the atom properties the featurizer reads, memoize the output vector, and you never compute the same multi-hot twice:</p>
<pre><code>def atom_key(a):
    return (a.GetAtomicNum(), a.GetTotalDegree(), a.GetFormalCharge(),
            int(a.GetChiralTag()), int(a.GetTotalNumHs()),
            int(a.GetHybridization()), a.GetIsAromatic())</code></pre>
<p>On a 500-molecule set this table saturates at <b>40 atom types and 14 bond types</b> — 12 KiB total. Every subsequent molecule is pure cache hits. I measured it against the real featurizer, verified the output is bit-identical, and got… <b>1.50×</b>.</p>
<p>The reason is visible as soon as you time the stages rather than the whole thing:</p>
<table>
<thead>
<tr>
<th></th>
<th>µs/mol</th>
<th>speedup</th>
</tr>
</thead>
<tbody>
<tr>
<td><code>SimpleMoleculeMolGraphFeaturizer</code></td>
<td>102.2</td>
<td>1.00×</td>
</tr>
<tr>
<td><code>MolFromSmiles</code> alone</td>
<td>31.6</td>
<td>—</td>
</tr>
<tr>
<td><b>RDKit property reads alone</b></td>
<td><b>55.7</b></td>
<td>1.84×</td>
</tr>
<tr>
<td>type-table cache, keys computed live</td>
<td>68.3</td>
<td>1.50×</td>
</tr>
</tbody>
</table>
<p><b>55% of featurization time is reading properties out of RDKit in Python.</b> Computing the multi-hot vector from those properties — the part a cache eliminates — is the minority of the cost. And you cannot cache your way past the property reads, because you need them to build the key. The lookup table is a cache whose key costs more than the value.</p>
<p>This is a general shape worth internalising: <em>redundancy in the output does not imply the output is where the time goes.</em> 99.8% of the work is duplicated and eliminating all of it buys 1.5×, because the duplicated work was never the bottleneck.</p>
<h2>The cache that does work</h2>
<p>If the property reads are the floor, the only way through is to stop doing them — which means caching at the level of the <em>molecule</em>, not the atom, and storing something you can rehydrate without touching RDKit at all.</p>
<p>Chemprop already has a molecule-level cache. <code>MolGraphCache</code> precomputes <code>MolGraph</code> objects and holds them in memory. But a <code>MolGraph</code> stores the fully expanded feature matrices: <code>V</code> of shape <code>(n_atoms, 72)</code> and <code>E</code> of shape <code>(2·n_bonds, 14)</code>, as floats. That's <b>7,530 bytes per molecule</b> for what is, information-theoretically, a short list of type indices and an edge list.</p>
<p>So store that instead. Per molecule, keep two small integer arrays — one atom-type ID per atom, one bond-type ID per bond — plus the edge list. Rehydrate with a NumPy fancy-index against the shared type tables:</p>
<pre><code>V = ATOM_TABLE[atom_ids]                      # (n_atoms, 72)
E = np.repeat(BOND_TABLE[bond_ids], 2, axis=0) # (2*n_bonds, 14)</code></pre>
<table>
<thead>
<tr>
<th></th>
<th>bytes/mol</th>
<th>vs <code>MolGraph</code></th>
</tr>
</thead>
<tbody>
<tr>
<td><code>MolGraph</code> as Chemprop stores it</td>
<td>7,530</td>
<td>1.00×</td>
</tr>
<tr>
<td>same, <code>E</code> as float32 + int32 indices</td>
<td>5,676</td>
<td>1.33× smaller</td>
</tr>
<tr>
<td><b>type-IDs + edge list</b> (+12 KiB shared tables)</td>
<td><b>217</b></td>
<td><b>34.7× smaller</b></td>
</tr>
</tbody>
</table>
<p>And rehydration is <b>4.4 µs/mol — 23.4× faster</b> than re-featurizing, verified bit-identical to the featurizer's output. One million molecules fits in about 217 MB, which is memory-mappable, so the cache can live on disk and survive across runs.</p>
<p>That last property — surviving across processes — is the one that matters, and it's worth being precise about what Chemprop does today, because I got this wrong in an earlier draft.</p>
<p>The dataset default is <code>cache = False</code> (<code>chemprop/data/datasets.py:220</code>), which selects <code>MolGraphCacheOnTheFly</code> and re-featurizes on every <code>__getitem__</code>. But the <b>CLI overrides it</b>: <code>chemprop/cli/train.py:2337</code> runs <code>if not args.no_cache:</code> and sets <code>train_dset.cache = True</code> and <code>val_dset.cache = True</code>. So if you train with <code>chemprop train</code>, your training and validation sets <em>are</em> cached in memory, and the per-epoch refeaturization I originally claimed does not happen.</p>
<p>Three narrower versions of the problem survive, and they're the ones this post is actually about:</p>
<ul>
<li><b>The Python API does not get the override.</b> Build a <code>MoleculeDataset</code> yourself and you re-featurize every epoch, silently. That puts it alongside two other known CLI-guards-it/API-doesn't gaps (issues #1382, #1383).</li>
<li><b>Test and prediction datasets are never cached</b> — only train and val get the override. Inference re-featurizes every time, which is precisely the path this whole series is about.</li>
<li><b><code>MolGraphCache</code> is in-process only.</b> No deduplication of repeated SMILES, no disk persistence. So a 100-trial hyperparameter sweep pays full featurization 100 times for identical inputs, and every cross-validation fold starts from zero. At 102 µs/mol that's ten seconds per pass over 100k molecules, repeated per trial.</li>
</ul>
<p>The type-ID representation fixes all three, because 217 B/mol is small enough to memory-map and cheap enough to rehydrate that persistence stops being a tradeoff.</p>
<h2>A one-word bug while we're here</h2>
<p>In <code>chemprop/featurizers/molgraph/molecule.py</code>:</p>
<pre><code>V = np.array([self.atom_featurizer(a) for a in mol.GetAtoms()], dtype=np.single)
E = np.empty((2 * n_bonds, self.bond_fdim))   # &lt;- no dtype</code></pre>
<p>NumPy's default is float64. So atom features are float32 and bond features are float64, in the same object, for data that is almost entirely multi-hot. <code>collate.py</code> casts <code>E</code> to float32 on the way into the batch anyway, so the only effects are double the bytes in every cached <code>MolGraph</code> and a wasted conversion per batch. Adding <code>dtype=np.single</code> is 1.33× cache memory for one word.</p>
<h2>What this doesn't fix</h2>
<p>Chemprop ships <code>CuikmolmakerMolGraphFeaturizer</code>, a C++ batched featurizer, and if you can use it you should — it attacks the same 55% floor from the other direction by getting the property reads out of Python entirely. The type-ID cache is complementary: it helps on <em>repeat</em> exposure to the same molecules (epochs, sweeps, cross-validation, re-scoring a library), where even a fast featurizer is doing work it has already done.</p>
<p>None of this touches the model. The next post is about the message-passing loop, where the redundancy turns out to be exact and cacheable in a much stronger sense — a D-MPNN's hidden state is a pure function of a non-backtracking walk tree, which makes a Weisfeiler-Lehman hash a sound cache key rather than an approximation.</p>
<h2>Reproducing</h2>
<pre><code>python scripts/env_cache_study.py     # redundancy counts
python scripts/bench4.py              # the stage breakdown and storage comparison</code></pre>
<p>Measured on Apple Silicon, PyTorch 2.11, RDKit 2025.09.3. Numbers here are from pooled Chemprop test data (2,727 molecules, mean 21.1 heavy atoms); the stage breakdown uses the 500-molecule ESOL set (mean 13.3 heavy atoms), which is why its type table saturates at 40 rather than 102.</p>
