---
{
 "title": "Count the hydrogens",
 "slug": "count-the-hydrogens",
 "order": 13,
 "date": "2026-12-01",
 "read_minutes": 2,
 "thread": "data",
 "icon": "count-the-hydrogens",
 "hero": "fig/pB_htransfer.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "In every reaction dataset I profiled, 40 to 100% of reactions break or form a bond to hydrogen. Drop the hydrogens and 88% of a gas-phase rate set looks like nothing happened.",
 "dek_html": "In every reaction dataset I profiled, 40 to 100% of reactions break or form a bond to hydrogen. Drop the hydrogens and 88% of a gas-phase rate set looks like nothing happened.",
 "blurb": "In every reaction dataset I profiled, 40 to 100% of reactions break or form a bond to hydrogen. Drop the hydrogens and 88% of a gas-phase rate set looks like nothing happened."
}
---
<p>Most reaction SMILES leave hydrogens implicit. That's fine for drawing, and it's what most fingerprints, mappers and splitters see. It's also, I'll argue, where most of the chemistry is. Same 62,199 atom-mapped reactions as the last post, same profile; this time I compared the bNfM label counted with every hydrogen explicit against the same diff with every bond to hydrogen dropped. One result, with a corollary:</p>
<ol>
<li><strong>In every dataset, 40 to 100% of reactions break or form a bond to hydrogen.</strong></li>
<li><strong>Leave the hydrogens implicit and a large share of reactions vanish.</strong> In the gas-phase rate set, 88% of reactions have no heavy-atom bond change at all.</li>
</ol>
<h2>How often hydrogen is in the centre</h2>
<figure class="rxf" data-rxfig="fig/pB_htransfer.json"><noscript><img loading="lazy" alt="Share of reactions where a bond to hydrogen breaks or forms" src="fig/pB_htransfer.png" /></noscript><figcaption>Figure 1. Share of each dataset's reactions whose hydrogen-explicit bNfM label differs from its heavy-atom-only label, i.e. a bond to H breaks or forms in the centre.</figcaption></figure>

<p>From the top: phosphatase 100% (the water's O–H and the phosphate's O–H), gas-phase rates 89.0%, USPTO patents 77.0%, RDB7 67.5%, SNAr 66.0%, E2/SN2 51.2%, Rad-6-RE 43.2%, and the RGD1 gold sample 40.3%. The lowest is still four reactions in ten.</p>
<p>Counting bonds rather than reactions: bonds to hydrogen are 92.9% of every bond broken or formed in the gas-phase set, 53.0% in RDB7, 50% in the phosphatase set and about 40% in RGD1, Rad-6-RE and the patents. In RDB7 the single most common bond to change is C–H.</p>
<figure class="rxf" data-rxfig="fig/pB_bondtypes.json"><noscript><img loading="lazy" alt="Bond types that break or form, by dataset" src="fig/pB_bondtypes.png" /></noscript><figcaption>Figure 2. Which bonds change: each dataset's broken plus formed bonds by element pair, as a share of all its bond changes.</figcaption></figure>

<h2>What the heavy-atom view misses</h2>
<p>Drop the bonds to hydrogen and the label for many reactions collapses to <code>b0f0</code>, no bond change at all. That's 88.4% of the gas-phase rate set, 39.6% of Rad-6-RE (C–H homolysis) and 24.2% of RDB7. SNAr goes from two classes (<code>b2f2</code> and <code>b1f1</code>) to one (<code>b1f1</code>).</p>
<p>This is the same thing that bit the atom mappers in post 2: everyone scores well on heavy atoms and loses ground when every hydrogen has to be right. It's also why InteractiveRxn's bond-change code promotes every hydrogen to a mapped atom before it diffs anything. If your fingerprint, your split or your "reaction class" is computed on heavy atoms only, a hydrogen abstraction and an isomerisation that moves an H can look identical, and a third of a computed barrier dataset can look like no reaction at all.</p>
<h2>Two quirks I found on the way</h2>
<ul>
<li><strong>The E2/SN2 set writes nitro groups without their N=O double bond</strong> (<code>[N+]([O-])[O]</code>), so 41% of its reactions parse with an unpaired electron somewhere; every one I looked at was a nitro oxygen. The barriers are fine; the SMILES aren't, and anything that reads the graph literally will see a radical.</li>
<li><strong>17% of RDB7 reactions have a two-coordinate carbon or another atom with unpaired electrons on one side</strong> (most of the ones I checked are carbenes). They are real products of the enumeration, not a parsing error, but worth knowing about before you assume "closed-shell".</li>
</ul>
<h3>Reproduce it</h3>
<p>Same code as the last post: <code>examples/bnfm_across_datasets/</code> in the InteractiveRxn repo. <code>figdata.py</code> prints the numbers above.</p>
