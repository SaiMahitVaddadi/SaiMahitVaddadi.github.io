---
{
 "series": "New molecular fingerprints",
 "status": "published",
 "date": "2026-12-01",
 "title": "Every verdict in this series is \"inconclusive\", and I'm keeping it that way",
 "slug": "every-verdict-is-inconclusive",
 "order": 44,
 "read_minutes": 7,
 "thread": "molfp",
 "icon": "every-verdict-is-inconclusive",
 "description": "The protocol: an equivalence margin fixed before the runs, Nadeau–Bengio corrected per-dataset variance, a hierarchical Bayesian comparison across datasets and a 0.95 decision threshold nothing reaches. Eight MoleculeNet sets cannot decide a one-margin-unit effect — and the bond-centred molecular fingerprint already existed anyway.",
 "dek_html": "The protocol: an equivalence margin fixed before the runs, Nadeau–Bengio corrected per-dataset variance, a hierarchical Bayesian comparison across datasets and a 0.95 decision threshold nothing reaches. Eight MoleculeNet sets cannot decide a one-margin-unit effect — and the bond-centred molecular fingerprint already existed anyway.",
 "blurb": "The protocol behind the series: an equivalence margin fixed in advance, corrected per-dataset variance, a hierarchical comparison across datasets, and a decision threshold nothing reaches. Eight datasets cannot decide a one-margin-unit effect."
}
---
<p>Five posts of directional results, and not one of them is a decision. This post is why, because the gap between "the interval excludes zero" and "the method is worse" is where most representation benchmarks quietly go wrong, mine included.</p>
<h2>The margin, fixed before the runs</h2>
<p>The protocol follows the logic of the <a href="https://arxiv.org/abs/2508.06199">equivalence-margin benchmark</a> that finds most learned molecular embeddings fail to beat ECFP counts. Its central move is to stop asking whether two methods differ — with enough data they always do — and ask whether they differ by an amount anyone would act on.</p>
<p>So the comparison needs a region of practical equivalence, and it has to be chosen before you see results or it is just a knob. Mine: <b>±0.01 AUROC</b> for classification and <b>±2% relative RMSE</b> for regression. Those are the margin units every number in this series is quoted in. Inside the region, two fingerprints are equivalent for practical purposes; outside it, one is better.</p>
<h2>Two levels of noise</h2>
<p>Within a dataset, the five scaffold splits are not independent — they share most of their training molecules — so the naive variance across splits is too small. The <b>Nadeau–Bengio</b> correction inflates it by the train/test overlap, with ρ = 0.2. Across datasets, the per-dataset means go into a hierarchical model with a Student-<i>t</i> population distribution, so one wild dataset can't drag the population mean the way a Gaussian would let it.</p>
<p>The posterior over the population mean difference is what the figures in posts 39 to 41 show. A verdict — better, worse or equivalent — requires <b>0.95</b> posterior probability on one side.</p>
<p>Nothing in this series reaches it. Not the bond-rooted fingerprint's 1.87-unit deficit, not the union's 0.77 below ECFP4, not the width-matched concatenation, not the sub-1% cliff-error difference. Every formal verdict is <em>inconclusive</em>.</p>
<h2>Eight datasets is not much evidence</h2>
<p>That isn't modesty, it's arithmetic. The population mean is estimated from five to eight numbers with heavy-tailed noise. The frequentist half of the analysis says the same thing from the other direction: the dataset-level Wilcoxon test needs at least six datasets to be able to reach significance at all, and after Holm correction across contrasts, no comparison survives.</p>
<p>And the verdicts are stable in the way that matters — I varied ρ from 0 to 0.5 and the margin by half and double, and the picture does not flip from "worse" to "better"; it stays inconclusive with the point estimates where they are. The uncertainty is not in the analysis choices. It is in having eight datasets.</p>
<p>Which is a general problem for this kind of work. If a one-margin-unit effect — 0.01 AUROC — is the size of effect a new fingerprint plausibly has, MoleculeNet does not contain enough independent datasets to detect it at any threshold worth using. The honest options are to collect many more datasets, to go after effects large enough to see, or to report intervals and refuse the verdict. I took the third.</p>
<h2>What the series doesn't cover</h2>
<ul>
<li><b>Datasets:</b> eight MoleculeNet sets for the supervised benchmark — BBBP, BACE, ClinTox, SIDER, Tox21, ESOL, FreeSolv, Lipophilicity — and the 30 MoleculeACE potency sets for the cliff study. The scikit-fingerprints downloader is blocked in my environment, so the MoleculeNet CSVs came from public copies on GitHub. BBBP’s deterministic scaffold split has an all-positive test set, which leaves AUROC undefined, so that set runs on four splits.</li>
<li><b>Models:</b> a random forest and a linear model on log1p counts. No tuning for anyone, which is fair but means the comparison is of untuned defaults. The forest was cut down on Lipophilicity, SIDER and Tox21 to fit the compute, which is where post 40's six-unit interval comes from.</li>
<li><b>Encodings:</b> folded count vectors throughout. No unfolded Sort &amp; Slice encoding, which is how the published bond-centred work encodes its features and could plausibly change the ranking.</li>
<li><b>No GNN</b>, and no similarity-search evaluation — a fingerprint can be mediocre for supervised prediction and good for retrieval, and the supervised design cannot see that. Activity cliffs are covered in post 43, on 30 MoleculeACE datasets, and reach the same verdict.</li>
<li><b>The statistics</b> are a simplified, empirical-variance version of the published hierarchical model rather than the original (pystan would not install here). I checked my sampler against synthetic data with known answers before trusting it, which catches gross errors and not subtle ones.</li>
</ul>
<h2>The correction I owe</h2>
<p>I started this believing the bond-centred molecular fingerprint was new. It isn't. Godin's <a href="https://www.arxiv.org/abs/2510.04837">BCFP</a> is exactly that — a bond-centred alternative to ECFP — and it reports that concatenating ECFP with BCFP improves AUROC on BBBP. I read the abstract page, not the full paper.</p>
<p>So the molecule side of this work is not novel, and my results agree with that paper's claim at equal width while suggesting the gain is largely width. If there is anything to publish here it is on the reaction side, where the condensed graph makes the bond notation the natural one, and even that rests on a few searches rather than a real review.</p>
<h2>What I'd tell someone about to build a fingerprint</h2>
<ol>
<li><b>Put the width-matched baseline in the grid before you look at anything.</b> It costs one more configuration and it is the difference between this series and a wrong claim.</li>
<li><b>Re-implement a known-good fingerprint and check that it ties.</b> Post 40's +0.15 is the only reason the negative results are believable.</li>
<li><b>Fix the margin in advance.</b> Once you have seen the results, any margin you choose is a result you chose.</li>
<li><b>Count your datasets before designing the test.</b> If you have eight, you cannot resolve a small effect, and knowing that up front is cheaper than discovering it in the posterior.</li>
<li><b>Search the literature before building.</b> I built a thing that existed, and found out at the end.</li>
</ol>
<p>The series is a negative result about a fingerprint and a positive one about process: the controls are what made it possible to say "no" with a straight face, and they cost about a day.</p>
