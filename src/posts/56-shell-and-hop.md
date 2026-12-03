---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-03",
 "title": "Hash the shell and the hop together",
 "slug": "shell-and-hop",
 "order": 56,
 "read_minutes": 7,
 "thread": "abfp",
 "icon": "shell-and-hop",
 "description": "Shells in angstroms instead of bonds is E3FP's idea. The variant worth testing is keying each shell by how far the residue also is along the chain, which separates contact-because-adjacent from true tertiary contact — the distinction a GNN otherwise has to learn, handed over as an integer.",
 "dek_html": "Shells in angstroms instead of bonds is E3FP's idea. The variant worth testing is keying each shell by how far the residue also is along the chain, which separates contact-because-adjacent from true tertiary contact — the distinction a GNN otherwise has to learn, handed over as an integer.",
 "blurb": "Shells in angstroms instead of bonds is E3FP's idea. The variant worth testing keys each shell by how far the residue also is along the chain — handing a GNN for free what it otherwise learns."
}
---
<p>Design, again, not results — the structure tier isn't built. Of everything in this design this is the piece I'd most want measured, and the piece I can't yet claim anything for.</p>
<h2>Shells in angstroms</h2>
<p>The first move is not new and is worth stating plainly so the new part is visible. Instead of growing neighbourhoods along bonds, grow them in space: a residue's radius-1 shell is everything within 6 Å, radius-2 within 10 Å, and so on. <b>E3FP</b> does exactly this for small molecules, and protein-site fingerprints — FEATURE, SiteAlign — do shell-based residue-property counting around a point. The ground is well trodden.</p>
<p>Applied to an antibody, a shell around a CDR residue contains whatever is packed against it: the other loops, the framework underneath, the light chain across the interface. That is the information a sequence fingerprint structurally cannot hold.</p>
<h2>The variant: key the shell by the hop</h2>
<p>Here is the part I haven't seen done cleanly. Make the hash key a <b>pair</b>: the spatial shell <em>and</em> the number of residues along the chain between the two residues.</p>
<p>So a neighbour contributes not "a tyrosine, 6 Å away" but "a tyrosine, 6 Å away, 48 residues apart in sequence" — or "a tyrosine, 6 Å away, 2 residues apart", which is a completely different fact about the protein and currently hashes to the same thing.</p>
<p>Why it matters:</p>
<ul>
<li><b>Chain-local proximity is nearly free information.</b> Residues two apart are close in space in every protein ever folded. A fingerprint that counts those contacts alongside genuine tertiary ones is spending most of its capacity on the backbone's existence.</li>
<li><b>Long-range contact is the structural claim.</b> Two residues 60 apart and 5 Å apart say something specific about this fold, this loop conformation, this interface.</li>
<li><b>It separates them for free.</b> One integer in the hash key, no model, no training. A message-passing network has to learn this distinction from data, through many layers; here it is handed over as part of the feature identity.</li>
</ul>
<p>And it's falsifiable by the cheap gate rather than by a benchmark. If (shell, hop) keys carry real information beyond plain shells, the pair-keyed version should resolve mutants a plain-shell version collapses; if it doesn't, the extra key is just thinning the counts. That measurement needs no labels and runs in seconds — which is the pattern this series keeps coming back to.</p>
<h2>The closed-form alternatives, for when hashing is the wrong shape</h2>
<p>Hashed shells throw away angles and keep counts. If you want the geometry itself there are established descriptors that are closed-form, rotation-invariant and parameter-free:</p>
<ul>
<li><b>The RDF</b> per residue-type pair — the radial distribution of distances — is a classic descriptor in the Hemmer/Gasteiger line, and it is already a smooth function rather than a histogram.</li>
<li><b>SOAP power spectrum</b>: a spherical-harmonic and radial-basis expansion, rotation-invariant. It is the principled version of "shells with angular information", and it is what the hashed version is approximating badly.</li>
<li><b>3D Zernike moments</b>: global shape, long used for protein surface comparison. Right tool if the question is about the overall shape of a paratope rather than its composition.</li>
<li><b>Chebyshev or Fourier coefficients of the RDF curve</b>: cheap, keeps the shape, and removes the bin-width arbitrariness that makes histogram descriptors fragile.</li>
</ul>
<p>These are worth naming because the hashing instinct is strong and often wrong. A hash is for when the space of local environments is combinatorially large and sparse — which is true of small-molecule substructures and much less true of residue environments, where there are twenty residue types and a smooth distance.</p>
<h2>Complexes, without pretending to know the epitope</h2>
<p>The hierarchy that holds this together is atom → residue → region → chain → complex, with chain identity as a node feature and an explicit inter-chain edge type, so heavy-light packing is a different kind of edge from within-domain contact.</p>
<p>For antigen binding without a structure, the honest construction is a <b>bipartite graph with statistically weighted edges</b>: per-IMGT-position contact frequencies computed from SAbDab as node priors on the antibody side, and a residue–residue contact propensity potential for the cross-edges. That is empirical — it says "this position is usually in the paratope" — and it never claims to know where the epitope is. Anything that predicts the interface and then builds a descriptor on the prediction is stacking a model under a fingerprint and calling the result intrinsic.</p>
<p>The positional contact-frequency prior is a few hours of work from SAbDab and is reusable by every descriptor built afterwards, which makes it the first thing to build rather than the last.</p>
<h2>What would make me believe any of it</h2>
<p>In order, and none of it done:</p>
<ol>
<li><b>Parse a structure set</b> and fill the prior channels, so strict mode stops refusing them and burial stops being a placeholder. IgFold or ABodyBuilder run locally with no licence restriction, and are what FLAb's own toolchain uses.</li>
<li><b>Run the label-free gate</b> on the structure tiers: collision rate, resolution, additivity, against one-hot. One-hot scored 0.886 and the pooled sequence fingerprint 0.653. If the structure tier doesn't beat 0.886 there, nothing downstream will rescue it.</li>
<li><b>Ablate the hop key</b> specifically — plain shells against (shell, hop) at matched width, because <a href="../the-win-was-width/">the width control is where the last apparent win died</a>.</li>
<li><b>Only then</b>, FLAb. The <a href="../the-planted-truth/">planted-truth reversal</a> is the reason that order matters: a synthetic truth built from a feature block will congratulate the feature block.</li>
</ol>
<p>The pattern across this whole series is that the measurements were worth more than the ideas. This design is a set of ideas. Its claim on anyone's attention is that step 2 is cheap and would kill it quickly if it deserves killing.</p>
