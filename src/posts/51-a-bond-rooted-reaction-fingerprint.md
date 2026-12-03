---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-02",
 "title": "Turn the reaction inside out: a bond-rooted fingerprint",
 "slug": "a-bond-rooted-reaction-fingerprint",
 "order": 51,
 "read_minutes": 6,
 "thread": "space",
 "icon": "a-bond-rooted-reaction-fingerprint",
 "hero": "fig/p51_steps.json",
 "description": "A reaction is defined by which bonds changed, so root the fingerprint at bonds: invert the condensed graph into its line graph, label each bond before>after, join two bonds by the atom they share. Rooted at every bond it finds 113 distinct features against 79 for atom-rooted radius 2, at a median pairwise similarity of 0.21.",
 "dek_html": "A reaction is defined by which bonds changed, so root the fingerprint at bonds: invert the condensed graph into its line graph, label each bond before>after, join two bonds by the atom they share. Rooted at every bond it finds 113 distinct features against 79 for atom-rooted radius 2, at a median pairwise similarity of 0.21.",
 "blurb": "A reaction is defined by which bonds changed, so root the fingerprint at bonds: invert the condensed graph into its line graph. Rooted at every bond it finds 113 distinct features against 79 for atom-rooted radius 2."
}
---
<p>Every reaction fingerprint in the last few posts roots its features at atoms. That is inherited from molecules, where ECFP does the same, and for reactions it is a strange inheritance. A condensed graph of reaction is <em>defined</em> by which bonds changed: a bond breaks, a bond forms, a bond order moves. The atoms are mostly spectators that happen to be attached to the action.</p>
<p>So: root the features at bonds instead.</p>
<h2>The line graph</h2>
<p>Invert the condensed graph. Each bond becomes a node, labelled <code>before&gt;after</code> — a C–H that breaks is <code>1&gt;0</code>, an O–H that forms is <code>0&gt;1</code>, an unchanged aromatic bond is <code>1.5&gt;1.5</code>. Two of those nodes are joined when the original bonds share an atom, and the shared atom labels the join. Then run the same Morgan rounds on the result: a "radius" is now steps through shared atoms rather than bonds along a chain.</p>
<p>In ethane + OH, the C–H that breaks and the O–H that forms become the two nodes the reaction is about, with the rest of the molecule hanging off them. The thing the chemistry happens to is the thing the features are rooted at.</p>
<h2>What the bond nodes have to carry</h2>
<p>A bond-rooted fingerprint is only worth building if bonds carry description that atoms don't, so the invariants matter more here than the rooting does. Each bond node carries what a message-passing network would give it, every field as <code>before&gt;after</code>: bond type, conjugation, ring membership, and stereochemistry. Each atom carries element, formal charge, CIP chirality, hybridisation, aromaticity and isotope.</p>
<p>Two fields are deliberately left out: degree and number of hydrogens. With explicit mapped hydrogens in the graph — which is the whole point of the notation in this series — both are already encoded in the structure, and adding them again would double-count the one thing the mapping was there to make explicit.</p>
<h2>Centre-rooted bonds cliff the same way</h2>
<p>Rooted only at the bonds that change, the bond fingerprints behave like their atom-centred counterparts, including the failure mode from <a href="../a-butina-cutoff-is-not-a-dial/">the Butina post</a>: the similarities take a handful of values, so the cutoff is a switch rather than a dial.</p>
<figure class="rxf" data-rxfig="fig/p51_steps.json"><figcaption>Figure 1. On the 12 toy OH + R–H abstractions, how many distinct clusterings exist across the whole range of the Butina cutoff. BC1 goes straight from 6 groups to 1. BC2 has one more step — 11, then 6, then 1 — which is an improvement and still not a continuum.</figcaption></figure>
<p>That the bond version inherits the problem is informative. The cliff is not caused by rooting at atoms; it is caused by rooting at the <em>reaction centre</em>, which on a set of 12 closely related abstractions means most reactions share an identical centre environment and the similarity matrix has very few distinct entries. Changing notation does not fix a problem that comes from the choice of roots.</p>
<h2>Rooted at every bond, there is more to see</h2>
<p>Rooted at every bond rather than the changed ones — Bond-Morgan, the direct analogue of CGR-Morgan — the picture changes. On the same 12 reactions it produces <b>113 distinct features</b> against <b>79</b> for the atom-rooted fingerprint at radius 2. There are more bonds than heavy atoms in most of these systems, and each one carries a richer label, so the feature vocabulary is simply larger.</p>
<p>The similarities it produces are low and compressed: a <b>median pairwise count-Tanimoto of 0.21</b>. That is a different distribution from the atom-rooted one, not obviously a better one — it means useful cutoffs sit high, and anything calibrated on atom-rooted similarities has to be recalibrated rather than reused. A fingerprint that reports everything as dissimilar is as unhelpful as one that reports everything as similar; what matters is whether the ordering is right, which 12 reactions cannot establish.</p>
<h2>Two checks before any of this counts</h2>
<p><b>Atom renumbering.</b> Renumber the atoms in a reaction and every fingerprint here must be unchanged. This is the failure mode that quietly manufactures performance, because file order correlates with almost everything in a curated dataset. All the new variants pass.</p>
<p><b>The clustering itself.</b> The Butina implementation that produced the cluster counts is mine, running in the browser, so it was checked against RDKit's across <b>all 630 settings</b> I could compare — every fingerprint, radius and cutoff combination. They agree. A disagreement there would have invalidated every cluster count in this series, not just this post's.</p>
<p>The open question is the one 12 reactions cannot answer: does the bond notation predict better, or only differently? The next post combines both notations in one vector, and the <a href="../bonds-alone-are-worse/">molecular version of this experiment</a> — where there were eight real datasets to answer it with — is not encouraging.</p>
