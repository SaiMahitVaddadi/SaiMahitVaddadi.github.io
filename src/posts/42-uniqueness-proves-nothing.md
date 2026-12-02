---
{
 "series": "New molecular fingerprints",
 "status": "published",
 "date": "2026-12-01",
 "title": "Every fingerprint is unique on 99.9% of molecules, which tells you nothing",
 "slug": "uniqueness-proves-nothing",
 "order": 42,
 "read_minutes": 5,
 "thread": "molfp",
 "icon": "uniqueness-proves-nothing",
 "hero": "fig/p42_collisions.json",
 "description": "Across 6,000 unique HIV molecules every fingerprint tested gives a distinct vector to at least 99.88% of them, folded or unfolded — so uniqueness cannot rank representations. Feature-level collisions do separate them: 1.1% for atoms, 2.4% when both notations share one 2048-slot fold.",
 "dek_html": "Across 6,000 unique HIV molecules every fingerprint tested gives a distinct vector to at least 99.88% of them, folded or unfolded — so uniqueness cannot rank representations. Feature-level collisions do separate them: 1.1% for atoms, 2.4% when both notations share one 2048-slot fold.",
 "blurb": "Across 6,000 HIV molecules every fingerprint tested gives a distinct vector to at least 99.88% of them, so uniqueness cannot rank representations. Feature-level collisions do separate them — and the union pays double."
}
---
<p>Benchmark scores are expensive: eight datasets, five splits, two model families, a few hundred fits. Representation diagnostics are cheap — featurize a set of molecules once and count things. So it is tempting to use the cheap numbers to pre-screen the expensive ones. I tried, on 6,000 unique molecules from the HIV set, and one of the two diagnostics turned out to be useless.</p>
<h2>Uniqueness is saturated</h2>
<p>The first diagnostic is the fraction of molecules that get a vector no other molecule gets. If two distinct molecules collide into identical fingerprints, no model can ever tell them apart, so a representation that collides a lot should be worse.</p>
<p>Every fingerprint I tested — atom-rooted, bond-rooted, the union, every radius, both invariant sets, folded to 2048 bits and unfolded — gives a distinct vector to at least <b>99.88%</b> of the 6,000 molecules. The spread across fingerprints is a few molecules out of six thousand.</p>
<p>There is no ranking to extract from that. The metric is saturated: drug-like molecules in a curated dataset are far enough apart that almost any circular fingerprint separates them, and the handful of exceptions are mostly stereoisomer pairs under the invariant set that ignores chirality. Which is worth knowing, because "our representation is nearly injective on this dataset" is a claim you see made as if it were evidence of quality, and here it is true of a fingerprint that loses by two margin units.</p>
<h2>Collisions do separate them, and the union pays double</h2>
<p>The second diagnostic counts collisions at the feature level rather than the molecule level: of all the distinct features generated, what share land on a slot some other feature already occupies?</p>
<figure class="rxf" data-rxfig="fig/p42_collisions.json"><figcaption>Figure 1. Share of features colliding in the fold, over 6,000 unique HIV molecules. The atom+bond union carries two feature sets in one 2048-slot vector and collides about twice as often; doubling the width removes most of it.</figcaption></figure>
<p>Here the fingerprints differ. The atom-rooted fingerprint collides on <b>1.1%</b> of its features and ECFP4 on <b>1.3%</b>, which is the same regime. Bond-rooted is also <b>1.3%</b>. The union is <b>2.4%</b> — roughly double — and drops back to <b>1.2%</b> when given 4096 slots.</p>
<p>That is the mechanism behind two earlier results, stated in one number. Concatenating notations at fixed width crowds the fold (post 39's dilution cost), and widening the vector un-crowds it (post 41's width effect, from the other direction). The diagnostic doesn't predict the benchmark ranking on its own, but it does explain why the union's loss and the concatenation's gain are the same phenomenon with opposite signs.</p>
<h2>What a cheap diagnostic can and can't do</h2>
<p>The lesson I'd keep: diagnostics that measure <em>capacity</em> are worth computing, and diagnostics that measure <em>injectivity</em> are not, at least not on datasets this size. Capacity numbers — collision rates, features per molecule, how much of the vector is ever occupied — tell you how much of your representation is being wasted, which is actionable before you spend any compute. Injectivity bottoms out: it will tell you that your fingerprint can distinguish molecules that are already easy to distinguish, and stay silent about everything that matters.</p>
<p>Neither kind substitutes for the benchmark. Both of these diagnostics were computed from a single pass over 6,000 molecules and neither would have predicted that the bond-rooted fingerprint loses by 1.6 to 1.9 margin units. The cheap numbers explain results; they don't replace them.</p>
