---
{
 "title": "Can your reaction fingerprint tell two reactions apart?",
 "slug": "can-your-fingerprint-tell-reactions-apart",
 "order": 18,
 "date": "2026-12-01",
 "read_minutes": 2,
 "thread": "space",
 "icon": "can-your-fingerprint-tell-reactions-apart",
 "hero": "fig/p18_uniqueness.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "On 196 distinct OH + R–H abstractions, centre-rooted fingerprints gave a unique vector to at most 28% of reactions and every-atom ones to 71% (the rest were stereoisomers). Folding to 2,048 bits put 74% of features in shared slots and barely moved similarities.",
 "dek_html": "On 196 distinct OH + R–H abstractions, centre-rooted fingerprints gave a unique vector to at most 28% of reactions and every-atom ones to 71% (the rest were stereoisomers). Folding to 2,048 bits put 74% of features in shared slots and barely moved similarities.",
 "blurb": "On 196 distinct OH + R–H abstractions, centre-rooted fingerprints gave a unique vector to at most 28% of reactions and every-atom ones to 71% (the rest were stereoisomers). Folding to 2,048 bits put 74% of features in shared slots and barely moved similarities."
}
---
<p>Two questions I should have asked before clustering reactions on any fingerprint. Do different reactions get different fingerprints? And when the features are folded into a fixed number of bits, how much does sharing a bit cost? I measured both in the Reaction Splitting Lab (an interactive page I built alongside the reaction-aware splitting lesson; it isn't public yet), on a synthetic subset of 196 chemically distinct OH + R–H abstractions: alkanes, rings, alcohols, ethers, amines, alkenes with E/Z pairs, aromatics, halides, carbonyls and R/S pairs. I built the subset because I couldn't download RGD1 in the sandbox; the numbers need re-measuring there.</p>
<h2>Result 1: uniqueness depends on where the fingerprint looks</h2>
<figure class="rxf" data-rxfig="fig/p18_uniqueness.json"><figcaption>Figure 1. Share of the 196 reactions whose fingerprint no other reaction in the subset shares.</figcaption></figure>
<ul>
<li><strong>Centre-rooted fingerprints</strong>, which hash only the neighbourhood of the atoms or bonds that change, resolve almost nothing: R0 0%, R1 4%, R2 28%; the bond-centred versions 3% and 24%. Every reaction here is the same C, H, O centre, and these fingerprints are built to see only the centre.</li>
<li><strong>Every-atom or every-bond rooting</strong> (CGR-Morgan, Bond-Morgan, both combined, R = 2) gives 165 distinct fingerprints for 196 reactions: 71% unique. The 57 reactions that still collide fall into 26 groups, and every group is stereoisomers of one substrate.</li>
<li><strong>Adding stereo, ring, charge and hybridisation features</strong> to the condensed-graph labels (Chemprop-style, written before&gt;after) takes the atom, bond and combined fingerprints to 100%. DRFP also reaches 100%, because the substructure SMILES it hashes keep their stereo marks.</li>
</ul>
<p>100% is not automatically the goal. For a split you may want enantiomers merged (<a href="/blog/one-edit-away-reaction-cliffs/">previous post</a>), and then 71% is the right answer for the wrong-looking reason.</p>
<h2>Result 2: folding collides a lot and costs little, here</h2>
<figure class="rxf" data-rxfig="fig/p18_collisions.json"><figcaption>Figure 2. The random-hashing estimate of the share of features that share a slot, 1 − e<sup>−V/L</sup>, for this subset's vocabulary and for one ten times larger. At 2,048 slots the measured shares were 43% (DRFP) and 74% (the combined atom + bond vector).</figcaption></figure>
<ul>
<li>At 2,048 slots, 43% of DRFP's features and 74% of the richest combined vector's features share a slot with another feature. The combined number is what the formula predicts for its ~2,700-feature vocabulary.</li>
<li>Yet the mean change in pairwise Tanimoto from folding is only 0.003–0.006. The worst single pair moves by 0.10 for DRFP and 0.07 for the combined vector, and no two reactions are merged at 2,048. I didn't test why the error stays this small.</li>
<li>Folding does merge distinct reactions at small sizes: centre-rooted R2 at 128–1,024 slots and bond-centred R2 at 128.</li>
</ul>
<p>The caveat is the vocabulary. This subset has about 2,700 distinct features; RGD1's 176,992 reactions will have far more, and the dashed curve shows how fast that fills 2,048 slots. Before using a folded fingerprint on RGD1 I'd measure the vocabulary first and size the fold to it.</p>
<p class="post-code mono">Code: the Lab's offline scripts (subset builder, fingerprints, collision study), which take atom-mapped RGD1 reactions in place of the synthetic subset.</p>
