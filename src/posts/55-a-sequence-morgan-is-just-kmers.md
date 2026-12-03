---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-03",
 "title": "A Morgan fingerprint on a sequence is just k-mers",
 "slug": "a-sequence-morgan-is-just-kmers",
 "order": 55,
 "read_minutes": 6,
 "thread": "abfp",
 "icon": "a-sequence-morgan-is-just-kmers",
 "description": "A bare sequence is a path graph, so a radius-r Morgan neighbourhood is exactly a (2r+1)-mer and the whole algorithm collapses to gapped k-mer counting. The machinery only earns its place once the graph has non-chain edges — contacts, disulfides, hydrogen bonds — which is where the design actually starts.",
 "dek_html": "A bare sequence is a path graph, so a radius-r Morgan neighbourhood is exactly a (2r+1)-mer and the whole algorithm collapses to gapped k-mer counting. The machinery only earns its place once the graph has non-chain edges — contacts, disulfides, hydrogen bonds — which is where the design actually starts.",
 "blurb": "A bare sequence is a path graph, so a radius-r Morgan neighbourhood is exactly a (2r+1)-mer. The algorithm only earns its place once the graph has non-chain edges."
}
---
<p>This post and the next are design, not results. The fingerprint in the rest of this series is the sequence tier; the structure tiers are a deliberate <code>NotImplementedError</code> in the repo, and everything below is the reasoning for what goes behind it. I'd rather write the reasoning down before the experiment than present a plan as a finding.</p>
<p>The starting idea was the obvious transplant: ECFP works on molecular graphs, a protein is a graph, so run Morgan on a protein. It degenerates, and the way it degenerates tells you what the real design has to be.</p>
<h2>The degeneracy</h2>
<p>Morgan's algorithm hashes each node with its neighbours, then repeats. What a radius-<i>r</i> neighbourhood contains depends entirely on the graph's connectivity.</p>
<p>A bare sequence is a <b>path graph</b>: every residue has two neighbours, the one before and the one after. So the radius-<i>r</i> neighbourhood of a residue is the window of residues from <i>r</i> before to <i>r</i> after — a contiguous <b>(2<i>r</i>+1)-mer</b>, and nothing else. Running Morgan on it produces hashed k-mers with extra steps. You have reinvented gapped k-mer counting, and the iterative hashing has bought you precisely nothing.</p>
<p>It is still a legitimate cheap baseline, and worth building as one, with a twist that costs nothing: hash k-mers with <b>residue-property bucketing</b> rather than residue identity. A five-letter alphabet (hydrophobic, polar, charged ±, special) folds twenty residues into five, which cuts sparsity hard and makes the counts meaningful on the few hundred residues an antibody actually has. The <a href="../a-gate-before-the-data/">label-free gate</a> already measured these: folded 3-mer hashes come out fully additive, so they see point mutations perfectly well.</p>
<h2>Where the machinery starts paying</h2>
<p>Morgan earns its keep when the graph has edges the chain doesn't give you:</p>
<ul>
<li><b>Residue contact edges</b> — a Cβ–Cβ cutoff around 8 Å, from a structure or a predicted contact map.</li>
<li><b>Disulfides</b>, which are chemistry rather than proximity.</li>
<li><b>Hydrogen-bond networks</b>, which carry the secondary structure without you having to label it.</li>
</ul>
<p>Now a radius-2 neighbourhood can contain residues that are 60 positions apart in sequence and adjacent in space, and the hash of that neighbourhood is something a k-mer count cannot express. That is the first point in the design where the algorithm is doing work.</p>
<h2>What you get without training anything</h2>
<p>Once there is a contact graph, whole-graph embeddings become available that need no model at all. <b>FGSD</b> and <b>NetLSD</b> are spectral — they read the Laplacian spectrum — so they are permutation-invariant by construction and have no parameters to fit. <a href="https://karateclub.readthedocs.io/">Karate Club</a> has them, along with Graph2Vec, and they run in minutes on a set this size.</p>
<p>Permutation invariance by construction matters more than it sounds. The <a href="../a-gate-before-the-data/">first thing the gate checks</a> is whether a representation survives relabelling, because a representation that doesn't is reading file order. A spectral embedding cannot fail that test; it is a property of the spectrum, not of the numbering.</p>
<h2>For antibodies, the loops are the only unknown</h2>
<p>A general protein needs its contact graph predicted. An antibody mostly doesn't, and that asymmetry is the one real advantage of the domain:</p>
<ul>
<li><b>The framework is conserved.</b> You are not guessing at long-range contacts across an unknown fold; you are guessing at six loops.</li>
<li><b>Chothia canonical classes</b> cover L1–L3, H1 and H2 from sequence alone — length plus a few key residues. H3 has the kinked-versus-extended base rules, also sequence-only.</li>
</ul>
<p>So the honest statement is that an antibody's graph is largely determined by its numbering scheme, and the uncertain part is CDR-H3. A fingerprint that pretends otherwise is claiming precision it doesn't have; one that treats H3 separately is being accurate about where the uncertainty lives.</p>
<h2>The features that are free, and region-local</h2>
<p>Everything below is intrinsic — computable from sequence plus a germline reference, no structure, no model:</p>
<ul>
<li><b>Germline deviation.</b> Align to the nearest IMGT germline, count and locate the somatic mutations <em>per region</em>. Developability and immunogenicity signal, for the cost of an alignment.</li>
<li><b>Liability flags as node features.</b> NG/NS deamidation, DG/DP isomerisation, N-glycosylation sequons, free cysteine, exposed methionine and tryptophan. All regex, all standard CMC flags.</li>
<li><b>Charge topology.</b> Per-region net charge, theoretical pI, and heavy-versus-light CDR charge asymmetry — the patch-charge story behind polyreactivity and fast clearance.</li>
<li><b>CDR3 length</b>, kept as its own scalar. It is often the single most predictive number in the whole descriptor set, and burying it in an aggregate is how you lose it.</li>
</ul>
<p>That last point is the one the rest of this series learned the hard way: <a href="../what-makes-a-space-sub-additive/">region-mean aggregation averages away about a third of a point mutation</a>. A scalar that predicts on its own should not be pooled with anything.</p>
<p>The next post is the part of the design I think is genuinely new, and the part I'd want measured before believing: what happens when the hash key is a spatial shell <em>and</em> a sequence distance at the same time.</p>
