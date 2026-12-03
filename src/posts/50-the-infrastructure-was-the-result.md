---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-02",
 "title": "The geometry claims held, the predictive claims didn't",
 "slug": "the-infrastructure-was-the-result",
 "order": 50,
 "read_minutes": 6,
 "thread": "abfp",
 "icon": "the-infrastructure-was-the-result",
 "description": "Three scoring ideas built on the fingerprint, three failures: the relevance subspace loses to a random projection of the same rank, the a-priori heads can't fix their own sign, and the fingerprint loses to one-hot on measured fitness. The measurement infrastructure caught all of them, which makes it the transferable part.",
 "dek_html": "Three scoring ideas built on the fingerprint, three failures: the relevance subspace loses to a random projection of the same rank, the a-priori heads can't fix their own sign, and the fingerprint loses to one-hot on measured fitness. The measurement infrastructure caught all of them, which makes it the transferable part.",
 "blurb": "Three scoring ideas, three failures — and the measurement infrastructure caught all of them. abfp's geometry claims hold up and its predictive claims don't, which is a methods result rather than a fingerprint paper."
}
---
<p>The project set out with three claims: that the fingerprint is a good representation of an antibody, that it predicts fitness and resolves point mutations, and that it earns its place against a protein language model. Here is where each landed.</p>
<h2>What held</h2>
<p>The <b>geometry</b> claims held. The fingerprint is well-behaved as a space: it resolves single mutants without collisions, its granularity knob does what it claims, its sub-additivity has an identified cause rather than a shrug, and every one of those properties is measured by something label-free that runs in seconds. Nothing in this series contradicts the claim that abfp describes an antibody sensibly.</p>
<h2>What didn't</h2>
<p>Every <b>scoring</b> idea built on top of it failed, and each failed differently:</p>
<ul>
<li><b>The relevance subspace</b> — directions in fingerprint space along which fitness varies, found by an eigenproblem — lost to a random projection of the same rank. The eigenproblem is sign-blind and fitness is signed, so the structure it recovered was not the structure needed.</li>
<li><b>The a-priori heads</b> carry |ρ| of 0.22 to 0.35 on real assays and cannot determine their own sign, which makes them predictors of perturbation magnitude rather than fitness.</li>
<li><b>The fingerprint itself</b> loses to one-hot encoding by 1.4 to 1.8× on every FLAb assay at every training size, after leading by an order of magnitude on a synthetic truth that was its own feature block.</li>
</ul>
<p>Three ideas, three refutations, all from the same underlying fact: a descriptor's geometry tells you how far things are from each other, and fitness prediction needs to know which direction is better. That is information only an assay has.</p>
<h2>The part worth keeping</h2>
<p>The measurement infrastructure has now caught <b>six</b> real defects in this project, including two of my own stated predictions, one artifact in my own statistic, and several silent data-loading bugs. It is the reason the negative results above are interpretable rather than merely confusing — when the fingerprint lost to one-hot, the sub-additivity measurement from weeks earlier already explained why.</p>
<p>Four pieces of it generalise past antibodies:</p>
<ol>
<li><b>The label-free gate.</b> Ask whether a representation can see the change you intend to predict, before you predict anything. Collision rate, resolution, additivity, with a control whose answer is known.</li>
<li><b>The statistic artifact.</b> An arithmetic mean over pairwise distances manufactures sub-additivity on constructions that are additive by definition. Measure your measurement on a case with a known answer, or it will confirm you.</li>
<li><b>Under-dimensioning has a collision-blind signature.</b> Additivity falls from 0.88 to 0.52 while exact collisions stay at zero. In a continuous space, collision counts answer nothing.</li>
<li><b>The planted-truth reversal.</b> A synthetic truth that matches a representation's construction measures implementation correctness, not predictive value — and the magnitude of the resulting advantage is no guide to how much of it is an artifact.</li>
</ol>
<p>That is a methods result, not a fingerprint paper, and it is the honest title for the work.</p>
<h2>What is still open</h2>
<ul>
<li><b>Cross-antibody developability</b>, where sequences differ everywhere rather than at one residue. This is the regime the region-aware features were designed for, and the one I have not tested. The single-mutant result does not settle it either way.</li>
<li><b>The structure tiers.</b> <code>load_structure</code> is a deliberate <code>NotImplementedError</code>; until a structure set is parsed, the sequence-tier prior channels stay placeholders and strict mode refuses them. The per-position SASA, contact and paratope lookups come with it.</li>
<li><b>More dimensions before pooling</b>, which is what the sub-additivity diagnosis actually recommends and which I never got to test.</li>
<li><b>The language-model comparison</b>, with a pre-registered prediction recorded before the weights would load.</li>
</ul>
<p>Three of those four would make the fingerprint look better if they went well. I am listing them because a negative result that quietly omits the untested favourable cases is just a slower way of overclaiming — and because the reason they are untested is compute and data access, not a judgment that they would fail.</p>
