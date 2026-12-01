---
{
 "title": "Two mappers agreeing beats any single mapper's confidence",
 "slug": "mapper-agreement-beats-confidence",
 "order": 3,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "maps",
 "icon": "mapper-agreement-beats-confidence",
 "hero": "fig/p3_slope.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "When two independent atom mappers return the same map, it is right far more often than when they disagree. A two-tool gate keeps 71% of RGD1 steps at 74% fully correct, against 69% for the best single tool.",
 "dek_html": "When two independent atom mappers return the same map, it is right far more often than when they disagree. A two-tool gate keeps 71% of RGD1 steps at 74% fully correct, against 69% for the best single tool.",
 "blurb": "When two independent atom mappers return the same map, it is right far more often than when they disagree. A two-tool gate keeps 71% of RGD1 steps at 74% fully correct, against 69% for the best single tool."
}
---
<p>The previous post ended with a problem: atom maps fail silently. A wrong map parses, balances and looks fine. So how do you decide which maps to keep when you have no reference?</p>
<p>The obvious answer is the mapper's own confidence score. RXNMapper reports one. On my gold sets it didn't separate right maps from wrong ones well enough to use as a filter. What did work is much dumber: <strong>run two independent mappers and keep the reactions where they agree.</strong></p>
<h2>Agreement as a signal</h2>
<p>For every pair of mappers I counted, on the 1,200 RGD1 steps, how often one tool of the pair is right when its partner returns the same map, and how often when it doesn't. (Agreement means the same heavy-atom correspondence, so when two tools agree they are both right or both wrong; in the disagree column I score the first tool of each pair.) I left out the RXNMapper/rxnutils pair: rxnutils wraps RXNMapper, they agree 99.8% of the time, and they are not two votes.</p>
<p>Pooled over the remaining pairs:</p>
<table>
<thead>
<tr>
<th></th>
<th>partner agrees</th>
<th>partner disagrees</th>
</tr>
</thead>
<tbody>
<tr>
<td>right on heavy atoms</td>
<td>87.2% (12,889 / 14,779)</td>
<td>30.4% (5,357 / 17,621)</td>
</tr>
<tr>
<td>right with every hydrogen</td>
<td>69.6% (10,288 / 14,779)</td>
<td>26.8% (4,723 / 17,621)</td>
</tr>
</tbody>
</table>
<figure class="rxf" data-rxfig="fig/p3_slope.json"><noscript><img loading="lazy" alt="Agreement vs correctness for every mapper pair" src="fig/p3_agreement.png" /></noscript><figcaption>Figure 1. Each line is a pair of mappers; the left end is how often a tool is right when its partner disagrees, the right end when it agrees. Switch between every-atom and heavy-atom scoring; hover a line for the pair.</figcaption></figure>
<figure class="rxf" data-rxfig="fig/p3_gate.json"><figcaption>Figure 2. Coverage (share of steps given a map) against precision (share of those maps fully right, hydrogens included). Each gate starts at its single tool and moves to its agreed subset.</figcaption></figure>
<p>Almost every line in Figure 1 goes up steeply. The flattest ones start from AtomMap: when it disagrees with a partner, AtomMap is still right with every hydrogen 57–60% of the time, because the partner is usually the one that's wrong. The only line that goes down is AtomMap with Indigo (60% when they agree, 70% when they don't), and they agree on just 111 steps — Indigo agrees with almost nobody, so its votes carry little information.</p>
<h2>The gate</h2>
<p>Turn that into a rule: <em>accept a map only when two independent tools agree; otherwise return no map.</em> On RGD1, scoring the strict measure (every hydrogen right):</p>
<table>
<thead>
<tr>
<th>strategy</th>
<th>steps given a map</th>
<th>of those, fully right</th>
</tr>
</thead>
<tbody>
<tr>
<td>RXNMapper v2 alone</td>
<td>100%</td>
<td>53% (638)</td>
</tr>
<tr>
<td>LocalMapper alone</td>
<td>100%</td>
<td>59% (713)</td>
</tr>
<tr>
<td>AtomMap alone</td>
<td>100%</td>
<td>69% (831)</td>
</tr>
<tr>
<td>LocalMapper ∧ RXNMapper v2</td>
<td>71% (852)</td>
<td>68.2% (581)</td>
</tr>
<tr>
<td>AtomMap ∧ RXNMapper v2</td>
<td>72% (864)</td>
<td>73.3% (633)</td>
</tr>
<tr>
<td><strong>AtomMap ∧ LocalMapper</strong></td>
<td><strong>71% (853)</strong></td>
<td><strong>74.2% (633)</strong></td>
</tr>
</tbody>
</table>
<p>On heavy atoms alone the AtomMap ∧ LocalMapper gate is 91% right (776 of 853).</p>
<p>The trade is explicit: you give up 29% of reactions to raise precision. Whether that's worth it depends on what a wrong map costs you. If maps feed a template extractor, a wrong map makes a wrong template that then fires on thousands of molecules — I'd take the gate. If you just need a rough reaction centre for a visualisation, maybe not.</p>
<h2>Why this works (and when it won't)</h2>
<p>Agreement is evidence because the tools fail in different ways. A transformer trained on USPTO and a graph-matching algorithm have different blind spots, so when both land on the same answer it's rarely a shared mistake. That's also the condition for it to work: <strong>the two votes must be independent.</strong> Two wrappers of the same model (RXNMapper and rxnutils), or two models trained on the same data with the same architecture, agree on their mistakes too.</p>
<p>Two caveats from the numbers:</p>
<ul>
<li>Agreement says nothing about <em>which</em> tool is right when they disagree. The disagreeing 29% still need a human, a third tool, or a "no map" answer.</li>
<li>The gate doesn't fix the hydrogen problem. Even when two tools agree on heavy atoms, about a quarter of the strict-measure maps are still wrong, because neither tool can see which hydrogen moved.</li>
</ul>
<p>In InteractiveRxn the mapping endpoint returns "no map" below the gate rather than a confident guess. I think that's the honest default for any pipeline that feeds maps into something downstream.</p>
<h3>Reproduce it</h3>
<p><code>results/mapping_three_ways.json</code> in the InteractiveRxn repo has an <code>agreement</code> block for every pair of the eight mappers on RGD1, RDB7 and the patent set, under all three measures (<code>score_all_h.py</code> builds it).</p>
