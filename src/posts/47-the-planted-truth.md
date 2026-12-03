---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-02",
 "title": "The planted truth was my own fingerprint, so of course it won",
 "slug": "the-planted-truth",
 "order": 47,
 "read_minutes": 6,
 "thread": "abfp",
 "icon": "the-planted-truth",
 "hero": "fig/p47_flab.json",
 "description": "On synthetic data the fingerprint led one-hot encoding by roughly an order of magnitude at small training sizes. The synthetic truth was burial-weighted hydropathy — which the fingerprint encodes directly. On measured FLAb fitness the result reverses: one-hot wins on every assay at every training size, by 1.4 to 1.8 times.",
 "dek_html": "On synthetic data the fingerprint led one-hot encoding by roughly an order of magnitude at small training sizes. The synthetic truth was burial-weighted hydropathy — which the fingerprint encodes directly. On measured FLAb fitness the result reverses: one-hot wins on every assay at every training size, by 1.4 to 1.8 times.",
 "blurb": "On synthetic data the fingerprint led one-hot by an order of magnitude. The synthetic truth was burial-weighted hydropathy, which the fingerprint encodes directly. On measured fitness the result reverses."
}
---
<p>Real fitness data is awkward to get and slow to load, so like everyone I built a synthetic truth first: a fitness function I could evaluate on any sequence, to exercise the few-shot harness while the data plumbing was being written. Mine was <b>burial-weighted hydropathy change</b> — a mutation's effect scaled by how buried its position is. Physically motivated, cheap, and a reasonable stand-in for stability.</p>
<p>Against that truth, <code>abfp.delta</code> beat one-hot encoding by roughly <b>an order of magnitude</b> at small training sizes. That is the kind of margin that makes you start writing the paper.</p>
<h2>The problem with my own truth</h2>
<p>Burial-weighted hydropathy is, almost word for word, one of the fingerprint's feature blocks. The fingerprint encodes per-position hydropathy weighted by a burial estimate; the synthetic truth was per-position hydropathy weighted by burial. I had planted the answer in the ground and then congratulated the fingerprint for digging it up.</p>
<p>I flagged this risk each time the synthetic numbers came up — a planted truth that matches a representation's construction will favour it — so the direction was not a surprise. The <b>magnitude</b> was. An order of magnitude is not "slightly favoured by the construction"; it is the construction being read back out.</p>
<h2>Real data, and it reverses</h2>
<p>FLAb — fitness landscapes for antibodies — provides measured values: expression, thermostability, immunogenicity, aggregation, polyreactivity, binding affinity, pharmacokinetics, across real assays with real antibodies. Three of its datasets are single-mutant series long enough to fit on, chosen from the index by size and mutational structure, not by results.</p>
<figure class="rxf" data-rxfig="fig/p47_flab.json"><figcaption>Figure 1. Spearman correlation with measured fitness, 200 training variants, 20 repeats. The fingerprint's delta mode against plain one-hot encoding of the aligned sequence. One-hot also wins at 5, 20 and 50 training variants on all three assays.</figcaption></figure>
<p>One-hot wins everywhere: <b>0.244 against 0.132</b> on koenig2017 binding, <b>0.343 against 0.240</b> on koenig2017 expression, <b>0.299 against 0.183</b> on warszawski2019. Between 1.4 and 1.8 times better, at every training size I measured, not just at 200.</p>
<p>One-hot encoding has no chemistry in it at all. It is a 20-wide indicator per position; it knows nothing about hydropathy, charge, burial, CDR regions, germline deviation or liability motifs. All of that domain knowledge, carefully assembled, loses to a sparse binary matrix.</p>
<h2>Why, probably</h2>
<p>Two things, and the earlier posts set up both.</p>
<p><b>The fingerprint is sub-additive and one-hot is not.</b> On the label-free gate, one-hot scored 0.886 and the full fingerprint 0.653. Where a mutation moves the one-hot vector by a full unit of its own, it moves the pooled fingerprint by about two thirds of one. In a single-mutant assay, that difference <em>is</em> the signal.</p>
<p><b>Aggregation discards position.</b> One-hot keeps which residue changed and where. Region-pooled features keep roughly what changed and roughly where, and a 200-variant training set has plenty of capacity to use the sharper encoding — the domain knowledge is compressing away exactly the resolution these assays reward.</p>
<p>The generous reading is that the fingerprint's features are the right ones for a different regime: cross-antibody developability, where sequences differ everywhere and a shared feature space is needed. That is a real claim, and I have not tested it. What I have tested is single-mutant fitness, and there it loses.</p>
<h2>What I'd do differently</h2>
<p>Not "don't use synthetic data" — it was the right call for exercising a harness. The error was narrower and easier to avoid:</p>
<ul>
<li><b>A planted truth must not be a feature block.</b> If a representation encodes the generating function, the experiment measures implementation correctness, not predictive value. Mine was fine for the first job and was never evidence for the second.</li>
<li><b>Plant more than one truth, and include a hostile one.</b> A truth built from something the fingerprint deliberately throws away — exact position identity, say — would have predicted the reversal before the real data arrived.</li>
<li><b>Say out loud what the synthetic result cannot show.</b> I did, every time, and it still shaped expectations. A written caveat is weaker than a hostile control; the control is what actually protects you.</li>
</ul>
<p>The next post is the other half of the real-data result, and it is stranger: a zero-shot head with genuine signal that cannot work out its own sign.</p>
