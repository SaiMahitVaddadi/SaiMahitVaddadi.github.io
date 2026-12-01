---
{
 "title": "A Butina cutoff is not a dial",
 "slug": "a-butina-cutoff-is-not-a-dial",
 "order": 19,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "space",
 "icon": "a-butina-cutoff-is-not-a-dial",
 "hero": "fig/p19_depth.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "On 12 toy OH + R–H abstractions, a depth-k reaction-centre scaffold gave 1, 6, 11 and 12 groups for k = 0–3; centre-rooted R1 similarities took only two values, so any cutoff gave 6 clusters or 1; and DRFP needed a distance cutoff above 0.5 before two reactions shared a cluster.",
 "dek_html": "On 12 toy OH + R–H abstractions, a depth-k reaction-centre scaffold gave 1, 6, 11 and 12 groups for k = 0–3; centre-rooted R1 similarities took only two values, so any cutoff gave 6 clusters or 1; and DRFP needed a distance cutoff above 0.5 before two reactions shared a cluster.",
 "blurb": "On 12 toy OH + R–H abstractions, a depth-k reaction-centre scaffold gave 1, 6, 11 and 12 groups for k = 0–3; centre-rooted R1 similarities took only two values, so any cutoff gave 6 clusters or 1; and DRFP needed a distance cutoff above 0.5 before two reactions shared a cluster."
}
---
<p>A split makes a promise: the test set asks something the training set doesn't answer. For molecules that promise is usually a scaffold or a Butina cluster. For reactions the obvious keys are the reaction centre and a reaction fingerprint, and both come with a dial: the depth k of the scaffold, or the Butina cutoff. This post is about how those dials actually behave. It uses 12 toy reactions from the Reaction Splitting Lab (an interactive page I built alongside the reaction-aware splitting lesson; it isn't public yet), so the numbers are illustrations, not measurements on a real dataset.</p>
<h2>The toy set</h2>
<p>Twelve OH + R–H abstractions with every hydrogen explicit and mapped (RGD1-style): methane; ethane; propane at C1 and C2; butane at C1 and C2; isobutane at the methyl and the tertiary carbon; methanol; dimethyl ether; ethanol at the alpha and the methyl carbon. Every reaction has the same centre: a carbon, the moving hydrogen and the oxygen.</p>
<h2>Result 1: the depth-k scaffold is a staircase</h2>
<figure class="rxf" data-rxfig="fig/p19_depth.json"><figcaption>Figure 1. Distinct depth-k scaffolds (the condensed graph of reaction cut k bonds out from the centre, hashed). Hover a bar for what each step can see.</figcaption></figure>
<p>At k = 0 all 12 reactions are one group and no split is possible. At k = 1 the scaffold sees the carbon's substitution: 6 groups, one of which holds the five primary C–H abstractions. At k = 2 it sees beta substituents and 11 groups remain (propane-1 and butane-1 still merge); from k = 3 every reaction is alone, and the "scaffold split" has become a random split. The informative rungs are the first two.</p>
<p>That matters for RGD1, which was enumerated to be unique one bond out from the reacting atoms. My prediction, not yet measured, is that a depth-1 scaffold split of RGD1 returns mostly singletons, so anything finer is random in disguise and the useful keys sit at k = 0 or at the mechanism level.</p>
<h2>Result 2: a cutoff can be a cliff</h2>
<figure class="rxf" data-rxfig="fig/p19_cutoff.json"><figcaption>Figure 2. Number of Butina clusters on the 12 reactions as the distance cutoff grows. DRFP computed here; centre-rooted R1 from the Lab, where every pair of reactions is at distance 0 or about 0.29.</figcaption></figure>
<ul>
<li><strong>Centre-rooted R1</strong> has only two pairwise distances, 0 and ≈0.29. Any cutoff below 0.29 returns the same 6 clusters (the k = 1 scaffold groups again); any cutoff above it returns one. The habitual 0.35 would tell you the dataset is a single cluster.</li>
<li><strong>DRFP</strong> calls these reactions nearly unrelated: the most similar pair is 0.47 and the median 0.13. Every cutoff up to 0.5 gives 12 singletons; the clusters only merge between 0.55 and 0.9.</li>
</ul>
<p>So before choosing a cutoff I plot the pair-distance histogram and the cluster count and largest-cluster size against the cutoff, and pick a value on a plateau, not at a step.</p>
<h2>Result 3: Butina leaks, components chain</h2>
<p>Butina promises only that every member is within the cutoff of its leader. Two members of different clusters can still be closer than the cutoff: a leak across the split. Connecting every pair under the cutoff and taking connected components can't leak, but one bridging reaction can merge two big groups, and the largest component often swallows much of the data. Whichever I use, I report the cross-split nearest-neighbour similarity alongside the model's error. Then I fill folds with whole groups, largest first; when one group holds most of the data, the split can't hit its target sizes, and it should say so rather than cut the group.</p>
<p class="post-code mono">Code: InteractiveRxn <code>examples/reaction_cliffs/toy.py</code> (DRFP sweep); the depth-k and R1 numbers come from the Lab's lesson code.</p>
