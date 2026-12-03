---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-02",
 "title": "Three suspects for sub-additivity, and only one of them did it",
 "slug": "what-makes-a-space-sub-additive",
 "order": 46,
 "read_minutes": 6,
 "thread": "abfp",
 "icon": "what-makes-a-space-sub-additive",
 "description": "Pooling width doesn't cause sub-additivity — the exponent is invariant to it. Arithmetic-mean distance only fakes it, as an artifact of the statistic. Truncating a reduction below the intrinsic dimension genuinely does it: additivity falls from 0.88 to 0.52 while the collision count stays at exactly zero throughout.",
 "dek_html": "Pooling width doesn't cause sub-additivity — the exponent is invariant to it. Arithmetic-mean distance only fakes it, as an artifact of the statistic. Truncating a reduction below the intrinsic dimension genuinely does it: additivity falls from 0.88 to 0.52 while the collision count stays at exactly zero throughout.",
 "blurb": "Pooling width doesn't cause sub-additivity. Arithmetic-mean distance only fakes it. Under-dimensioning genuinely does it — and the collision count stays at exactly zero while it happens."
}
---
<p>The previous post left a number that needed explaining: the region-pooled fingerprint loses about a third of each point mutation. The obvious response is to guess the cause and fix it. I had three candidate causes, and two of them were wrong in ways worth writing down, because both are the kind of wrong that survives if you only ever measure the end-to-end score.</p>
<h2>Suspect 1: pooling width. Acquitted</h2>
<p>The intuitive story is that region-mean aggregation dilutes a mutation in proportion to how many residues share its bin — a 30-residue framework region swallows one substitution more thoroughly than a 6-residue loop. If that were the mechanism, changing the bin width should change the additivity.</p>
<p>So I made the granularity a knob (<code>bins_per_region</code>) and swept it. The additivity exponent is <b>invariant</b> to it. Finer bins do change what the fingerprint represents, and they do not change how much of a mutation survives aggregation. The dilution story is appealing and it is not what is happening.</p>
<h2>Suspect 2: the distance statistic. Acquitted, and it was faking evidence</h2>
<p>The second candidate turned out to be an artifact in my own measurement rather than a property of any representation. Summarising a set of pairwise distances with an arithmetic mean produces a sub-additive-looking exponent on constructions that are additive by definition — the statistic manufactures the effect.</p>
<p>This one is worth dwelling on, because for a while it was <em>supporting evidence</em> for a conclusion I wanted. A measurement that produces the result you expect on a case where you know the answer is the only way to catch this, which is why the harness carries references whose answers are known in advance. An additive construction that measures as sub-additive is a broken instrument, not a discovery.</p>
<h2>Suspect 3: under-dimensioning. Convicted</h2>
<p>The real cause is dimensional. Take an additive construction, reduce it with PCA, and truncate below its intrinsic dimension. Additivity falls monotonically as components are removed — <b>0.88</b> at twenty components down to <b>0.52</b> at one — and it falls because a mutation's displacement is being projected onto a subspace too small to hold it. Part of every mutation is pushed into the discarded directions and vanishes.</p>
<p>The detail that makes this worth a post is what the other diagnostics do while it happens:</p>
<p><b>The collision rate stays at exactly zero the whole way down.</b> Not low — zero, at every number of components. The coordinates are continuous, so no two mutants ever land on precisely the same point, and a collision count has nothing to report. A representation can be quietly destroying a third, or half, of every mutation's signal while scoring perfectly on the diagnostic most people would reach for first.</p>
<p>That is the transferable finding. Collision counting is the standard way to ask whether a representation can distinguish things, and it is the right question for a <em>discrete</em> space — hashed fingerprints, folded bit vectors, tokenised anything. In a continuous space it answers nothing, and you need a magnitude-sensitive measurement instead. Additivity is one; there are others; the requirement is that it be sensitive to how far things move, not just to whether they coincide.</p>
<h2>What it means for the fingerprint</h2>
<p>The diagnosis says the region-pooled fingerprint is under-dimensioned for the job: 299 dimensions carrying a 120-residue mutational space, with the pooling fixing which directions survive. Delta mode helps because it removes the common component and spends the available dimensions on the difference, which is the thing being predicted — 0.653 to 0.753 — but it cannot create directions that the aggregation never kept.</p>
<p>The honest fix is more dimensions before pooling, not cleverer pooling. I did not get to test that, because by the time the diagnosis was finished the real data had arrived and made the question academic. That is the next post.</p>
<h2>The pattern across all three</h2>
<p>Two of the three suspects were eliminated by measuring the thing they predicted rather than by reasoning about them, and the only one that survived had a signature no one would have looked for — a diagnostic that stays perfect while the property it is standing in for degrades. The cost of the whole investigation was a few hours against a construction whose answer I already knew. The cost of skipping it would have been a redesign of the pooling, which was innocent.</p>
