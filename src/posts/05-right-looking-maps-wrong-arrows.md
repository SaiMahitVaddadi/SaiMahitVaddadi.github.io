---
{
 "title": "A right-looking map can push electrons the wrong way",
 "slug": "right-looking-maps-wrong-arrows",
 "order": 5,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "maps",
 "icon": "right-looking-maps-wrong-arrows",
 "hero": "fig/p5_pmech.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "I infer curved arrows from atom maps. Matching Kekulé structures took clean arrow sets on PMechDB from 88.1% to 96.6%, and wrong mapper maps need a median of two extra bond changes to explain the same reaction.",
 "dek_html": "I infer curved arrows from atom maps. Matching Kekulé structures took clean arrow sets on PMechDB from 88.1% to 96.6%, and wrong mapper maps need a median of two extra bond changes to explain the same reaction.",
 "blurb": "I infer curved arrows from atom maps. Matching Kekulé structures took clean arrow sets on PMechDB from 88.1% to 96.6%, and wrong mapper maps need a median of two extra bond changes to explain the same reaction."
}
---
<p>An atom map is a hypothesis about a mechanism. Once you say which atom became which, the bonds that broke and formed are fixed, and so — for a single elementary step — are the curved arrows. InteractiveRxn uses that: give it a mapped reaction and it infers the arrows from the net change in bonds, charges and lone pairs. No transition state, just electron bookkeeping.</p>
<p>That makes the arrows a good lie detector for maps. Two results:</p>
<ol>
<li><strong>The bookkeeping has to be done on Kekulé structures.</strong> Counting an aromatic bond as 1.5 broke arrow pushing whenever a ring gained or lost aromaticity. Fixing that took clean arrow sets on 1,336 PMechDB polar steps from <strong>88.1% to 96.6%</strong>.</li>
<li><strong>Wrong maps describe more complicated reactions.</strong> Across 3,869 wrong mapper maps on my gold sets that still give a valid arrow set, two-thirds need <em>more</em> bond changes than the gold map — a median of two extra.</li>
</ol>
<h2>What "clean" means</h2>
<p><a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10966657/">PMechDB</a> is a curated set of polar elementary steps, each drawn by a chemist with arrows. I can't redistribute its steps (the licence is non-commercial, no-derivatives), so I only publish counts. Each row is known to be one polar step, so a good pipeline — map it, then infer arrows — should produce a clean single-step arrow set: every moving electron pair has a partner, the changed bonds form one connected centre, and there are 1–4 arrows.</p>
<figure class="rxf" data-rxfig="fig/p5_pmech.json"><noscript><img loading="lazy" alt="Clean arrow sets on PMechDB, and extra bond changes in wrong maps" src="fig/p5_arrows.png" /></noscript><figcaption>Figure 1. Share of PMechDB polar steps for which the map-then-infer pipeline gives a clean arrow set.</figcaption></figure>
<figure class="rxf" data-rxfig="fig/p5_extra.json"><figcaption>Figure 2. For wrong heavy-atom maps (all eight mappers, all three gold sets) that still give arrows, the number of bond changes the wrong map needs minus the number the gold map needs.</figcaption></figure>
<p>The first run gave 88.1% (1,177/1,336). Reading the failures, most involved rings that change aromaticity — an electrophilic attack on an arene, a rearomatising deprotonation. With aromatic bonds as 1.5 the bond-order change was ±0.5, which no whole electron pair can account for. The fix: enumerate the Kekulé forms of each side (same charges) and pick the pair whose bond orders differ least, then push arrows between whole bonds. That's 96.6% (1,290/1,336). Of the 46 that are still not clean, 27 need more than four arrows (a wrong map, or a step drawn to a resonance form), 11 have maps that aren't usable, 7 leave electron pairs unmatched and 1 has a disconnected centre. Indigo's automapper feeding the same code gives 7.4% — the arrows can only be as good as the map.</p>
<h2>Wrong maps make busier reactions</h2>
<p>On my gold sets I know the right map, so I can compare the arrows a mapper's wrong map implies with the true ones. For the 3,869 wrong heavy-atom maps that still give an arrow set:</p>
<table>
<thead>
<tr>
<th>gold set</th>
<th>wrong maps</th>
<th>bond changes, gold map (median)</th>
<th>bond changes, wrong map (median)</th>
<th>wrong map needs more</th>
</tr>
</thead>
<tbody>
<tr>
<td>RGD1</td>
<td>2,268</td>
<td>4</td>
<td>7</td>
<td>70%</td>
</tr>
<tr>
<td>RDB7</td>
<td>907</td>
<td>5</td>
<td>7</td>
<td>66%</td>
</tr>
<tr>
<td>Patent</td>
<td>694</td>
<td>10</td>
<td>12</td>
<td>60%</td>
</tr>
</tbody>
</table>
<p>That's the signature of a mapper picking the wrong one of several plausible correspondences: to turn the reactants into the products under the wrong pairing, the reaction has to break and re-form bonds the real chemistry leaves alone. It also suggests a cheap plausibility check you can run without any reference: <strong>if two candidate maps both balance, prefer the one that needs fewer bond changes</strong> (the minimum-chemical-distance principle that MCD mappers are built on).</p>
<p>It's not a proof of anything: 20% of the wrong maps need the same number of changes, and 13% need fewer.</p>
<figure class="rxf" data-rxfig="fig/p5_rxn.json"><figcaption>Figure 3. Three textbook reactions from InteractiveRxn's Mechanism section, each with the gold map (left) and one mapper's wrong map (right), arrows inferred from each map. The Diels–Alder (6 → 8 bond changes) and the aldol (4 → 6) get busier under the wrong map; the Claisen gets simpler (6 → 4) — one of the 13% that need fewer.</figcaption></figure>
<h2>Balancing patents to get any arrows at all</h2>
<p>Patent reactions are usually unbalanced: by-products are left out and reagents only partly mapped. Arrow pushing needs every atom accounted for, so in the InteractiveRxn viewer I now balance them before inferring arrows: reactant atoms that never reach the product become by-products (cut bonds capped with H), reagents with no atom in the product are dropped, and H⁺ / H₂ close the charge and hydrogen counts. That gives arrows for 286 of the 287 gold patent reactions that had none — with a note on the page that the balance is mine, not the patent's. (Most only needed H₂, so many of them read like reductions. That's a limitation worth knowing about.)</p>
<h3>Reproduce it</h3>
<p><code>backend/src/interactiverxn/analysis/electron_flow.py</code> (<code>_consistent_kekule</code>), <code>examples/pmechdb/run_arrows.py</code> with counts in <code>results/pmechdb_arrows.json</code>, and <code>examples/blog_series/centre_size.py</code> for Figure 2.</p>
