---
{
 "title": "Eight atom mappers, 2,100 reactions, and the rule-based one wins",
 "slug": "eight-atom-mappers",
 "order": 2,
 "date": "2026-12-01",
 "read_minutes": 4,
 "thread": "maps",
 "icon": "eight-atom-mappers",
 "hero": "fig/p2_heavy_vs_allh.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "On elementary steps, the graph-based AtomMap gets 82% of RGD1 maps exactly right against at most 73% for any learned mapper. Ask for every hydrogen too and everyone loses ground.",
 "dek_html": "On elementary steps, the graph-based AtomMap gets 82% of RGD1 maps exactly right against at most 73% for any learned mapper. Ask for every hydrogen too and everyone loses ground.",
 "blurb": "On elementary steps, the graph-based AtomMap gets 82% of RGD1 maps exactly right against at most 73% for any learned mapper. Ask for every hydrogen too and everyone loses ground."
}
---
<p>Every reaction model that does anything mechanistic — reaction centres, templates, arrow pushing, CGR fingerprints — quietly assumes the atom map is right. Most of those maps come from a learned mapper, usually RXNMapper, and most people never check them, because checking needs a reference map you trust. So I built one, ran eight mappers against it, and scored them three different ways.</p>
<p>Two results:</p>
<ul>
<li><strong>On elementary steps, the rule-and-graph mapper wins.</strong> AtomMap (<a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6441094/">Jaworski et al. 2019</a>, Grzybowski group) maps 987 of 1,200 RGD1 steps exactly right on heavy atoms (82%). The best learned mapper, RXNMapper v2, gets 874 (73%). On RDB7 it's 317/400 (79%) against 290 (72%).</li>
<li><strong>Hydrogens are where maps break.</strong> Require every hydrogen to land where the reference says and RXNMapper falls from 69% to 51% on RGD1, LocalMapper from 72% to 59%. AtomMap falls too, from 82% to 69%, and almost all of that drop is in big steps where five or more bonds change.</li>
</ul>
<h2>The reference maps</h2>
<p>You can't grade a mapper against another mapper. I used reactions whose maps are correct <em>by construction</em>:</p>
<table>
<thead>
<tr>
<th>Set</th>
<th>Reactions</th>
<th>Why the map is trustworthy</th>
</tr>
</thead>
<tbody>
<tr>
<td><a href="https://doi.org/10.1038/s41597-023-02043-z">RGD1</a></td>
<td>1,200 elementary CHNO steps</td>
<td>enumerated by graph edits from a fixed atom set; the map is the enumeration</td>
</tr>
<tr>
<td><a href="https://doi.org/10.1038/s41597-022-01529-6">RDB7</a></td>
<td>400 elementary steps</td>
<td>same atom set carried through double-ended TS searches</td>
</tr>
<tr>
<td>Patent-style (<a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6441094/">Jaworski et al. 2019</a>)</td>
<td>500 reactions</td>
<td>expert-curated maps of real organic chemistry</td>
</tr>
</tbody>
</table>
<p>The first two are off-distribution for tools trained on USPTO. That's the point: a learned mapper used on mechanism data, combustion data or enumerated networks sees exactly this kind of chemistry.</p>
<h2>Three ways to be right</h2>
<ul>
<li><strong>Heavy atoms:</strong> the heavy-atom correspondence matches the reference, up to symmetry-equivalent atoms.</li>
<li><strong>Every atom with H:</strong> heavy atoms right <em>and</em> every hydrogen goes where the reference says. Learned mappers read implicit-H SMILES, so the hydrogens are placed the way most software places them (a moved H is assigned to the atom it leaves), then compared bond by bond.</li>
<li><strong>Reaction centre:</strong> the set of atoms whose bonds, charge or radical state change matches the reference.</li>
</ul>
<h2>The headline</h2>
<figure class="rxf" data-rxfig="fig/p2_heavy_vs_allh.json"><noscript><img loading="lazy" alt="Heavy-atom vs every-atom accuracy for eight mappers on RGD1 and RDB7" src="fig/p2_heavy_vs_allh.png" /></noscript><figcaption>Figure 1. Filled dots: heavy atoms right. Open dots: every hydrogen right too. Rust = rule/graph-based, blue = learned.</figcaption></figure>
<table>
<thead>
<tr>
<th>Mapper</th>
<th>RGD1 heavy</th>
<th>RGD1 with H</th>
<th>RDB7 heavy</th>
<th>Patent heavy</th>
</tr>
</thead>
<tbody>
<tr>
<td>AtomMap</td>
<td><strong>987</strong> (82%)</td>
<td><strong>831</strong> (69%)</td>
<td><strong>317</strong> (79%)</td>
<td>427 (85%)</td>
</tr>
<tr>
<td>RXNMapper v2</td>
<td>874 (73%)</td>
<td>638 (53%)</td>
<td>290 (72%)</td>
<td><strong>430</strong> (86%)</td>
</tr>
<tr>
<td>LocalMapper</td>
<td>869 (72%)</td>
<td>713 (59%)</td>
<td>259 (65%)</td>
<td>402 (80%)</td>
</tr>
<tr>
<td>RXNMapper 0.5</td>
<td>831 (69%)</td>
<td>613 (51%)</td>
<td>244 (61%)</td>
<td>405 (81%)</td>
</tr>
<tr>
<td>AgaveChem</td>
<td>691 (58%)</td>
<td>602 (50%)</td>
<td>228 (57%)</td>
<td>349 (70%)</td>
</tr>
<tr>
<td>Chytorch-RxnMap</td>
<td>555 (46%)</td>
<td>429 (36%)</td>
<td>198 (50%)</td>
<td>392 (78%)</td>
</tr>
<tr>
<td>Indigo</td>
<td>100 (8%)</td>
<td>69 (6%)</td>
<td>55 (14%)</td>
<td>165 (33%)</td>
</tr>
</tbody>
</table>
<p>(rxnutils wraps RXNMapper and gives identical numbers, so I've left it out of the table.)</p>
<p>Three things I take from this:</p>
<ol>
<li><strong>"Learned beats rules" is a training-distribution statement.</strong> On patent chemistry the learned mappers and AtomMap are level (86% vs 85%). Move to elementary steps and every learned tool loses 7–20 points; Chytorch loses 32. AtomMap barely moves. It solves a graph problem, so it doesn't care where the chemistry came from.</li>
<li><strong>Old rule-based doesn't mean good.</strong> Indigo's automapper, also rule-based, is far behind everyone. The algorithm matters more than the family label.</li>
<li><strong>The failures are silent.</strong> Every one of these outputs parses and balances. Nothing in a wrong map tells you it's wrong.</li>
</ol>
<h2>Where the hydrogens go missing</h2>
<figure class="rxf" data-rxfig="fig/p2_by_bond_changes.json"><noscript><img loading="lazy" alt="AtomMap accuracy by number of bonds broken and formed" src="fig/p2_by_bond_changes.png" /></noscript><figcaption>Figure 2. AtomMap on RGD1, split by how many bonds the step breaks (b) and forms (f).</figcaption></figure>
<p>For steps with one to four bond changes, AtomMap's heavy-atom and every-atom numbers are almost the same — it gets the hydrogens right when it gets the heavy atoms right. The big steps are different: of the 249 RGD1 steps with five or more bond changes, AtomMap maps 202 (81%) correctly on heavy atoms but only 53 (21%) with every hydrogen. Those are the steps where hydrogens shuffle between atoms in ways that heavy-atom H <em>counts</em> cannot show — the H count on every atom can come out the same before and after, so the step is invisible to anyone who only writes implicit hydrogens.</p>
<p>That last point deserves its own warning: <strong>if your data writes <code>[CH2:4]</code>, the two hydrogens are a count, not atoms.</strong> No mapper can tell you which one moved, however good it is.</p>
<figure class="rxf" data-rxfig="fig/p2_rxn.json"><figcaption>Figure 3. RDB7 step RDB7_b97d3_1731 from my hydrogen study. Left: the published map, every hydrogen explicit. Right: the same heavy-atom map once the hydrogens are left implicit and re-assigned the usual way. Both need eight bond changes; the hydrogen that moves is different, and so are the arrows. Drawn with InteractiveRxn's renderer from its electron-flow output.</figcaption></figure>
<h2>What I'd do with this</h2>
<ul>
<li>If you're mapping elementary steps, mechanism data or anything enumerated, try a graph-based mapper before reaching for a transformer. AtomMap is slow on a long tail (15 of my reactions hit a 30-second limit and are counted wrong), but it's right more often.</li>
<li>Score with hydrogens if your downstream task cares about them (arrow pushing, H-transfer barriers, CGRs). Heavy-atom accuracy overstates how usable the maps are.</li>
<li>Don't trust a single mapper on chemistry it wasn't trained on. The next post shows a cheap way to tell which maps to keep.</li>
</ul>
<h3>Reproduce it</h3>
<p>The gold sets, runners and scores are in my InteractiveRxn repo: <code>examples/atom_mapping_gold/</code> (gold sets, <code>compare_gold.py</code>, <code>score_all_h.py</code>) and <code>results/mapping_three_ways.json</code> (every per-reaction score). AtomMap is OCaml; <code>examples/atom_mapping/run_atommap.py</code> has the build notes.</p>
<p>References: <a href="https://doi.org/10.1126/sciadv.abe4166">RXNMapper</a> (Schwaller et al. 2021), <a href="https://doi.org/10.1038/s41467-024-46364-y">LocalMapper</a> (Chen et al. 2024), <a href="https://doi.org/10.1038/s41597-023-02043-z">RGD1</a> (Zhao et al. 2023), <a href="https://doi.org/10.1038/s41597-022-01529-6">RDB7</a> (Spiekermann et al. 2022).</p>
