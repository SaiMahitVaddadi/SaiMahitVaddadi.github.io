---
{
 "series": "New molecular fingerprints",
 "status": "published",
 "date": "2026-12-01",
 "title": "Chemistry happens at bonds. So root the fingerprint there",
 "slug": "a-fingerprint-rooted-at-bonds",
 "order": 38,
 "read_minutes": 6,
 "thread": "molfp",
 "icon": "a-fingerprint-rooted-at-bonds",
 "description": "ECFP roots every feature at an atom, but the thing that changes in a reaction is a bond. Turning a molecule into its line graph — bonds become nodes, shared atoms become edges — gives a bond-rooted Morgan fingerprint, and a third variant that hashes atom- and bond-rooted features into one namespaced vector.",
 "dek_html": "ECFP roots every feature at an atom, but the thing that changes in a reaction is a bond. Turning a molecule into its line graph — bonds become nodes, shared atoms become edges — gives a bond-rooted Morgan fingerprint, and a third variant that hashes atom- and bond-rooted features into one namespaced vector.",
 "blurb": "ECFP roots every feature at an atom, but the thing that changes in a reaction is a bond. Turning a molecule into its line graph gives a bond-rooted Morgan fingerprint, and a third variant that hashes both notations into one namespaced vector."
}
---
<p>Every circular fingerprint in common use roots its features at atoms. ECFP hashes an atom's invariants, then hashes each atom together with its neighbours, then repeats. The atom is the unit of description, and bonds enter only as the thing you walk along.</p>
<p>That is a strange choice for chemistry. Reactivity lives in bonds: a bond breaks, a bond forms, a bond changes order. I had already built bond-rooted fingerprints for reactions, where the asymmetry is glaring — the condensed graph of reaction is defined by which bonds changed. This series asks the plainer question underneath it. If you root a Morgan fingerprint at bonds in an ordinary molecule, and benchmark it honestly, is it better?</p>
<p>The answer, over the next five posts, is no. This post is the construction, so that the negative result afterwards is about chemistry rather than about a bug.</p>
<h2>The line graph</h2>
<p>A molecule's <em>line graph</em> turns it inside out. Each bond of the molecule becomes a node. Two of those nodes are joined whenever the original bonds share an atom, and the shared atom labels the join. Propane's two C–C bonds share the middle carbon, so the line graph is two nodes and one edge labelled C.</p>
<p>Once a molecule is a graph of bonds, Morgan's algorithm runs on it unchanged. Start each bond node with an invariant describing the bond, hash it together with its neighbouring bond nodes, repeat to the chosen radius, collect every hash seen at every round. The only thing that changed is what a "neighbour" means and what "radius 2" reaches: two steps through shared atoms, not two bonds along a chain.</p>
<p>That gives three fingerprints that share one feature extractor, one hash and one fold:</p>
<table>
<thead><tr><th>Name</th><th>Rooted at</th><th>What it is</th></tr></thead>
<tbody>
<tr><td><b>AM</b></td><td>atoms</td><td>atom-rooted Morgan — an ECFP-like control, my own implementation rather than RDKit's</td></tr>
<tr><td><b>BM</b></td><td>bonds</td><td>bond-rooted Morgan on the line graph</td></tr>
<tr><td><b>AB</b></td><td>both</td><td>namespaced union: each hash is tagged with the notation it came from, and both sets fold into one count vector</td></tr>
</tbody>
</table>
<p>All three are count fingerprints, not bit vectors, because the comparison is against ECFP counts — which is the baseline that neural embeddings keep failing to beat.</p>
<h2>Two invariant sets</h2>
<p>What goes into the initial hash matters more than the rooting does, so each fingerprint comes in two flavours:</p>
<ul>
<li><b>"p" — ECFP-style invariants.</b> The Morgan/ECFP identifiers: element, degree, charge, attached hydrogens, ring membership.</li>
<li><b>"r" — Chemprop-style invariants.</b> What a message-passing network actually sees: aromaticity, hybridisation, CIP chirality, conjugation, ring membership, and bond E/Z stereo.</li>
</ul>
<p>The second set exists because of an objection to the whole idea. If a bond-rooted fingerprint is interesting, it should be interesting <em>because</em> bonds carry descriptors that atoms don't — stereochemistry, conjugation, bond order. A bond-rooted fingerprint built on a bare bond-type invariant throws that away and is just a worse ECFP by construction. So the "r" variants encode the richer bond description, and the benchmark runs both.</p>
<p>Radius 1, 2 and 3 for each, which is the grid the rest of the series reports on.</p>
<h2>Tests, before any benchmark</h2>
<p>A new fingerprint is easy to get subtly wrong in a way that looks like a result. Three things had to hold before I ran anything:</p>
<ul>
<li><b>Atom-order invariance.</b> Renumber the atoms in a molecule and the fingerprint must not move. This is the failure mode that produces fake performance: a representation that depends on input order leaks the order of the file, and files are rarely shuffled with respect to the label.</li>
<li><b>CIP sensitivity.</b> Two enantiomers must give different "r" fingerprints and identical "p" ones. If they don't, the chirality channel isn't wired up.</li>
<li><b>E/Z sensitivity.</b> Same test for double-bond geometry, which is the clearest case of information that belongs to a bond and has no atom to live on.</li>
</ul>
<p>All three pass, which is the only reason the next four posts are worth reading. A negative result from untested code is not a result.</p>
<h2>What the comparison has to be against</h2>
<p>The baseline is <a href="https://github.com/scikit-fingerprints/scikit-fingerprints">scikit-fingerprints</a> 2.1.0 — ECFP at radius 2, 4 and 6, FCFP4, Atom Pair, topological torsion, the RDKit fingerprint, Avalon, MAP4, MACCS and Lingo — with the ECFP4 count fingerprint as the reference everything is measured against, and ECFP4 at 4096 bits included as a width control. That control turns out to be the whole story of post 41.</p>
<p>Eight MoleculeNet datasets, scaffold splits, a random forest and a linear model, no hyperparameter tuning for anyone. The next post is the first result: bonds alone, against atoms alone.</p>
