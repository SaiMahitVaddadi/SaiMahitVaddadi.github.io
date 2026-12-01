---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-01",
 "title": "Is a barrier the sum of its parts?",
 "slug": "is-a-barrier-the-sum-of-its-parts",
 "order": 24,
 "read_minutes": 7,
 "thread": "kinetics",
 "icon": "is-a-barrier-the-sum-of-its-parts",
 "hero": "fig/p24_r2.json",
 "description": "A Benson-style additive model — a term for the reaction centre plus terms for each substituent group around it — explains 85% of E2/SN2 barrier variance and 55% of RDB7's, but collapses on centres it hasn't seen (R² 0.10 and 0.24); Evans–Polanyi holds inside centre classes with DFT reaction energies (median R² 0.40) and vanishes with group-additivity ΔH (0.02).",
 "dek_html": "A Benson-style additive model — a term for the reaction centre plus terms for each substituent group around it — explains 85% of E2/SN2 barrier variance and 55% of RDB7's, but collapses on centres it hasn't seen (R² 0.10 and 0.24); Evans–Polanyi holds inside centre classes with DFT reaction energies (median R² 0.40) and vanishes with group-additivity ΔH (0.02).",
 "blurb": "A Benson-style additive model — a term for the reaction centre plus terms for each substituent group around it — explains 85% of E2/SN2 barrier variance and 55% of RDB7's, but collapses on centres it hasn't seen (R² 0.10 and 0.24); Evans–Polanyi holds inside centre classes with DFT reaction energies (median R² 0.40) and vanishes with group-additivity ΔH (0.02)."
}
---
<p>Group additivity is the oldest working ML in chemistry: Benson's tables predict a molecule's heat of formation as a sum of group terms. The last two posts suggested an obvious extension to barriers. If datasets are a few reaction centres in many environments, maybe a barrier is a centre term plus additive terms for the groups around it. I fitted exactly that — ridge regression on one-hot centre and shell-1/shell-2 substituent groups — and cross-validated it against a DRFP fingerprint with gradient boosting.</p>
<h2>Result 1: additivity works within known centres</h2>
<figure class="rxf" data-rxfig="fig/p24_r2.json"><noscript><img loading="lazy" alt="Cross-validated R² of additive centre models" src="fig/p24_r2.png" /></noscript><figcaption>Figure 1. Cross-validated R² for the additive model (centre plus shell-1 and shell-2 group terms), the same model with whole centres held out, and DRFP with gradient boosting (random split). The centre-only R² is in the list below. Rad-6-RE is a reaction energy, the log k set is log rate, SNAr is an experimental ΔG‡.</figcaption></figure>
<ul>
<li><b>E2/SN2:</b> the centre alone gets R² 0.71; adding substituent groups 0.85 (MAE 3.96 kcal/mol). DRFP+GBM gets 0.44. This is the textbook case: 24 centres, lots of substituents.</li>
<li><b>RDB7 ωB97X-D3:</b> centre 0.53, centre+groups 0.55. Here the centre does almost all the work and the shells add little.</li>
<li><b>SNAr (experimental):</b> centre 0.20, with groups 0.55, and pairwise substituent-interaction terms push it to 0.65 — the only set where interactions help much.</li>
<li><b>Gas-phase log k:</b> 0.31 → 0.57. <b>Rad-6-RE (ΔH):</b> 0.76 → 0.79.</li>
</ul>
<p>One caveat on the baseline: DRFP gives a reaction and its reverse the same fingerprint, so on sets that list both directions (RDB7, B97-D3) it scores R² ≈ 0. That is not a fair fight there; it is fair on E2/SN2, SNAr and log k, where DRFP+GBM is 0.44, 0.68 and 0.69.</p>
<h2>Result 2: new centres don't transfer</h2>
<p>Hold out whole centres, so the test reactions have a bond change the model never saw, and the additive model collapses: R² 0.24 on RDB7, 0.10 on E2/SN2, 0.54 on Rad-6-RE, and below zero on log k and AHO. The group terms alone carry almost nothing across centres. This is the same story as post 20's reaction-type holdout, from the other side: the centre is the thing you have to have seen.</p>
<h2>Where additivity breaks</h2>
<figure class="rxf" data-rxfig="fig/p24_breaks.json"><noscript><img loading="lazy" alt="Error by number of substituent groups" src="fig/p24_breaks.png" /></noscript><figcaption>Figure 2. Mean absolute error of the centre+shells model by the number of substituent groups attached to the centre.</figcaption></figure>
<p>The worst reactions are the ones with <i>no</i> substituents (RDB7 MAE 25.7 vs 13.3 kcal/mol with two groups; Rad-6-RE 45.3 vs 13.7 with one): bare small molecules where the centre term has to be everything and there's nothing to average over. Small-ring centres are worse in Rad-6-RE (20.8 vs 13.4), as you'd expect from strain. Radical centres were not worse in RDB7 (10.2 vs 15.8).</p>
<h2>Result 3: Evans–Polanyi needs a good ΔH</h2>
<p>Bell–Evans–Polanyi says that within a family, barrier tracks reaction energy. With the DFT reaction energy and the exothermic direction, it holds inside centre classes in RDB7: median within-class R² 0.40 and slope 0.45 across 93 classes, 42% of classes above 0.5; pooled R² 0.42. (The RGD1 paper called BEP across its whole set "extremely weak" — it's much stronger once you condition on the centre.)</p>
<p>Swap in a group-additivity ΔH and it disappears: pooled R² 0.02. The reason is in Figure 4: GA covers only 12% of RDB7 reactions (2,830 of 23,904), and on those its ΔH has a median error of 3.4 kcal/mol but a mean of 12 (rank correlation 0.55), as large as the ΔH spread inside a class.</p>
<figure class="rxf" data-rxfig="fig/p24_bep.json"><noscript><img loading="lazy" alt="Evans–Polanyi R² inside centre classes" src="fig/p24_bep.png" /></noscript><figcaption>Figure 3. Evans–Polanyi fits within bare-centre classes (at least 15 reactions each), exothermic direction only.</figcaption></figure>
<figure class="rxf" data-rxfig="fig/p24_ga.json"><noscript><img loading="lazy" alt="Group-additivity ΔH against DFT" src="fig/p24_ga.png" /></noscript><figcaption>Figure 4. Benson group-additivity ΔH (pgradd plus a small table of tabulated species) against the DFT reaction energy for the 1,391 RDB7 reactions it covers. Red: off by more than 10 kcal/mol.</figcaption></figure>
<p>As a sanity check, pgradd and TCIT agree with each other to 3.2 kcal/mol on 2,200 single molecules (rank correlation 0.95), so the problem isn't the GA code; it's that GA's groups don't describe the odd species that elementary-step datasets are full of. Rad-6-RE is covered for only 178 of 8,000 sampled reactions, because radical groups are missing.</p>
<h2>A footnote on yields</h2>
<p>The same "how much does the centre explain" question for the two HTE plates: the substrate pair alone explains 43% (Buchwald–Hartwig) and 45% (Suzuki) of yield variance; the ligand 8% and 11%.</p>
<figure class="rxf" data-rxfig="fig/p24_hte.json"><noscript><img loading="lazy" alt="Yield variance by factor" src="fig/p24_hte.png" /></noscript><figcaption>Figure 5. Share of yield variance (η²) explained by each factor alone in the two EDBO plates.</figcaption></figure>
<h3>Reproduce it</h3>
<p><code>examples/rgd1_style_cards/additivity.py</code> writes <code>additivity.json</code> (every R², MAE, BEP fit and the GA comparison). Models use at most 12,000 rows per set and the DRFP baseline at most 5,000.</p>
