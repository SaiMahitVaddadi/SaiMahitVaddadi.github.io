---
{
 "title": "The bug in my metric",
 "slug": "the-bug-in-my-metric",
 "order": 4,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "maps",
 "icon": "the-bug-in-my-metric",
 "hero": "fig/p4_centre_fix.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "For two months my benchmark said every atom mapper got the reaction centre right only about half the time. The mappers were fine. My gold-set normaliser was dropping 594 reactions on the floor.",
 "dek_html": "For two months my benchmark said every atom mapper got the reaction centre right only about half the time. The mappers were fine. My gold-set normaliser was dropping 594 reactions on the floor.",
 "blurb": "For two months my benchmark said every atom mapper got the reaction centre right only about half the time. The mappers were fine. My gold-set normaliser was dropping 594 reactions on the floor."
}
---
<p>This one is short, and a little embarrassing. I'm writing it up because the failure mode is general: <strong>when every method in a benchmark looks equally bad on one metric, suspect the metric before the methods.</strong></p>
<h2>What the benchmark said</h2>
<p>The first version of my atom-mapping lesson reported two numbers per mapper on RGD1: exact-map accuracy and reaction-centre agreement. Exact maps ranged from 46% to 73%. Reaction-centre agreement was stuck at 43–52% for <em>every</em> tool. The text even explained it — reaction centres are harder than they look, and so on.</p>
<p>That explanation was backwards. A reaction centre is a coarser object than a map. If the heavy-atom map is right, the centre is right. So the centre rate should be at least as high as the exact-map rate, not 20 points lower.</p>
<h2>What was actually happening</h2>
<p>To compare a mapper's answer with the gold map I normalise both sides the way most tools write them: explicit hydrogens removed, H counts on the heavy atoms. RDKit's <code>RemoveHs</code> does that, with two defaults that matter here:</p>
<ul>
<li>it keeps hydrogens that carry an atom-map number, and</li>
<li>it keeps hydrogens that define double-bond stereo.</li>
</ul>
<p>RGD1 and RDB7 write every hydrogen explicitly <em>and</em> map them. So some gold reactions came out of my normaliser with a few mapped, stereo-defining hydrogens still attached on one side and gone on the other. The two sides no longer balanced, the reaction-centre code refused them, and the gold side reported <strong>"no centre"</strong>. My scorer then counted those reactions as mapper failures — 594 of the 2,100, including 370 of the 1,200 RGD1 steps.</p>
<p>The fix is three lines:</p>
<pre><code class="language-python">p = Chem.RemoveHsParameters()
p.removeMapped = True
p.removeDefiningBondStereo = True
mol = Chem.RemoveHs(mol, p)
for a in mol.GetAtoms():
    if a.GetAtomicNum() == 1:
        a.SetAtomMapNum(0)
</code></pre>
<p>After it, the gold has a computable reaction centre for 1,194 of 1,200 RGD1 steps, all 400 RDB7 steps and 351 of 500 patent reactions. The patent ones that remain are real: their leaving groups aren't mapped. Overall 1,945 of 2,100 golds are analysable (92.6%), against the 72% my lesson used to quote.</p>
<h2>What changed in the numbers</h2>
<figure class="rxf" data-rxfig="fig/p4_centre_fix.json"><noscript><img loading="lazy" alt="Reaction-centre agreement before and after the fix" src="fig/p4_centre_fix.png" /></noscript><figcaption>Figure 1. RGD1 reaction-centre agreement for the six mappers in the original benchmark. Grey: as first published, every reaction counted. Rust: only the 830 reactions whose gold centre the old code could read. Blue tick: exact heavy-atom map rate, for reference.</figcaption></figure>
<table>
<thead>
<tr>
<th>Mapper</th>
<th>first published</th>
<th>gold centre readable</th>
<th>exact map</th>
</tr>
</thead>
<tbody>
<tr>
<td>RXNMapper v2</td>
<td>51.6%</td>
<td>74.6%</td>
<td>72.8%</td>
</tr>
<tr>
<td>LocalMapper</td>
<td>50.8%</td>
<td>73.4%</td>
<td>72.8%</td>
</tr>
<tr>
<td>RXNMapper 0.4.3</td>
<td>48.5%</td>
<td>70.1%</td>
<td>69.5%</td>
</tr>
<tr>
<td>AgaveChem</td>
<td>46.7%</td>
<td>67.5%</td>
<td>57.6%</td>
</tr>
<tr>
<td>Chytorch-RxnMap</td>
<td>42.6%</td>
<td>61.6%</td>
<td>46.3%</td>
</tr>
</tbody>
</table>
<p>Now the centre rate sits just above the exact-map rate, as it should — a right map always gives the right centre, and a few wrong maps happen to give it too. Re-scoring everything with the fixed normaliser gives the same picture: RXNMapper v2 gets 872 of the 1,194 RGD1 centres (73.0%), AtomMap 981 (82.2%).</p>
<h2>What I changed in how I work</h2>
<ul>
<li><strong>A sanity bound on every metric.</strong> Here: centre agreement ≥ exact-map agreement, by construction. I check that bound before reading any table now.</li>
<li><strong>Score the gold set against itself.</strong> Run the gold reactions through the exact same normalise-and-score pipeline as a mapper's output. Anything below 100% is a pipeline bug, not a finding. That control would have caught this on day one; it's now in the benchmark as "gold-side controls".</li>
<li><strong>Report the denominator.</strong> "50% of reactions" hid that a third of those reactions had no possible right answer.</li>
<li><strong>Correct in public.</strong> The lesson page carries a dated correction note rather than a silent fix.</li>
</ul>
<h3>Reproduce it</h3>
<p><code>compare_gold.normalized_reaction</code> in <code>examples/atom_mapping_gold/</code> holds the fix; the gold-side controls are in the benchmark's <code>gold_side_controls</code> block (<code>site/build_mechanisms.py</code>).</p>
