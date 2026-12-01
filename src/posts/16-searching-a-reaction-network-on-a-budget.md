---
{
 "title": "Searching a reaction network on a budget",
 "slug": "searching-a-reaction-network-on-a-budget",
 "order": 16,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "kinetics",
 "icon": "searching-a-reaction-network-on-a-budget",
 "hero": "fig/p13_calls_vs_regret.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "Lazy best-first found every lowest-barrier path in 56% of the calls needed to score the whole network; ordering unscored steps with a prior learned during the search cut that to 36% at 1.1 kcal/mol regret. Beam search was cheapest and missed 7 of 32 targets.",
 "dek_html": "Lazy best-first found every lowest-barrier path in 56% of the calls needed to score the whole network; ordering unscored steps with a prior learned during the search cut that to 36% at 1.1 kcal/mol regret. Beam search was cheapest and missed 7 of 32 targets.",
 "blurb": "Lazy best-first found every lowest-barrier path in 56% of the calls needed to score the whole network; ordering unscored steps with a prior learned during the search cut that to 36% at 1.1 kcal/mol regret. Beam search was cheapest and missed 7 of 32 targets."
}
---
<p>Once every elementary step has a cheap ML barrier, exploring a reaction network becomes a graph search, and the expensive thing is no longer DFT but the number of times you call the model (or, later, the number of steps you send to DFT). So I compared search strategies by one currency: <strong>barrier-model calls per successful path</strong>, against the exact answer.</p>
<h2>Setup</h2>
<ul>
<li><strong>Steps:</strong> every valence-conserving break-two/form-two move on an explicit-H graph, the move set YARP enumerates and RDB7 was built from. Products are sanitised and screened for strained rings; fragments stay together, so they can recombine.</li>
<li><strong>Cost:</strong> each step costs μ + σ from the five-seed barrier ensemble in the <a href="/blog/the-spread-ranks-errors/">previous post</a>. A path costs its highest step (the rate-limiting barrier), and only paths of at most three steps count.</li>
<li><strong>Reference:</strong> from each of four small starts (3-hydroxypropanal, glycine, but-3-en-2-ol, 3-oxobutanal) I scored the whole depth-3 network, keeping steps under 100 kcal/mol — between 93 and 392 species and 2,291 to 8,647 calls — and ran Dijkstra on it. Eight targets per start, 32 tasks. "Optimal" here means optimal on the model; nothing was checked by DFT.</li>
</ul>
<h2>Result 1: score lazily, and let the search learn an ordering</h2>
<figure class="rxf" data-rxfig="fig/p13_calls_vs_regret.json"><figcaption>Figure 1. Calls per successful path against mean regret (the strategy's highest-step cost minus the exact one, over the targets it found).</figcaption></figure>
<ul>
<li><strong>Lazy best-first</strong> (expand the cheapest frontier species, scoring all its steps) is exact, found all 32, and needed 2,245 calls per path against 4,016 for scoring everything — 56%.</li>
<li><strong>Best-first with an online prior</strong> scores a step only when it reaches the front of the queue; until then the step sits at a barrier guessed by a small ridge regression that starts empty and learns from every score the search has paid for. It found all 32 at 1,461 calls per path (36% of the full graph), exact 69% of the time, mean regret 1.1 kcal/mol.</li>
<li><strong>Beam search</strong> toward the target by fingerprint similarity (YARP's "product blinders" idea) was by far the cheapest, 415 calls per path, but missed 7 of 32 targets and was 4.3 kcal/mol off on the ones it found.</li>
<li><strong>MCTS</strong> with progressive widening, given 800 calls, found only 13 of 32. Three-step paths over a few hundred species are just not deep enough for tree search to pay off; it is the wrong tool until the horizon is long and the branching is huge.</li>
</ul>
<p>The online prior is the part I care about. Nothing is pre-trained: it starts predicting the running mean and is refit every 25 scores. Carrying it from one task to the next gave a smaller gain than I expected — 1,375 vs 1,412 calls per task, regret 1.8 vs 2.0 — because each task already pays for over a thousand scores, which is plenty for a linear model to learn from. Continual learning should matter more when calls are scarcer, which is the DFT-verification setting.</p>
<h2>Result 2: with no target, cheapest-first beats a depth filter, and novelty didn't help</h2>
<figure class="rxf" data-rxfig="fig/p13_discovery.json"><figcaption>Figure 2. Discovery mode: distinct species reached with every step under 90 kcal/mol and lower in enthalpy than the start (ΔH from the forward/reverse barrier difference), for 1,500 calls, up to six steps.</figcaption></figure>
<p>Expanding the cheapest frontier species first found 34.2 downhill species per start on average, against 19.0 for breadth-first with a barrier cutoff, which is what a depth-N property filter does. A count-based novelty bonus on product fragments — the textbook fix for exploration — dropped it to 29.2: it pulled the search toward unusual fragments that were mostly uphill.</p>
<h2>Caveats</h2>
<ul>
<li>Every cost is the model's. With barriers off by about 11 kcal/mol on average, "the best path" is a short list of candidates for DFT, not an answer.</li>
<li>Small starts and three steps keep the reference exact; larger systems are where lazy scoring and learned priors should matter more, and where I can no longer check them against Dijkstra.</li>
<li>The next step is the verification loop: send the top paths and the highest-σ steps on them to YARP's own TS search and DFT, and fine-tune on what comes back.</li>
</ul>
<p>You can browse the networks, the exact paths with their curved arrows, and which steps each strategy paid for on the Explore page of InteractiveRxn.</p>
<p class="post-code mono">Code: InteractiveRxn <code>backend/src/interactiverxn/explore/</code> (<code>enumerate.py</code>, <code>search.py</code>, <code>study.py --part goal|continual|discovery</code>) and <code>site/explore.html</code>; tests in <code>backend/tests/test_explore.py</code>.</p>
