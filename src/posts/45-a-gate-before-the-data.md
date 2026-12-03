---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-02",
 "title": "A label-free gate, and it refuted two of my own predictions on the first run",
 "slug": "a-gate-before-the-data",
 "order": 45,
 "read_minutes": 7,
 "thread": "abfp",
 "icon": "a-gate-before-the-data",
 "hero": "fig/p45_additivity.json",
 "description": "Before any antibody fitness data, a harness that asks whether a representation can even see a point mutation: collision rate, resolution ratio and additivity. It immediately killed my collision-engineering plan — folded k-mer hashes are additive at 128 bits — and showed my own region-pooled fingerprint averaging a third of each mutation away.",
 "dek_html": "Before any antibody fitness data, a harness that asks whether a representation can even see a point mutation: collision rate, resolution ratio and additivity. It immediately killed my collision-engineering plan — folded k-mer hashes are additive at 128 bits — and showed my own region-pooled fingerprint averaging a third of each mutation away.",
 "blurb": "Before any fitness data, a harness that asks whether a representation can even see a point mutation. It killed my collision-engineering plan and showed my own region-pooled fingerprint averaging a third of each mutation away."
}
---
<p>An antibody fingerprint has an easier job than a molecular one in some ways and a much harder one in others. The sequences in an assay are nearly identical — one residue apart, often — and the property can change by orders of magnitude. So the first question is not "does it predict" but something cruder: <b>when one residue changes, does the vector move?</b></p>
<p>That question has no labels in it. It can be asked of any representation, on any antibody, before a single fitness value is loaded. So I built the harness that asks it first, and ran every representation through it as a gate.</p>
<h2>What the fingerprint is</h2>
<p>abfp is region-aware. An antibody is not a bag of residues: it is framework and CDR loops under IMGT numbering, and almost everything a developability model cares about is region-local — germline deviation per region, per-region net charge and pI, liability motifs (NG/NS deamidation, DG/DP isomerisation, N-glycosylation sequons, free cysteine, exposed Met and Trp), CDR3 length on its own because it is often the single most predictive scalar in the whole descriptor set.</p>
<p>Blocks of those per-region features are aggregated into a fixed-length vector, in three input tiers — sequence only, sequence plus structure, structure — with a strict mode that refuses to silently substitute a placeholder when a structure-derived channel is unavailable. There are two modes: <b>absolute</b>, the fingerprint of a sequence, and <b>delta</b>, the difference from a reference sequence, which is what a mutational series actually needs.</p>
<h2>Three label-free measurements</h2>
<ul>
<li><b>Collision rate.</b> What fraction of single mutants land on exactly the wild type's vector? If the representation cannot tell a variant from its parent, no model downstream can.</li>
<li><b>Resolution ratio.</b> How far apart are mutants relative to the spread of the space — a scale-free version of "is there room in here".</li>
<li><b>Additivity.</b> On a construction where mutations genuinely add, does the distance for one mutation scale the way an additive space demands, against a 1/√k reference? Below 1.0 means the representation is averaging part of each mutation away.</li>
</ul>
<p>Run on trastuzumab's VH with 250 single mutants, no labels anywhere:</p>
<figure class="rxf" data-rxfig="fig/p45_additivity.json"><figcaption>Figure 1. Additivity for eight representations on 250 single mutants of trastuzumab VH. 1.0 is fully additive; below 1.0 the representation is losing part of each mutation. The length-only control is there to prove the measurement can fail — every mutant collides with the wild type, and it scores zero.</figcaption></figure>
<h2>Refutation one: folded hashes are not blind to point mutations</h2>
<p>I had pitched a whole programme of collision engineering, on the strength of an intuition imported from small molecules: fold a hash down far enough and single mutations get crushed together, so you should design the fold deliberately. The harness says no. Folded 3-mer hashes come out at additivity <b>1.031</b> at 128 bits and <b>1.019</b> at 1024, with a <b>zero</b> collision rate at both widths.</p>
<p>The reason is a counting argument I should have done before proposing the programme. A 120-residue chain produces about 118 3-mer tokens. A drug-like molecule produces orders of magnitude more substructures per bit of fingerprint. Protein sequence space is sparse against the fold in a way small-molecule substructure space is not, so the small-molecule collision intuition simply does not transfer. The collision-engineering idea needs a different justification than discriminability, or it needs dropping.</p>
<h2>Refutation two: my own fingerprint is sub-additive at 0.65</h2>
<p>The full sequence-tier fingerprint scores <b>0.653</b>. Region-mean aggregation averages away about a third of a single mutation's displacement — one residue changes, the region mean barely moves, the vector barely moves. Delta mode recovers part of it, to <b>0.753</b>, and not all.</p>
<p>This is the exact failure mode I had warned about two messages earlier in the design discussion, and then walked straight into when I wrote the aggregation. The number is now pinned by a test, so any fix has to move it rather than argue with it.</p>
<p>And note what it means for the comparison: one-hot encoding, the dumbest possible representation, scores <b>0.886</b> — better than anything in the package. That is a warning sign three posts before the benchmark confirms it.</p>
<h2>Why a gate, and not just a benchmark</h2>
<p>Every one of these numbers is label-free. None of them required an assay, a split, a model, or a single fitness measurement, and the whole table runs in seconds on one antibody. Yet it caught two false beliefs of mine on its first execution, one of which would have sent me off building a collision-engineering machine for a problem that does not exist.</p>
<p>The general version: if your representation has a property it needs in order for the downstream task to be possible at all, measure that property directly, before the task. A benchmark score mixes representation, model, split and noise into one number, and a number like 0.653 — "a third of every mutation is being averaged away" — can hide inside it indefinitely.</p>
<p>The next post is about the one cause of that 0.653 I was able to establish, and the two plausible causes that turned out to be wrong.</p>
