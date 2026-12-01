---
{
 "title": "One edit away: reaction cliffs and what fingerprints see",
 "slug": "one-edit-away-reaction-cliffs",
 "order": 17,
 "date": "2026-12-01",
 "read_minutes": 4,
 "thread": "space",
 "icon": "one-edit-away-reaction-cliffs",
 "hero": "fig/p17_energy_vs_d.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "Moving one substituent along hexane changed an OH + R–H reaction energy by up to 25.6 kcal/mol, but only when it sat on the abstracted carbon. DRFP called the far edits different and CGR-Morgan called the near one a neighbour.",
 "dek_html": "Moving one substituent along hexane changed an OH + R–H reaction energy by up to 25.6 kcal/mol, but only when it sat on the abstracted carbon. DRFP called the far edits different and CGR-Morgan called the near one a neighbour.",
 "blurb": "Moving one substituent along hexane changed an OH + R–H reaction energy by up to 25.6 kcal/mol, but only when it sat on the abstracted carbon. DRFP called the far edits different and CGR-Morgan called the near one a neighbour."
}
---
<p>An activity cliff is two near-identical inputs with very different outcomes. Molecular ML has a whole literature on them; for reactions I couldn't find a careful look, so I built one into the Reaction Splitting Lab (an interactive page I built alongside the reaction-aware splitting lesson; it isn't public yet). The question is simple: if I change one thing about a reaction, does the property move, and does the fingerprint notice?</p>
<h2>Setup</h2>
<ul>
<li><strong>Reaction:</strong> OH + R–H → H<sub>2</sub>O + R•, hydrogen abstraction from the end carbon of hexane.</li>
<li><strong>Edits:</strong> one substituent (F, OH, NH<sub>2</sub>, vinyl, phenyl, CHO) placed on the carbon <em>d</em> bonds from the abstracted one, d = 0 to 5. Plus a chlorine stereocentre at d = 0–4, once as each enantiomer.</li>
<li><strong>Property:</strong> GFN2-xTB electronic reaction energy, the lowest of three conformers per species, no zero-point or thermal terms. It tracks how stabilised the new radical is. It is a stand-in for the barrier, not the barrier.</li>
<li><strong>Re-run here:</strong> I recomputed the 53 reactions these figures use with the same protocol, rather than copy numbers off the Lab page. They agree (the vinyl edit at d = 0 is −25.6 kcal/mol in both).</li>
</ul>
<h2>Result 1: the energy effect of an edit is local</h2>
<figure class="rxf" data-rxfig="fig/p17_energy_vs_d.json"><figcaption>Figure 1. Change in reaction energy against hexane as one substituent moves away from the abstracted carbon. Hover a point for the value.</figcaption></figure>
<p>On the abstracted carbon every substituent matters: −6.0 kcal/mol for fluoro, −12.7 hydroxy, −14.7 amino, −20.4 phenyl, −21.6 formyl and −25.6 vinyl (an allylic radical). One bond out, nothing moves by more than 4.9 kcal/mol, and most edits sit within 2–3, which is about the noise of the method (below). For this property the chemistry lives at the reaction centre.</p>
<h2>Result 2: fingerprints disagree about locality, in both directions</h2>
<figure class="rxf" data-rxfig="fig/p17_similarity_vs_d.json"><figcaption>Figure 2. Similarity of each edited reaction to the base reaction. Solid lines: DRFP (65,536 bits) for each substituent, computed here. Dashed: CGR-Morgan R = 2, mean over the six substituents, from the Lab.</figcaption></figure>
<ul>
<li><strong>DRFP</strong> sees the opposite of the chemistry. An edit on the abstracted carbon scores 0.05–0.09; the same edit five bonds away still only reaches 0.55–0.60. It never calls a far edit "the same reaction", because the molecules differ.</li>
<li><strong>CGR-Morgan R = 2</strong> is almost flat: 0.69 at d = 0 and 0.71 at every other distance. With a Butina cutoff of 0.35 it puts the vinyl edit on the abstracted carbon in the same family as hexane, a 25.6 kcal/mol cliff it never has to learn.</li>
<li><strong>Centre-rooted fingerprints</strong> (R1, R2 in the Lab) go blind one to two bonds out: past that, every edit is identical to the base. On this property that is the right shape. It is also why they can't separate much else (<a href="/blog/can-your-fingerprint-tell-reactions-apart/">next post</a>).</li>
</ul>
<h2>Result 3: the false cliff — mirror images</h2>
<figure class="rxf" data-rxfig="fig/p17_mirror.json"><figcaption>Figure 3. Two enantiomeric reactions per distance. Their energies agree to within 1.5 kcal/mol (conformer noise; it should be zero), yet DRFP calls them 0.17–0.68 similar. Grey: the 13 other fingerprints in the Lab, which give 1.00.</figcaption></figure>
<p>OH is achiral, so a reaction and its mirror image have the same energy. DRFP hashes substructure SMILES with their stereo marks and pulls them apart, to 0.17 at d = 1. The Lab's Chemprop-feature variants (bond and atom features with stereo) do the same, 0.29–0.59. For a property like this, a split built on those fingerprints can put one enantiomer in train and the other in test, which is leakage dressed up as a hard test. For a stereo-dependent property the same behaviour would be exactly right. Pick by the property.</p>
<h2>Across all 196 pairs</h2>
<p>The Lab also scores every pair in a 196-reaction synthetic subset. Among each fingerprint's closest 1% of pairs, the largest energy gap runs from 6.8 kcal/mol (centre-rooted R2) to 31.8 (R0). For CGR-Morgan R = 2, an alkane and its alkene analogue sit at similarity 0.74 with a gap of about 20 kcal/mol. No fingerprint is free of cliffs.</p>
<h2>How much to trust the energies</h2>
<figure class="rxf" data-rxfig="fig/p17_gfn2_check.json"><figcaption>Figure 4. GFN2-xTB against tabulated C–H bond energies minus water's O–H (118.8 kcal/mol). Diagonal = agreement. The two unlabelled points at the bottom are allyl (right) and benzyl (left); hover for values.</figcaption></figure>
<ul>
<li>GFN2 is 3.0–12.9 kcal/mol more exothermic than the tabulated values on all six checks, with a rank correlation of 0.89 but not the same order (allyl and benzyl swap). Read the gaps as a ranking.</li>
<li>Some optimisations rearranged the molecule; a radical closing a ring onto a formyl group gave fake drops of up to 27 kcal/mol. Conformers whose bonding changed are now rejected; the first, unfiltered run had three values more than 2 kcal/mol off.</li>
<li>The two enantiomers differ by up to 1.5 kcal/mol, so thresholds of a couple of kcal/mol are inside the noise.</li>
<li>The substrates are synthetic. RGD1 has real barriers; this needs re-running there.</li>
</ul>
<h2>What it means for splitting</h2>
<p>A fingerprint split keeps pairs inside the cutoff together. A cliff inside the cutoff is never tested across folds, and a mirror-image pair the fingerprint separates can sit on both sides. Before trusting a split, I now plot similarity against property difference for the pairs it keeps together and the pairs it separates, and I check what it does to stereoisomers.</p>
<p class="post-code mono">Code: InteractiveRxn <code>examples/reaction_cliffs/</code> (<code>energies.py</code> for the GFN2 energies, <code>toy.py</code> for the DRFP similarities, with the results as JSON).</p>
