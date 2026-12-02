---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-01",
 "title": "The reverse barrier is already in your data",
 "slug": "the-reverse-barrier-is-free",
 "order": 26,
 "read_minutes": 8,
 "thread": "kinetics",
 "icon": "the-reverse-barrier-is-free",
 "hero": "fig/p26_heads.json",
 "description": "Both directions of an elementary step share one transition state, so Ea_fwd − Ea_rev = ΔH exactly. Splitting a model's head into an even intrinsic barrier and an odd reaction enthalpy makes that identity hold by construction: 16% better reverse barriers with no reverse labels, where a fitted Bell–Evans–Polanyi slope of 0.58 instead of 0.5 contradicts itself by 0.16 kcal/mol per kcal/mol of ΔH.",
 "dek_html": "Both directions of an elementary step share one transition state, so Ea_fwd − Ea_rev = ΔH exactly. Splitting a model's head into an even intrinsic barrier and an odd reaction enthalpy makes that identity hold by construction: 16% better reverse barriers with no reverse labels, where a fitted Bell–Evans–Polanyi slope of 0.58 instead of 0.5 contradicts itself by 0.16 kcal/mol per kcal/mol of ΔH.",
 "blurb": "Both directions of an elementary step share one transition state, so Ea_fwd − Ea_rev = ΔH exactly. Splitting a model's head into an even intrinsic barrier and an odd reaction enthalpy makes that identity hold by construction: 16% better reverse barriers with no reverse labels, where a fitted Bell–Evans–Polanyi slope of 0.58 instead of 0.5 contradicts itself by 0.16 kcal/mol per kcal/mol of ΔH."
}
---
<p>A reaction written backwards is the same reaction. Models do not know this, and the usual fix is to tell them by showing both directions during training. That works, and it is not the best you can do, because the relationship between the two directions is not a statistical regularity to be learned — it is an identity.</p>
<h2>One transition state, two barriers</h2>
<p>An elementary step passes through a single saddle point. Measure the barrier from either side and the difference is fixed:</p>
<pre><code>Ea_fwd − Ea_rev = ΔH_rxn</code></pre>
<p>Now split that into the half that survives reversal and the half that flips. Writing the reaction backwards leaves the midpoint of the two end states alone and negates the enthalpy, so:</p>
<pre><code>M  = (Ea_fwd + Ea_rev) / 2 = Ea_fwd − ΔH/2      even
ΔH                                               odd
Ea = M ± ΔH/2                                    exact</code></pre>
<p><b>M</b> is the intrinsic barrier — the barrier measured from the midpoint of reactant and product energies, which is Marcus theory's quantity. The useful part is that M can be computed from forward data alone. Ea and ΔH are both in any barrier dataset; a reverse barrier is never needed. So a model that predicts (M, ΔH) and assembles Ea gets the other direction for free, and cannot contradict itself about it.</p>
<h2>Why this is the strict version of Bell–Evans–Polanyi</h2>
<p>BEP says Ea = αΔH + β. Reverse it and you get Ea_fwd − Ea_rev = 2αΔH, which is the identity only when α is exactly ½. Fitted α never is. On Grambow's ωB97X-D3 barriers it comes out at <b>0.58</b>, so a BEP head carries 0.16 kcal/mol of self-contradiction for every kcal/mol of reaction enthalpy. With ΔH spread over a standard deviation of 43 kcal/mol in that set, that is several kcal/mol of a model disagreeing with itself about a quantity it predicts twice.</p>
<p>Pinning α at ½ and letting the network spend its capacity on M instead is not a restriction, it is the correct constraint.</p>
<h2>The experiment</h2>
<p>Heid's published split of the Grambow set contains each reaction in both directions, so I could train on the forward half only, derive ΔH from the pair, and test on both halves. Four heads, all on the same count-Morgan difference fingerprint with gradient boosting — a deliberately plain model, so what moves is the head and not the architecture.</p>
<figure class="rxf" data-rxfig="fig/p26_heads.json"><noscript><img loading="lazy" alt="Four prediction heads on Grambow barriers" src="fig/p26_heads.png" /></noscript><figcaption>Figure 1. Trained on 9,562 forward reactions, tested on 2,398 reactions in both directions. Only the last row saw reverse barriers during training. Absolute errors are high because this is a fingerprint baseline; the comparison between rows is the result.</figcaption></figure>
<ul>
<li><b>Plain Ea head:</b> 14.3 kcal/mol forward, 17.2 reverse. It has no idea the reverse reaction is related to anything it saw.</li>
<li><b>BEP with global α and β:</b> worst of the four at 19.3, because it throws away everything about the reaction except ΔH.</li>
<li><b>BEP with a learned β(x):</b> 15.1 reverse — a real improvement, and still off the identity by that 0.16 per unit ΔH.</li>
<li><b>Cycle head, Ea = M ± ΔH/2:</b> <b>14.4 reverse</b>, a 16% improvement over the plain head, with no reverse barrier anywhere in training, and the identity satisfied to machine precision.</li>
<li><b>Plain Ea trained on both directions:</b> 13.7 reverse. Still the best, and it needed the labels the other four did not.</li>
</ul>
<p>So the honest summary is that augmentation still wins on raw accuracy, and the cycle head gets most of the way there for free while being the only one of the five whose two answers cannot disagree.</p>
<h2>What augmentation actually buys</h2>
<p>That comparison made me re-examine augmentation itself. Heid's Rad-6-RE splits contain both directions with ΔH negated, while the raw CSV is forward-only, so the choice is isolatable on her own data. Reverse augmentation cuts error 42% — and duplicating the forward rows to match the row count cuts it 0.5%, so it is the information and not the extra data. But split the test set by direction:</p>
<figure class="rxf" data-rxfig="fig/p26_direction.json"><noscript><img loading="lazy" alt="Augmentation split by test direction" src="fig/p26_direction.png" /></noscript><figcaption>Figure 2. Reverse augmentation is not free accuracy. It costs 15% on the direction the model was trained on and buys 62% on the other, and it cuts self-contradiction eightfold.</figcaption></figure>
<p>Augmentation makes the model <em>worse</em> on the direction it was trained on — 0.63 to 0.72 kcal/mol — and much better on the other. What you are buying is not accuracy, it is a constraint. The third bar makes that explicit: ΔH(forward) + ΔH(reverse) should be zero, and a forward-only model misses by 1.71 kcal/mol on average against the augmented model's 0.21.</p>
<p>One more thing is free. Because the descriptor's odd half flips sign under reversal, any trained model can be made exactly antisymmetric after the fact, by averaging its prediction against the negative of its prediction on the flipped input. That takes self-contradiction to zero and improved the augmented model slightly (0.7151 → 0.7075). It does not rescue a forward-only model — 1.24 to 1.13 — because the flipped inputs are off-distribution for a model that has never seen one. Consistency is not the same as knowledge.</p>
<h2>What I would take from this</h2>
<ul>
<li><b>Put the identity in the head, not the training set.</b> Predicting (M, ΔH) and assembling Ea costs nothing at training time and makes the two directions consistent by construction.</li>
<li><b>If you use BEP, report your α.</b> The distance from ½ is exactly how much your model disagrees with itself, in kcal/mol per kcal/mol.</li>
<li><b>Augmentation and symmetrisation do different jobs.</b> One supplies the data, the other enforces the constraint. Doing both was the best configuration tested.</li>
<li><b>Intrinsic barriers are the better learning target.</b> M does not depend on which way someone happened to write the reaction down. Ea does, and that arbitrariness is in every barrier dataset we train on.</li>
</ul>
<p>The even/odd split, the intrinsic barrier and the cycle head are in InteractiveRxn as <code>interactiverxn.balance.symmetry</code>, with a test asserting the identity holds for two deliberately asymmetric models. The next thing to run is RGD1, where Ea and ΔH are both tabulated and the splits are one direction only.</p>
