---
{
 "title": "An ensemble's spread ranks its errors; it doesn't size them",
 "slug": "the-spread-ranks-errors",
 "order": 15,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "kinetics",
 "icon": "the-spread-ranks-errors",
 "hero": "fig/p12_sigma_quintiles.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "On 2,398 held-out DFT barriers, a five-member ensemble's spread was 2.5× smaller than its real error, yet the most uncertain fifth of steps were off 2.3× more than the least. Ranking each reactant's steps by μ + σ picked a slightly better first step than μ alone.",
 "dek_html": "On 2,398 held-out DFT barriers, a five-member ensemble's spread was 2.5× smaller than its real error, yet the most uncertain fifth of steps were off 2.3× more than the least. Ranking each reactant's steps by μ + σ picked a slightly better first step than μ alone.",
 "blurb": "On 2,398 held-out DFT barriers, a five-member ensemble's spread was 2.5× smaller than its real error, yet the most uncertain fifth of steps were off 2.3× more than the least. Ranking each reactant's steps by μ + σ picked a slightly better first step than μ alone."
}
---
<p>The cheapest way to use ML in an automated reaction explorer like <a href="https://github.com/Savoie-Research-Group/yarp">YARP</a> is to stop after the ML step: enumerate every break-two/form-two product, predict each barrier with a graph model (EGAT, in YARP's case), rank, and only send the top few to quantum chemistry. A natural add-on is to train five seeds and use their spread as a trust score. Before building a search on top of that, I wanted to know two things: is the spread an error bar, and does it change which step you pick?</p>
<h2>Setup</h2>
<ul>
<li><strong>Data:</strong> Grambow, Pattanaik and Green's ωB97X-D3 barriers for ~24k elementary steps of small C/H/N/O molecules (<a href="https://doi.org/10.1038/s41597-020-0460-4">Sci. Data 2020</a>), with the fold-0 split from <a href="https://github.com/hesther/reactiondatabase">Heid and Green's reaction database</a>: 21,524 training steps, 2,398 held out.</li>
<li><strong>Model:</strong> a stand-in for EGAT, because EGAT needs its own repository's code to load. Five gradient-boosted regressors on condensed-graph-of-reaction count features, each fit on a bootstrap resample with its own seed. μ is the mean, σ the spread. Held-out MAE is 10.7 kcal/mol, which is well behind published graph models on this set, so read the numbers below as being about ensembles, not about this model's accuracy.</li>
</ul>
<h2>Result 1: the spread ranks errors but undersizes them</h2>
<figure class="rxf" data-rxfig="fig/p12_sigma_quintiles.json"><figcaption>Figure 1. Held-out steps split into fifths by ensemble spread. Error grows with σ, but σ itself is much smaller than the error.</figcaption></figure>
<p>The median spread is 3.1 kcal/mol; the median ratio of real error to spread is <strong>2.5</strong>. If you read σ as "the barrier is μ ± σ", you are overconfident by more than a factor of two. Bootstrap ensembles of tree models share most of their mistakes, so their disagreement understates how wrong they are together.</p>
<p>But as a <em>ranking</em> the spread works: the Spearman correlation between σ and |error| is 0.29 — weak per step, yet the highest-σ fifth of steps are off by 16.7 kcal/mol against 7.2 for the lowest fifth. That is exactly what you want from a trust flag: not a calibrated interval, but a reliable "look at this one first". Recalibrate it (here, multiply by ~2.5) before you use it as an interval.</p>
<h2>Result 2: a pessimistic pick is a little better</h2>
<figure class="rxf" data-rxfig="fig/p12_first_pick.json"><figcaption>Figure 2. For each of 65 held-out reactants with at least eight steps (781 steps), the true DFT barrier of the step ranked first, minus the reactant's true lowest barrier.</figcaption></figure>
<p>Within a reactant the model ranks steps decently (median Spearman 0.71). Then the question a ranking-only explorer actually asks: which step do I run first? Picking the lowest μ lands within 5 kcal/mol of the true best 68% of the time. Picking the lowest <strong>μ + σ</strong> does so 71% of the time, with a mean excess of 5.3 against 6.0 kcal/mol. The optimistic μ − σ is worst of the three (65%, 6.7). Random picking is 28.8 kcal/mol off.</p>
<p>That is the winner's curse in miniature: the step with the lowest predicted barrier is disproportionately one where the model happens to be wrong-low, and adding σ pushes those down the list. The effect here is small — 65 reactants is not many and the gap between μ and μ + σ is under a kcal/mol on average — so I would not oversell it. It points the right way, it costs nothing, and it matters more once a search minimises over thousands of steps instead of one reactant's dozen, which is the next post.</p>
<h2>What I would do with this</h2>
<ul>
<li>Use σ to <em>order</em> verification work, not to report intervals.</li>
<li>Rank by μ + kσ, with k chosen on a held-out set; k = 1 already helps.</li>
<li>Check the same thing with real EGAT seeds and a reactant-grouped split before trusting it: random splits share reactants between train and test, which flatters both the model and its spread.</li>
</ul>
<p class="post-code mono">Code: InteractiveRxn <code>backend/src/interactiverxn/explore/</code> (<code>surrogate.py</code>, <code>study.py --part ranking</code>); results in <code>examples/explore/results/</code>.</p>
