---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-02",
 "title": "A zero-shot head with real signal that can't pick its own sign",
 "slug": "a-head-that-cant-pick-its-sign",
 "order": 48,
 "read_minutes": 6,
 "thread": "abfp",
 "icon": "a-head-that-cant-pick-its-sign",
 "hero": "fig/p48_signs.json",
 "description": "Across four FLAb assays the a-priori scoring heads reach |rho| of 0.22 to 0.35 — genuine signal, no labels used. But the sign flips between assays and doesn't track the property: two binding-affinity assays disagree with each other. A head whose sign must be learned from the assay predicts perturbation magnitude, not fitness.",
 "dek_html": "Across four FLAb assays the a-priori scoring heads reach |rho| of 0.22 to 0.35 — genuine signal, no labels used. But the sign flips between assays and doesn't track the property: two binding-affinity assays disagree with each other. A head whose sign must be learned from the assay predicts perturbation magnitude, not fitness.",
 "blurb": "The a-priori heads reach |rho| of 0.22 to 0.35 with no labels — genuine signal. But the sign flips between assays, and two binding-affinity assays disagree with each other."
}
---
<p>A zero-shot head scores a variant without ever seeing a label. The fingerprint carries two: a <b>physico</b> head, which scores a substitution by how far it moves the local physicochemical environment, and a <b>displacement</b> head, which scores the geometric size of the perturbation in fingerprint space. Both are defined a priori — no fitting, no assay, no training data.</p>
<p>The first number out of them looked like success: across four FLAb assays, |ρ| between <b>0.22 and 0.35</b>. For a head with no access to labels, on real antibody measurements, that is real signal — comparable to what the environment potential reached on synthetic data, where the answer was planted.</p>
<p>Then I printed the signs.</p>
<figure class="rxf" data-rxfig="fig/p48_signs.json"><figcaption>Figure 1. Magnitude of the correlation for each head on four FLAb assays; the sign is in the assay label because the sign is the finding. The two koenig rows come from the same antibody and the same paper, measuring different properties. The two Kd rows measure the same property on different systems — and disagree.</figcaption></figure>
<h2>The sign is not predictable from anything available</h2>
<p>koenig2017 binding: <b>−0.222</b>. koenig2017 expression: <b>+0.315</b>. warszawski2019 binding: <b>−0.280</b>. hutchinson2023 binding: <b>+0.323</b>. The displacement head follows the same pattern of signs, so this is not one head's quirk.</p>
<p>If the sign tracked the property — negative for affinity, positive for expression, say — the head would be usable: you would look up which property the assay measures and apply the known sign. It doesn't. <b>Two binding-affinity assays carry opposite signs.</b> Whatever determines the direction is a property of the system, the construct, or how that particular assay reports its numbers, not of the biophysical quantity being measured.</p>
<p>And it cannot be read off the assay's own metadata either. FLAb mixes Kd values, melting temperatures, titres and ELISA signals, and several report in directions where larger is worse; but the two disagreeing assays are both Kd, so even normalising the reporting direction would not fix this.</p>
<h2>Why that disqualifies it</h2>
<p>To use these heads you need the sign, and the only way to get the sign is to look at labelled data from that assay. Which means:</p>
<p><b>It is not a zero-shot predictor of fitness.</b> It is a zero-shot predictor of <em>perturbation magnitude</em> — of how big a change a mutation makes — with the question of whether that change helps or hurts left open. Those are different quantities, and only the first is label-free.</p>
<p>The distinction has a practical consequence. One labelled variant is not enough to fix a sign reliably; you need enough to establish a direction against noise, and by then you are in the few-shot regime where you may as well fit a model. A head that needs a handful of labels to orient itself is competing with few-shot fitting, not with zero-shot scoring, and against that competition it has no advantage.</p>
<h2>The same wall, from the other side</h2>
<p>This is the second time this project hit the same structural limit. An earlier branch tried to find a "relevance subspace" — directions in fingerprint space along which fitness varies — by an eigenproblem on the representation. That formulation is <b>sign-blind</b>: an eigenvector and its negation are the same subspace, while fitness is signed. The subspace it found lost to a random projection of the same rank.</p>
<p>Both failures are the same shape. Geometry in a representation tells you <em>how far</em>; fitness asks <em>which way</em>. Nothing in the construction of a descriptor knows which direction in sequence space is better, because "better" is defined by the assay and not by the molecule. Unsupervised structure gives magnitude; direction has to come from labels or from a model trained on them.</p>
<p>That is worth stating plainly because the appeal of a priori heads is precisely that they promise to skip the labels. On this evidence they cannot, and the way the failure appears — strong |ρ|, inconsistent sign — is easy to mistake for success if you report magnitudes averaged across assays. Which, had I reported |ρ| alone, I would have done.</p>
