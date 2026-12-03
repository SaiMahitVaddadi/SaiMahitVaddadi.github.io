---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-03",
 "title": "A split card, and the audit that fills it in",
 "slug": "a-split-card",
 "order": 54,
 "read_minutes": 7,
 "thread": "space",
 "icon": "a-split-card",
 "description": "Four integrity checks that should return exactly zero, a leakage ratio against the random baseline, mechanism coverage against a group-null, and three baselines that catch a split which looks hard and isn't. If the audit fails you change the split, never the model.",
 "dek_html": "Four integrity checks that should return exactly zero, a leakage ratio against the random baseline, mechanism coverage against a group-null, and three baselines that catch a split which looks hard and isn't. If the audit fails you change the split, never the model.",
 "blurb": "Four integrity checks that should return exactly zero, a leakage ratio against the random baseline, and three baselines that catch a split which looks hard and isn't."
}
---
<p>A split is a claim, and the previous post was about which claim each kind makes. This one is the paperwork: what you have to measure before the claim is worth anything, and what you write down so a reader can check it.</p>
<p>The rule that makes the whole thing work: <b>if the audit finds leakage above your target, you change <i>k</i> or the cutoff. You never change the model.</b> The moment the model is adjusted in response to the audit, the audit has become part of training and the test set is spent.</p>
<h2>Integrity: four numbers that must be zero</h2>
<p>Not small — zero. Each is a bug if it isn't.</p>
<ul>
<li><b>Shared <code>reaction_id</code> across folds.</b> Non-zero means a conformer ensemble spans train and test.</li>
<li><b>Shared undirected reaction key.</b> Non-zero means a reaction appears in one fold and its reverse in another.</li>
<li><b>Shared scaffold key</b>, where the split claims to be a scaffold split. Non-zero means the grouping didn't hold.</li>
<li><b>Map-invariance of the key.</b> Re-serialise a sample of reactions with shuffled atom-map integers and re-derive their keys; any key that changes means you are grouping on numbering rather than chemistry. Test this before trusting a single group count.</li>
</ul>
<p>The fourth is the one people skip, and it is the one that silently inflates group counts: two serialisations of the same reaction differ in their map integers, and a key that isn't invariant to relabelling will treat them as different chemistry.</p>
<p>A related caution on the keys themselves: a Weisfeiler–Leman hash is a <em>key</em>, not a proof of isomorphism. If a group looks suspiciously large, compare a canonical form for a sample of its members rather than trusting the hash.</p>
<h2>Leakage ratio: how close is the nearest training reaction?</h2>
<p>Integrity checks catch exact leaks. The soft ones need a distance: for each test reaction, the similarity to its nearest training reaction, summarised as a distribution and divided by the same quantity under a random split of the same data.</p>
<p>A ratio near 1 means the split is doing nothing, whatever it is called. This is also the check that catches the high-<i>k</i> singleton regime from the last post, where a scaffold split has quietly become a random split while keeping its name.</p>
<p>Report the distribution, not just the median. A split can have a respectable median distance and a fat tail of near-duplicates, and that tail is where the optimistic part of the test score lives.</p>
<h2>Coverage: is the test set chemistry or an accident?</h2>
<p>A structural split redistributes mechanism classes whether you want it to or not. Compare the mechanism composition of each fold against a <b>group-null</b> — the distribution you would get by assigning whole groups at random — with a chi-squared test, rather than against a row-level null, which ignores that groups move as units and will flag significance everywhere.</p>
<p>What you are looking for is a test fold that has accidentally become one mechanism. That is a legitimate experiment if you meant it, and a misleading headline number if you didn't.</p>
<h2>Three baselines, which are cheaper than the model</h2>
<p>Every split gets these before anything is trained:</p>
<ul>
<li><b>Constant</b> — predict the training mean. Sets the scale of the label's own spread.</li>
<li><b>Mechanism mean</b> — predict each test reaction's mechanism-class mean from training. If the model barely beats this, the model is a lookup table for mechanism type.</li>
<li><b>Nearest neighbour</b> — predict the label of the nearest training reaction. This is the leakage ratio expressed in the units of the task: a strong nearest-neighbour baseline on a split you called hard means the split isn't.</li>
</ul>
<p>These three catch the failure that benchmark tables are worst at showing — a split that looks hard because error went up, when error went up because the label distribution shifted rather than because the chemistry did. <a href="../which-reaction-split-is-hard/">Holding out the top 20% of the label</a> cost 2.5–3.5× while every structural split cost at most 1.7×, and only the baselines tell those two apart.</p>
<h2>The card</h2>
<p>One per split, published with the numbers it produced:</p>
<table>
<thead><tr><th>Field</th><th>Why a reader needs it</th></tr></thead>
<tbody>
<tr><td>Key type: CGR or per-side; directed or undirected</td><td>Per-side and CGR keys are different equivalence relations</td></tr>
<tr><td>Depth <i>k</i>, cutoff, fingerprint</td><td>The dial settings the result depends on</td></tr>
<tr><td>Mechanism-label convention</td><td>The three disagree on 73% of rows</td></tr>
<tr><td>Achieved fold fractions</td><td>Oversized groups make the target unreachable; the miss is data</td></tr>
<tr><td>Largest-group share</td><td>Says whether one class dominates the split</td></tr>
<tr><td>The four integrity zeros</td><td>Evidence the split is what it says</td></tr>
<tr><td>Leakage ratio vs the random baseline</td><td>Whether the split moved anything</td></tr>
<tr><td>The three baselines</td><td>Whether a higher error means harder chemistry</td></tr>
<tr><td>Seeds, and group-order randomisation</td><td>Largest-first assignment biases rare chemistry into test</td></tr>
</tbody>
</table>
<h2>Evaluate over groups, not rows</h2>
<p>One last thing that is easy to get wrong after doing everything else right: when you bootstrap the test error, resample <b>test groups</b>, not test rows. Rows inside a group are not independent — that was the entire premise of grouping them — so a row bootstrap reports a confidence interval that is too narrow, on a split specifically built to make rows dependent.</p>
<p>A number is worth what its audit is worth. All of the above costs less than one training run, and unlike the training run it tells you what the next number means.</p>
