---
{
 "series": "Caching and quantizing Chemprop",
 "status": "published",
 "date": "2026-12-03",
 "title": "Descriptors against a learned compression of themselves",
 "slug": "descriptors-vs-their-own-compression",
 "order": 57,
 "read_minutes": 7,
 "thread": "gnn-perf",
 "icon": "descriptors-vs-their-own-compression",
 "hero": "fig/p57_crossover.json",
 "description": "CheMeleon's pretraining target is the Mordred descriptor set, so the sharp comparison is the descriptors themselves. At 10 training molecules raw Mordred wins 0.662 to 0.556; by 500 the 300-dim distillation wins 0.896 to 0.877. The untrained control answers whether the learning contributes: yes, by 0.21 Spearman at k=10.",
 "dek_html": "CheMeleon's pretraining target is the Mordred descriptor set, so the sharp comparison is the descriptors themselves. At 10 training molecules raw Mordred wins 0.662 to 0.556; by 500 the 300-dim distillation wins 0.896 to 0.877. The untrained control answers whether the learning contributes: yes, by 0.21 Spearman at k=10.",
 "blurb": "CheMeleon's pretraining target is the Mordred descriptor set, so the sharp comparison is the descriptors themselves. Raw descriptors win when labels are scarce; the learned compression wins once they aren't."
}
---
<p>CheMeleon is a D-MPNN pretrained on about a million PubChem molecules to regress <b>Mordred descriptors</b>. The thesis is appealing: deterministic descriptors are a low-noise pretraining target, unlike noisy assay data or biased QM. It reports strong win rates on Polaris and MoleculeACE.</p>
<p>Which raises the comparison nobody seems to run. If the model's entire pretraining objective is "predict these 1,375 descriptors", then the obvious baseline is <b>those 1,375 descriptors</b>. A learned compression of a thing should be measured against the thing.</p>
<p>I couldn't download the weights — Zenodo is blocked from my environment, definitively, at the proxy. But the question doesn't need them. The objective is reproducible: Mordred, Chemprop's D-MPNN and molecule data are all to hand, so I trained one on the same objective rather than not running the experiment.</p>
<h2>The setup</h2>
<p>Distil on 3,000 MUV molecules — predict the standardised Mordred vector from the graph — then freeze the encoder and use its 300-dimensional readout on a <em>different</em> dataset, ESOL's measured log solubility. The distillation pool and the downstream set are disjoint, so nothing leaks. Held-out Spearman at four training sizes, against three baselines:</p>
<ul>
<li><b>Mordred raw</b>, 1,375 dims — the pretraining target itself.</li>
<li><b>The distilled D-MPNN</b>, 300 dims.</li>
<li><b>An identically shaped untrained D-MPNN</b>, 300 dims — the control that says whether the <em>learning</em> did anything, as opposed to the architecture and the pooling.</li>
<li><b>Morgan counts</b>, 2,048 dims — the field's default.</li>
</ul>
<figure class="rxf" data-rxfig="fig/p57_crossover.json"><figcaption>Figure 1. Held-out Spearman on ESOL against the number of training molecules, for each frozen representation. Distillation is on 3,000 MUV molecules — about three orders of magnitude less than CheMeleon's pretraining.</figcaption></figure>
<h2>The compression crosses over</h2>
<p>At <b>k = 10</b> the raw descriptors win, 0.662 against 0.556. At <b>k = 500</b> the distillation wins, 0.896 against 0.877. The lines cross between 50 and 200.</p>
<p>That is a more useful answer than "which is better", because it names the condition. The trade is low-<i>k</i> performance for high-<i>k</i> headroom:</p>
<ul>
<li><b>1,375 individually meaningful descriptors regularise well on ten examples.</b> Each column means something on its own, so a linear model on them is choosing among interpretable directions and is hard to overfit catastrophically.</li>
<li><b>A 300-dimensional learned embedding needs data to exploit.</b> Its directions are mixtures, chosen to reconstruct descriptors in general rather than to be individually predictive here, and with ten labels there isn't enough signal to find the useful combination.</li>
</ul>
<p>So the practical rule is set by your label budget, not by which representation is fashionable: under a few dozen labels, reach for the descriptors; past a few hundred, the compression has more room.</p>
<h2>The control earns its keep</h2>
<p>An untrained network with the same architecture, same dimension, same pooling scores <b>0.344</b> at k = 10 against the distilled model's <b>0.556</b> — a gain of 0.21 Spearman from the pretraining alone, held at every training size.</p>
<p>This is the control that matters for any "foundation model" claim, because a randomly initialised message-passing network is not a weak baseline. It is a random nonlinear projection of a graph, and those are often surprisingly good: here the untrained net beats Morgan counts from k = 50 upward, while having learned nothing at all.</p>
<p>Which is worth sitting with. <b>Both graph variants beat Morgan everywhere</b>, including the one with random weights. If your comparison is "pretrained GNN versus fingerprints" and you skip the untrained control, part of what you are measuring is simply that a graph network pools a molecule better than a hashed substructure count — not that the pretraining worked.</p>
<p>Here it did work, and the control is how I can say so.</p>
<h2>Training moves the orientation, not the dimension</h2>
<p>One more number, because it points somewhere. The intrinsic dimension of the embedding space is <b>3.88</b> untrained and <b>3.94</b> distilled, against raw Mordred's <b>4.82</b>.</p>
<p>Distillation barely changes the dimension of the manifold; it changes which directions inside it are useful. The architecture and the pooling set the dimension, and the training rotates the coordinates. It also means the compression really is a compression — the learned space is lower-dimensional than the descriptor set it was trained to reproduce, which is consistent with Mordred's 1,375 columns being heavily redundant.</p>
<h2>What this is not</h2>
<ul>
<li><b>It is not a CheMeleon evaluation.</b> Three thousand molecules and 26 epochs against roughly a million. This answers whether distilling these descriptors helps <em>at this scale</em>, and says nothing about what the full pretraining achieves.</li>
<li><b>The crossover point should move with pretraining scale</b>, and which way it moves is the interesting unknown. More pretraining could push the crossover left, making the embedding win even at ten labels; or the low-<i>k</i> advantage of individually meaningful columns could be structural and survive any amount of it. I can't tell from this.</li>
<li><b>One downstream task</b>, one property, one split regime. ESOL is small and solubility is close to what descriptors were designed for, which may flatter the raw set.</li>
</ul>
<p>The bug I fixed on the way is a decent closing note: the embedder assumed protein sequences, because it was written for antibodies, which made the chemistry comparison impossible until the input kind was made explicit rather than guessed. A string like <code>ACDEF</code> parses under both readers and gives you different molecules — and nothing errors.</p>
