---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-01",
 "title": "What a balancer does when it can't balance",
 "slug": "when-a-balancer-cant-balance",
 "order": 25,
 "read_minutes": 7,
 "thread": "data",
 "icon": "when-a-balancer-cant-balance",
 "hero": "fig/p25_levels.json",
 "description": "Unbalanced reactions are the rule in public databases, so tools exist to repair them. Breaking a clean dataset on purpose gives ground truth to score one against: SynRBL restores the right composition in 100% of closed-shell cases, and on radical chemistry reports success on 70% while quenching open shells in three quarters of them. One missing by-product costs a model 55% of its accuracy.",
 "dek_html": "Unbalanced reactions are the rule in public databases, so tools exist to repair them. Breaking a clean dataset on purpose gives ground truth to score one against: SynRBL restores the right composition in 100% of closed-shell cases, and on radical chemistry reports success on 70% while quenching open shells in three quarters of them. One missing by-product costs a model 55% of its accuracy.",
 "blurb": "Unbalanced reactions are the rule in public databases, so tools exist to repair them. Breaking a clean dataset on purpose gives ground truth to score one against: SynRBL restores the right composition in 100% of closed-shell cases, and on radical chemistry reports success on 70% while quenching open shells in three quarters of them. One missing by-product costs a model 55% of its accuracy."
}
---
<p>A reaction is balanced when both sides hold the same atoms. Most published reactions are not. USPTO and Reaxys are mined from text, and text leaves out the boring half of a reaction: the water, the halide, the spent base. The estimate in the SynRBL paper is blunt — missing co-reactants and co-products are the rule rather than the exception.</p>
<p>So tools exist to put them back. The question I wanted to answer is how you would ever know whether one worked.</p>
<h2>You cannot grade a repair on data that needs repairing</h2>
<p>This is the whole difficulty. On USPTO you do not know what is missing, so a balancer's output is unfalsifiable: it hands you a balanced reaction and you have nothing to check it against. Every reported accuracy for this task is measured on some proxy.</p>
<p>Esther Heid's reaction database gives a way out, by accident. I audited all four of her published datasets for atom balance, charge balance and atom-map consistency, expecting the usual mess. Every one is 100% balanced on all three counts. The README explains why, for Rad-6-RE: <em>unbalanced reactions were discarded</em>. Her curation threw away exactly the reactions this post is about.</p>
<p>That makes her data perfect for the job. If I take a balanced reaction and delete a product myself, I know precisely what the right answer is, because I am the one who removed it. So: drop one product from each reaction that has more than one, hand the wreckage to a balancer, and compare.</p>
<h2>Three levels of right</h2>
<p>A balancer reports success when the two sides come out even. That is not the same as being correct, so I scored three things instead of one: does the output balance, does the restored side have the right <em>composition</em>, and is it the right <em>molecules</em>. Composition is the fair middle level — a tool that returns <code>[O-]P(=O)([O-])[O-]</code> plus three protons where the truth is <code>O=P(O)(O)O</code> has the chemistry right and the protonation state different, which is a much smaller error than inventing a species.</p>
<figure class="rxf" data-rxfig="fig/p25_levels.json"><noscript><img loading="lazy" alt="SynRBL scored at three levels on two datasets" src="fig/p25_levels.png" /></noscript><figcaption>Figure 1. SynRBL on 200 deliberately unbalanced reactions from each dataset, scored at three levels. The gap between the first bar and the rest is the point.</figcaption></figure>
<p>On the phosphatase set — closed-shell hydrolysis chemistry, which is what SynRBL was built for — it does well. It reports solving 99%, and on those it restores the correct composition <b>every single time</b>. The 43.7% for exact molecules is not failure; it is protonation states, the phosphate case above. If you are rebalancing a database to feed a graph model that does not see formal charges anyway, 100% is the number that matters.</p>
<h2>And then the radicals</h2>
<p>On Rad-6-RE the same tool reports solving 70% of reactions, and gets the composition right on 7.9% of those. Exact molecules: zero out of 200.</p>
<p>The reason is worth seeing in full. Given this damaged reaction, where I had removed the ketene product:</p>
<pre><code>O=[C]C/C=C/O&gt;&gt;[CH]=CO</code></pre>
<p>it returned:</p>
<pre><code>O=CC/C=C/O.[O]&gt;&gt;C=CO.O=CC=O</code></pre>
<p>Look at the left-hand side. The acyl radical <code>O=[C]C</code> has become the closed-shell aldehyde <code>O=CC</code>, and an <code>[O]</code> co-reactant has appeared out of nowhere. The product radical is closed too. This is a balanced reaction. It is not the reaction it was asked about, and nothing in the output says so.</p>
<p>It is not an isolated case: across the reactions SynRBL reported solving, <b>76% had their reactant-side radical count changed</b>. The tool's success rate on this data is not a quality measure, it is a measure of how often it could find <em>some</em> balanced reaction nearby.</p>
<p>I do not think this is a bug. SynRBL's rule-based half reasons about atom symbols and counts, and its maximum-common-subgraph half aligns reactants to products; neither has a notion of an unpaired electron to conserve. It is a tool built for synthesis chemistry, behaving exactly as built on chemistry it was not built for. The problem is that it reports the same way in both cases.</p>
<h2>What the damage is worth</h2>
<p>That leaves the question of whether any of this matters enough to fix. It does.</p>
<figure class="rxf" data-rxfig="fig/p25_cost.json"><noscript><img loading="lazy" alt="Model error with and without one missing product" src="fig/p25_cost.png" /></noscript><figcaption>Figure 2. The same reactions, the same model, the same held-out intact test set. The only difference is whether one by-product was missing from the training reactions.</figcaption></figure>
<p>Training a reaction-enthalpy model on the damaged reactions and testing on intact ones costs <b>55%</b> — 0.36 to 0.56 kcal/mol. A single missing by-product per reaction, and more than half the model's accuracy goes with it. For closed-shell chemistry, rebalancing before training is clearly worth doing. For radical chemistry there is currently nothing that does it, which is a gap rather than a conclusion.</p>
<h2>What I would take from this</h2>
<ul>
<li><b>Break your own data to test a repair.</b> Any curated balanced dataset can be turned into ground truth for this task in about twenty lines. It is the only honest way to score a balancer, and it costs nothing.</li>
<li><b>Score composition, not just balance.</b> The success rate a balancer reports and the fraction it gets right are different numbers, and on out-of-domain chemistry they are wildly different.</li>
<li><b>Check what the repair did to the input.</b> A balancer is allowed to <em>add</em> species. If it has also edited the reactants you gave it, that is not a repair. Counting radicals before and after catches the specific failure above; a general version would checksum the input species.</li>
<li><b>Curation by deletion has a cost that is invisible afterwards.</b> Heid's datasets are clean because the unbalanced reactions were dropped. That is the right call for a benchmark, and it means the published set is not a sample of the chemistry — it is a sample of the chemistry that happened to be recorded completely.</li>
</ul>
<p>The audit, the damage and the scoring are in InteractiveRxn as <code>interactiverxn.balance</code>, with the levels above as separate fields, because the whole point is that they disagree.</p>
