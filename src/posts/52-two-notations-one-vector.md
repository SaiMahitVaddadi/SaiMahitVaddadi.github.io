---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-02",
 "title": "Two notations in one vector, and who gets to pull the similarity",
 "slug": "two-notations-one-vector",
 "order": 52,
 "read_minutes": 5,
 "thread": "space",
 "icon": "two-notations-one-vector",
 "hero": "fig/p52_pooled.json",
 "description": "Tag each hash with the notation it came from, fold atom- and bond-rooted features into one 2,048-slot vector, compare with a single pooled count-Tanimoto. Folding costs almost nothing here — 5 collisions in 502 feature occurrences, and the folded and unfolded Butina results are identical.",
 "dek_html": "Tag each hash with the notation it came from, fold atom- and bond-rooted features into one 2,048-slot vector, compare with a single pooled count-Tanimoto. Folding costs almost nothing here — 5 collisions in 502 feature occurrences, and the folded and unfolded Butina results are identical.",
 "blurb": "Tag each hash with its notation, fold atom- and bond-rooted features into one vector, compare with a single pooled count-Tanimoto. Folding costs almost nothing here: 5 collisions in 502 feature occurrences."
}
---
<p>Having two notations invites the obvious move: don't choose. Tag every hash with the notation it came from, merge the two feature sets, fold them into one 2,048-slot count vector, and compare reactions with a single number. The namespacing is what makes it safe — an atom-rooted hash and a bond-rooted hash that happen to collide numerically stay distinct features, because the tag is part of what gets hashed.</p>
<h2>Pooled, not averaged</h2>
<p>The similarity is the design decision, not the concatenation. Two obvious options: compute a count-Tanimoto per notation and average them, or compute one count-Tanimoto over the merged vector. These are not the same thing.</p>
<p>The merged version is <em>pooled</em>: (Σmin over atom features + Σmin over bond features) ÷ (Σmax over atom features + Σmax over bond features). The consequence is that whichever notation contributes more features pulls the result towards its own similarity, automatically and without a weight to tune. An average gives both notations equal say regardless of how much either has to say.</p>
<figure class="rxf" data-rxfig="fig/p52_pooled.json"><figcaption>Figure 1. One pair of reactions — ethane abstraction against the first propane abstraction — measured three ways. The combined value is a single count-Tanimoto over the merged vector, not a blend of the other two.</figcaption></figure>
<p>On ethane against propane-1 the three numbers are <b>0.53</b> for atoms, <b>0.34</b> for bonds and <b>0.43</b> combined. Being careful about what this example does and doesn't show: 0.43 sits close to the midpoint of the other two, so <em>this pair</em> doesn't distinguish pooling from averaging. It is the mechanism that differs, and it shows up on pairs where the two notations generate very different numbers of features. With 12 toy reactions I can state the construction and not demonstrate its consequences.</p>
<h2>Folding costs almost nothing here</h2>
<p>The worry with merging two feature sets into one fixed-width vector is collisions: two notations now compete for the same 2,048 slots. On this set it is a non-issue — <b>5 collisions among 502 feature occurrences</b>, and the folded and unfolded vectors produce <b>identical Butina results</b> at every setting.</p>
<p>That is a statement about 12 reactions, not about reaction space. <a href="../can-your-fingerprint-tell-reactions-apart/">On 196 abstractions</a>, folding to the same 2,048 bits put 74% of features in shared slots. The right reading is that collision pressure scales with how many distinct features your dataset generates, so a collision count from a toy set tells you nothing about a real one, and the unfolded check is cheap enough to keep running.</p>
<h2>The question this leaves, and the answer from the molecule side</h2>
<p>What none of this establishes is whether the combined fingerprint <em>predicts</em> better than the better of the two single notations. That needs held-out error on real barriers — RGD1, where there are real activation energies — and 12 hand-built reactions cannot stand in for it.</p>
<p>The molecular version of exactly this construction did get tested, on eight datasets with a margin fixed in advance, and the answer there is in <a href="../bonds-alone-are-worse/">the molecular fingerprint series</a>: atom+bond is <em>worse</em> than atoms alone, in both model families, and the one configuration that beat the baseline turned out to be winning on vector width rather than on bonds. Adding features to a fingerprint at fixed width is not free — it crowds the fold and dilutes the useful features, and the merged vector has to earn back both costs.</p>
<p>Whether reactions behave the same way is genuinely open. The case that they might not is that the condensed graph makes the bond notation the natural one — the reaction is a set of bond changes, so bond-rooted features are describing the object rather than re-describing it from an awkward angle. That is an argument, not a result, and the experiment that would settle it is the same one this series keeps arriving at: real barriers, a margin fixed in advance, and the width-matched control in the grid from the start.</p>
