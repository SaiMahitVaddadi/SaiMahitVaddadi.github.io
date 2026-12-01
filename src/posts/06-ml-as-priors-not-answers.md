---
{
 "title": "ML as priors, not answers",
 "slug": "ml-as-priors-not-answers",
 "order": 6,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "kinetics",
 "icon": "ml-as-priors-not-answers",
 "hero": "fig/p6_err.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "Keep the kinetic ODEs, let a model guess the parameters, and let the data decide how far to trust the guess. In a small test the combination recovered an activation energy three times better than either alone.",
 "dek_html": "Keep the kinetic ODEs, let a model guess the parameters, and let the data decide how far to trust the guess. In a small test the combination recovered an activation energy three times better than either alone.",
 "blurb": "Keep the kinetic ODEs, let a model guess the parameters, and let the data decide how far to trust the guess. In a small test the combination recovered an activation energy three times better than either alone."
}
---
<p>There is a version of "ML for kinetics" that replaces the rate equations with a neural network trained on concentration profiles. I don't want that. Chemical kinetics already has a good mathematical framework — mass balances, rate laws, <code>dc/dt = S·v(c, T; θ)</code>, stiff ODE solvers that work. What it lacks is the parameters θ for reactions nobody has measured.</p>
<p>So the division of labour I'm building into InteractiveRxn's reactor module is:</p>
<ul>
<li><strong>chemistry</strong> supplies the equations,</li>
<li><strong>ML</strong> supplies a guess for the parameters, <em>with an uncertainty</em>,</li>
<li><strong>experiments</strong> decide how much to trust that guess.</li>
</ul>
<p>The guess enters as a prior. Instead of fitting the data alone, you fit</p>
<p>θ* = argmin Σᵢ ‖y_exp,i − y_model,i(θ)‖²_Σ⁻¹ + ‖θ − μ_ML‖²_Γ⁻¹</p>
<p>where μ_ML and Γ are the model's predicted parameters and their covariance. That's ordinary maximum-a-posteriori estimation; the only new thing is where the prior comes from.</p>
<h2>A small test</h2>
<p>A two-step reaction, A → B → C, Arrhenius kinetics on both steps (four parameters: ln k and Eₐ for each). I simulated a sparse, realistic data set: two temperatures (345 and 355 K), three sampling times (30, 120, 480 s), 3% noise. The "ML prediction" is the true parameters plus an error of 0.7 prior standard deviations (prior SD: 0.3 in ln k, 10 kJ/mol in Eₐ) — a model that's informative but wrong. Then I repeated it for 20 noise draws.</p>
<figure class="rxf" data-rxfig="fig/p6_err.json"><noscript><img loading="lazy" alt="Calibration error with and without the prior, and the cost of each optimiser" src="fig/p6_priors.png" /></noscript><figcaption>Figure 1. Absolute error in the second step's activation energy over 20 noisy data sets; black bars are medians.</figcaption></figure>
<figure class="rxf" data-rxfig="fig/p6_cost.json"><figcaption>Figure 2. Model evaluations each optimiser needed to reach the same optimum (one representative data set).</figcaption></figure>
<p>Median error in Eₐ of the second step:</p>
<table>
<thead>
<tr>
<th>estimate</th>
<th>median error</th>
</tr>
</thead>
<tbody>
<tr>
<td>fit the data alone</td>
<td>8.3 kJ/mol</td>
</tr>
<tr>
<td>take the ML guess as is</td>
<td>6.3 kJ/mol</td>
</tr>
<tr>
<td><strong>ML guess as prior + data</strong></td>
<td><strong>2.7 kJ/mol</strong></td>
</tr>
</tbody>
</table>
<p>Neither source is good on its own. The data alone can't separate Eₐ from the pre-exponential factor over a 10 K window — the classic A–Eₐ compensation — so the fit wanders along a valley. The prior alone carries the model's error. Together, the data pins down the combination it can see (the rate in the measured window) and the prior pins down the direction the data can't see. That's the whole argument for treating ML predictions as priors: it uses the model exactly where the data is blind.</p>
<h2>The optimiser matters less than you'd think (but costs differ)</h2>
<p>The same MAP problem with four optimisers, on one data set:</p>
<table>
<thead>
<tr>
<th>optimiser</th>
<th>model evaluations</th>
<th>Eₐ error at the optimum</th>
</tr>
</thead>
<tbody>
<tr>
<td>Levenberg–Marquardt</td>
<td>30</td>
<td>5.81 kJ/mol</td>
</tr>
<tr>
<td>trust-region reflective</td>
<td>30</td>
<td>5.81 kJ/mol</td>
</tr>
<tr>
<td>L-BFGS</td>
<td>180</td>
<td>5.81 kJ/mol</td>
</tr>
<tr>
<td>Adam (finite-difference gradients)</td>
<td>~1,000 to converge</td>
<td>5.81 kJ/mol</td>
</tr>
</tbody>
</table>
<p>They all land on the same point. That should be reassuring and slightly deflating for anyone hoping a fancy optimiser would fix a fitting problem: when the answer is wrong, it's the information in the data (and the prior), not the optimiser. For small least-squares problems like this, Levenberg–Marquardt is the right default — 30 evaluations against about a thousand for Adam, which only earns its keep when the parameters number in the millions.</p>
<h2>What this needs to be real</h2>
<ul>
<li><strong>Joint uncertainty, not two point estimates.</strong> ln A and Eₐ are strongly correlated; a model that predicts them independently will put probability where no reaction lives. Predicting ΔH‡ and ΔS‡ (Eyring) with a joint covariance is cleaner.</li>
<li><strong>Thermodynamic consistency.</strong> Predict one direction and get the other from K_eq = k_f / k_r, so forward and reverse rates can't contradict each other.</li>
<li><strong>Calibrated uncertainties.</strong> A prior that's too confident is worse than none. The test above used an honest SD; the next step is checking a real barrier model's uncertainty against RDB7 and RGD1.</li>
</ul>
<p>Others have pieces of this: <a href="https://doi.org/10.1039/d3re00684k">Johnson &amp; Green (2024)</a> estimate rate coefficients with uncertainties across reaction families, <a href="https://doi.org/10.1515/revce-2024-0027">Tomme et al. (2024)</a> review ML for thermochemical and kinetic properties, and the <a href="https://doi.org/10.1038/s44286-026-00361-8">CARE</a> framework (2026) already couples ML-predicted parameters to a microkinetic solver. Where I think there's room is the calibration step: using ML as a prior that real data updates, and then choosing the data that updates it most — which is the next post.</p>
<h3>Reproduce it</h3>
<p><code>backend/src/interactiverxn/reactor/calibrate.py</code> (<code>calibrate</code>, <code>recovery_error</code>) and <code>backend/tests/test_reactor_studies.py</code> in the InteractiveRxn repo.</p>
