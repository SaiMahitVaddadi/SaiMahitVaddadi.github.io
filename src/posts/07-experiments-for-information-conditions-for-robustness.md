---
{
 "title": "Choose experiments for information, and conditions for robustness",
 "slug": "experiments-for-information-conditions-for-robustness",
 "order": 7,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "kinetics",
 "icon": "experiments-for-information-conditions-for-robustness",
 "hero": "fig/p7_dopt.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "Four well-chosen experiments pinned two activation energies 3–5× more tightly than four random ones, and a robust optimum 4 K warmer gave up 0.03 in yield to cut its spread by two-thirds.",
 "dek_html": "Four well-chosen experiments pinned two activation energies 3–5× more tightly than four random ones, and a robust optimum 4 K warmer gave up 0.03 in yield to cut its spread by two-thirds.",
 "blurb": "Four well-chosen experiments pinned two activation energies 3–5× more tightly than four random ones, and a robust optimum 4 K warmer gave up 0.03 in yield to cut its spread by two-thirds."
}
---
<p>The last post treated ML predictions as priors that data corrects. That raises two practical questions: <em>which</em> experiments should you run to correct them fastest, and what conditions should you pick while the parameters are still uncertain? Two small results, plus one cautionary tale.</p>
<h2>1. Choose the next experiment for what it teaches you</h2>
<p>The textbook answer is D-optimal design. Each candidate experiment (a temperature, a starting concentration) has a sensitivity matrix J — how much each measurement moves when each parameter moves. Its Fisher information is F = JᵀΣ⁻¹J, and you pick the set of experiments that maximises log det(F_prior + Σ F_chosen): the set that shrinks the joint parameter uncertainty the most.</p>
<p>I took the same A → B → C system as before, 27 candidate experiments (nine temperatures from 320 to 400 K × three starting concentrations), and chose four greedily by that criterion. For comparison, 50 random draws of four.</p>
<figure class="rxf" data-rxfig="fig/p7_dopt.json"><noscript><img loading="lazy" alt="D-optimal vs random experiment selection, and the robust optimum" src="fig/p7_design_robust.png" /></noscript><figcaption>Figure 1. Posterior standard deviation of the two activation energies after four experiments. Grey: 50 random choices. Rust: the greedy D-optimal choice.</figcaption></figure>
<figure class="rxf" data-rxfig="fig/p7_robust.json"><figcaption>Figure 2. Yield of the intermediate B against temperature when Eₐ of the first step is uncertain (SD 8 kJ/mol). Hover the plot for values at each temperature.</figcaption></figure>
<table>
<thead>
<tr>
<th></th>
<th>Eₐ step 1 SD</th>
<th>Eₐ step 2 SD</th>
</tr>
</thead>
<tbody>
<tr>
<td>4 random experiments (median of 50)</td>
<td>1.13 kJ/mol</td>
<td>1.59 kJ/mol</td>
</tr>
<tr>
<td>4 D-optimal experiments</td>
<td><strong>0.25 kJ/mol</strong></td>
<td><strong>0.53 kJ/mol</strong></td>
</tr>
</tbody>
</table>
<p>That's 4.5× and 3.0× tighter for the same experimental budget. The usual intuition is right: spread the temperatures so the Arrhenius slopes become visible, and sample where each step dominates.</p>
<p>One honest caveat: in this toy the design mostly picks the highest starting concentration, because I used an absolute noise model, so bigger signals look more informative. With relative noise the answer would change. Design is only as good as the noise model you give it.</p>
<p>This isn't new — <a href="https://doi.org/10.1016/j.compchemeng.2024.108786">Wang et al. (2024)</a> pose measurement selection as a convex mixed-integer Fisher-information problem, and <a href="https://doi.org/10.1016/j.compchemeng.2024.108724">Friso &amp; Galvanin (2024)</a> and <a href="https://doi.org/10.1039/d4re00047a">Agunloye et al. (2024)</a> use it for an SNAr flow reactor. The point for InteractiveRxn is to put it next to the ML prior, so the first experiments target exactly the parameters the model is least sure about.</p>
<h2>2. Choose conditions that survive being wrong</h2>
<p>Suppose you want the most intermediate B, and the first step's activation energy is only known to ±8 kJ/mol. The nominal optimum assumes the predicted Eₐ is exact. A robust one maximises mean − λ·SD of the yield over the parameter uncertainty (I used λ = 2 and 128 samples):</p>
<table>
<thead>
<tr>
<th></th>
<th>temperature</th>
<th>yield if Eₐ is exactly right</th>
<th>mean yield</th>
<th>SD</th>
</tr>
</thead>
<tbody>
<tr>
<td>nominal optimum</td>
<td>318 K</td>
<td>0.715</td>
<td>0.706</td>
<td>0.053</td>
</tr>
<tr>
<td>robust optimum</td>
<td>322 K</td>
<td>0.687</td>
<td>0.680</td>
<td><strong>0.018</strong></td>
</tr>
</tbody>
</table>
<p>Four kelvin warmer gives up 0.03 of yield and cuts the spread to a third. Figure 2 shows why: below the peak, yield is very sensitive to Eₐ (the band is wide), above it the curve collapses onto itself. The robust choice steps onto the flat side. I'd rather run that condition than one that only works if a model's barrier is right to the kJ.</p>
<h2>3. An "inert" choice has to be constrained, not assumed</h2>
<p>The cautionary tale comes from the real-mechanism side. Maximising CO yield from methane partial oxidation (GRI-3.0, adiabatic plug-flow reactor), I let the optimiser also pick the diluent from N₂, Ar, CO₂ and H₂O. It picked CO₂, with a "CO yield" of 1.77 — more CO than carbon fed as methane. Of course: at those temperatures CO₂ is not a diluent, it's a reactant, and its reduction makes CO. Per diluent the optimum yields were N₂ 0.961, Ar 0.968, H₂O 0.785 and CO₂ 1.774 (mixed-variable differential evolution found the same winner).</p>
<p>Nothing was wrong with the optimiser. The problem statement was wrong: "diluent" meant "doesn't react", and I never told it so. Any categorical choice that carries a chemical assumption — inert, spectator, non-coordinating — needs that assumption written as a constraint (here: carbon in CO ≤ carbon fed as CH₄), or the optimiser will exploit it.</p>
<h3>Reproduce it</h3>
<p><code>backend/src/interactiverxn/reactor/calibrate.py</code> (<code>greedy_d_optimal</code>, <code>posterior_sd</code>, <code>robust_optimum</code>), <code>reactor/nlp.py</code> (<code>mixed_optimize</code>) and <code>backend/tests/test_reactor_studies.py</code> in the InteractiveRxn repo.</p>
