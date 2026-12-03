---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-03",
 "title": "Six ways to split a reaction dataset, and what each one is promising",
 "slug": "what-a-split-is-promising",
 "order": 53,
 "read_minutes": 7,
 "thread": "space",
 "icon": "what-a-split-is-promising",
 "description": "A split is a claim about which question your test error answers. Random by row leaks TS conformers; random by reaction leaks the reverse direction; a mechanism-class split depends on a label convention that disagrees with itself on 73% of rows. Six rungs, and what each one actually removes.",
 "dek_html": "A split is a claim about which question your test error answers. Random by row leaks TS conformers; random by reaction leaks the reverse direction; a mechanism-class split depends on a label convention that disagrees with itself on 73% of rows. Six rungs, and what each one actually removes.",
 "blurb": "A split is a claim about which question your test error answers. Six rungs, from random-by-row up to a two-stage scaffold-then-cluster split, and the leak each one closes."
}
---
<p>Two earlier posts measured splits: <a href="../which-reaction-split-is-hard/">how much each one actually hurts</a>, and <a href="../datasets-are-a-handful-of-centres/">how few reaction centres most datasets contain</a>. This one is upstream of both. Before you can ask whether a split is hard, you have to say what it is promising — because a test score is only an answer to the question the split asked.</p>
<p>There is a ladder here, and most reaction work sits on the bottom rung without saying so.</p>
<h2>The ladder</h2>
<table>
<thead><tr><th>Split</th><th>Closes</th><th>Answers</th></tr></thead>
<tbody>
<tr><td><b>1. Random by row</b></td><td>nothing</td><td>"how well do I interpolate inside this exact table?"</td></tr>
<tr><td><b>2. Random by <code>reaction_id</code></b></td><td>the TS-conformer leak</td><td>"…on reactions I have seen, in geometries I haven't"</td></tr>
<tr><td><b>3. By undirected reaction key</b></td><td>the forward/reverse leak</td><td>"…on transition states I have seen from the other side"</td></tr>
<tr><td><b>4. By mechanism class</b></td><td>same-mechanism neighbours</td><td>"can I predict a mechanism type I was never trained on?"</td></tr>
<tr><td><b>5. Depth-<i>k</i> scaffold group</b></td><td>same local reaction environment</td><td>"new substrates, known chemistry — at a stated radius"</td></tr>
<tr><td><b>6. Scaffold groups, then Butina over them</b></td><td>near-identical scaffolds either side of the wall</td><td>as 5, with the near-misses closed too</td></tr>
</tbody>
</table>
<h2>Rungs 2 and 3 are leaks, not choices</h2>
<p><b>TS conformers.</b> Several rows can come from one reaction — a conformer ensemble around one transition state. They share a condensed graph and very nearly share a label. Split by row and the same reaction appears on both sides, at which point the model is being scored on memorisation. Grouping by <code>reaction_id</code> is the minimum, and it is not optional.</p>
<p><b>Direction.</b> A forward reaction and its reverse describe <em>one</em> transition state. Key them separately and the reverse lands in the other fold, which is the cleanest leak in reaction data: the test item is the training item read backwards. The fix is an undirected key — the lexicographic minimum of the forward and reverse keys — and it costs one line.</p>
<p>Neither of these is a judgement about generalisation. They are bookkeeping, and a benchmark that skips them is reporting a number about itself.</p>
<h2>Rung 4 depends on a convention that disagrees with itself</h2>
<p>Splitting by mechanism class looks principled, and it inherits whatever the class labels mean. In our notation there are three bNfM-style conventions available — <code>label</code>, <code>label_heavy</code> and <code>bnfm</code> — and <b>they disagree on 73.0% of rows</b>.</p>
<p>That is not a rounding difference; it is three different partitions of the same data wearing one name. Any split built on them inherits the disagreement, any two papers that pick differently are not comparable, and nobody can tell from the methods section which was used. Pick one, name it in the split's metadata, and don't compare numbers across conventions.</p>
<h2>Rung 5 has a dial, and both ends are degenerate</h2>
<p>The depth-<i>k</i> scaffold key is the interesting one: take the reacting atoms, keep everything within <i>k</i> bonds, hash it, and group reactions that share the key. It is the reaction analogue of a Bemis–Murcko scaffold split, with <i>k</i> as an explicit radius rather than a convention.</p>
<p>Both ends fail, in opposite ways:</p>
<ul>
<li><b>Low <i>k</i>: giant groups.</b> At depth 0 one group can be most of the dataset — hydrogen transfer is the obvious case — and an 80/10/10 target becomes impossible. Three honest responses: split that group at the next depth and assign the pieces together as a family; keep it in training and state that the test set covers everything except the dominant class; or use a finer key for that group alone. Whichever you choose, it goes in the split's metadata, and you report the fractions you actually achieved rather than quietly rebalancing.</li>
<li><b>High <i>k</i>: singletons.</b> Nearly every reaction becomes its own group, and the scaffold split degenerates into a random split while still being called a scaffold split. The audit catches this — the leakage ratio returns to the random baseline — and you should believe the audit over the name.</li>
</ul>
<p>One more trap in between: deterministic largest-first assignment concentrates rare scaffolds in the test set. That is a feature if you are measuring extrapolation and a bug if you are estimating deployment error. Randomise group order within size strata, run several seeds, and say which you did.</p>
<h2>Rung 6, and why clustering the groups is the cheap way</h2>
<p>A scaffold split guarantees that two reactions sharing a key can never be separated. It does not stop two <em>nearly</em> identical scaffolds from landing on opposite sides. A second stage fixes that: cluster the groups, not the rows.</p>
<p>Clustering groups rather than rows is cheaper whenever there are fewer groups than rows, and it carries a guarantee: a cluster boundary can never cut through a scaffold group, because the group is the unit being clustered. One representative fingerprint per group stands in for all of its rows, since they share a shell by construction.</p>
<p>Two cautions inherited from elsewhere in this series: Butina's cluster count <a href="../a-butina-cutoff-is-not-a-dial/">jumps across narrow cutoff ranges</a> rather than sliding, so report a sweep and not a threshold; and whatever the fingerprint cannot see, the clustering cannot separate — if the fingerprint is blind to the reacting centre you are clustering substrates, not reactions.</p>
<h2>Sweep, don't pick</h2>
<p>The honest version of all this is not to choose one split. Build a grid over <i>k</i> and a few cutoffs, train the same model on every one, and plot test error against the test set's median distance to its nearest training reaction. The slope of that curve is the model's generalisation gradient, and it says more than any single number on any single split.</p>
<p>If the curve comes out flat, there are exactly two explanations: the model is robust, or your splits never moved the distance. Rule out the second first — the next post is the audit that lets you.</p>
