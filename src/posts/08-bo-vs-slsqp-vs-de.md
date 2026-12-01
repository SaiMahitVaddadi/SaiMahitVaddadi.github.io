---
{
 "title": "Bayesian optimisation vs SLSQP vs differential evolution on a real mechanism",
 "slug": "bo-vs-slsqp-vs-de",
 "order": 8,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "kinetics",
 "icon": "bo-vs-slsqp-vs-de",
 "hero": "fig/p8_budget.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "On methane-to-CO in a GRI-3.0 plug-flow reactor, gradient-based SLSQP found the best constrained optimum in 53 simulations, DE matched it in 161, and Bayesian optimisation got close in 20. Which to use depends on what a simulation costs.",
 "dek_html": "On methane-to-CO in a GRI-3.0 plug-flow reactor, gradient-based SLSQP found the best constrained optimum in 53 simulations, DE matched it in 161, and Bayesian optimisation got close in 20. Which to use depends on what a simulation costs.",
 "blurb": "On methane-to-CO in a GRI-3.0 plug-flow reactor, gradient-based SLSQP found the best constrained optimum in 53 simulations, DE matched it in 161, and Bayesian optimisation got close in 20. Which to use depends on what a simulation costs."
}
---
<p>Reaction optimisation has become almost synonymous with Bayesian optimisation, and for good reason: when an experiment costs a day, you want an optimiser that thinks hard about every point. But a lot of reactor <em>design</em> happens on a kinetic model, where an evaluation is a stiff ODE solve that takes a tenth of a second. There, the case for BO is weaker, and classical nonlinear programming deserves a look.</p>
<p>So I ran a small head-to-head inside InteractiveRxn's reactor prototype.</p>
<h2>The problem</h2>
<ul>
<li><strong>Chemistry:</strong> methane partial oxidation on <a href="http://combustion.berkeley.edu/gri-mech/version30/text30.html">GRI-Mech 3.0</a> (53 species, 325 reactions), via <a href="https://cantera.org">Cantera</a>.</li>
<li><strong>Reactor:</strong> adiabatic plug-flow, 1 atm, CH₄ with O₂ and N₂.</li>
<li><strong>Decisions:</strong> inlet temperature (900–1500 K), O₂/CH₄ ratio (0.3–1.2), residence time (0.1–50 ms, log scale).</li>
<li><strong>Objective:</strong> maximise CO yield, subject to CH₄ conversion ≥ 0.9.</li>
<li><strong>Cost:</strong> about 0.1 s per simulation.</li>
</ul>
<h2>Two results</h2>
<figure class="rxf" data-rxfig="fig/p8_budget.json"><noscript><img loading="lazy" alt="Best CO yield against number of simulations, and BO vs random vs Nelder–Mead" src="fig/p8_optimisers.png" /></noscript><figcaption>Figure 1. Best feasible CO yield against reactor simulations for four optimisers on the constrained problem (log x axis; BO ran without the conversion constraint).</figcaption></figure>
<figure class="rxf" data-rxfig="fig/p8_tight.json"><figcaption>Figure 2. Unconstrained, 20 simulations, mean of 3 seeds.</figcaption></figure>
<p><strong>With a constraint and a modest budget, gradient-based NLP wins.</strong></p>
<table>
<thead>
<tr>
<th>optimiser</th>
<th>best CO yield</th>
<th>simulations</th>
</tr>
</thead>
<tbody>
<tr>
<td>SLSQP, multistart, finite-difference gradients</td>
<td><strong>0.961</strong></td>
<td>53</td>
</tr>
<tr>
<td>differential evolution</td>
<td>0.958</td>
<td>161</td>
</tr>
<tr>
<td>trust-constr</td>
<td>0.936</td>
<td>108</td>
</tr>
<tr>
<td>Bayesian optimisation (no constraint)</td>
<td>0.939</td>
<td>20</td>
</tr>
</tbody>
</table>
<p>SLSQP handles the conversion constraint directly and converges fast once it's in the right basin; a few restarts deal with the nonconvexity. Differential evolution gets to the same place but needs three times the simulations. Bayesian optimisation, run on the unconstrained yield, gets within 0.02 in only 20 simulations.</p>
<p><strong>With a tight budget and no gradients, BO wins clearly.</strong> On the unconstrained version with 20 simulations and three seeds, mean best CO yield was 0.944 for BO, 0.762 for random search and 0.768 for Nelder–Mead. Nelder–Mead does no better than random here because 20 evaluations barely lets the simplex move.</p>
<h2>So which one?</h2>
<p>My working rule, from this and the literature:</p>
<table>
<thead>
<tr>
<th>situation</th>
<th>reach for</th>
</tr>
</thead>
<tbody>
<tr>
<td>expensive evaluations (experiments, DFT), &lt; ~100 total</td>
<td>Bayesian optimisation (BayBE, EDBO+, Summit's TSEMO for multi-objective)</td>
</tr>
<tr>
<td>cheap smooth model, constraints</td>
<td>SLSQP / interior-point with multistart, gradients by finite difference or sensitivities</td>
</tr>
<tr>
<td>cheap model, rugged or mixed discrete-continuous</td>
<td>differential evolution / CMA-ES to find the basin, then NLP to polish</td>
</tr>
<tr>
<td>a few discrete choices (catalyst, solvent) × continuous conditions</td>
<td>enumerate the discrete options and solve one NLP each before reaching for MINLP</td>
</tr>
</tbody>
</table>
<p>The last row is worth stating because it's easy to over-engineer. With 4 diluents × 3 continuous variables, solving one SLSQP per diluent took 225 simulations and was easy to reason about. A full MINLP only pays off when the discrete combinations multiply into the hundreds.</p>
<h2>What the sensitivities said</h2>
<p>While I had the model open, the prototype's sensitivity run on this methane system (normalised, d ln X / d ln k) ranked CH₃ + HO₂ ⇌ CH₄ + O₂ (0.92), CH₃ + O₂ ⇌ CH₂O + OH (0.71) and 2 CH₃ (+M) ⇌ C₂H₆ (−0.71) at the top. That's the useful by-product of doing this on a mechanism: the optimiser tells you <em>where</em>, and the sensitivities tell you <em>which rate constants your answer depends on</em> — and therefore which ones are worth a better estimate (post 6) or a targeted experiment (post 7).</p>
<h3>Reproduce it</h3>
<p><code>backend/src/interactiverxn/reactor/</code> (<code>models.py</code> for the reactors, <code>optimize.py</code> for BO / random / Nelder–Mead, <code>nlp.py</code> for SLSQP, trust-constr, DE and the mixed search) and the tests in <code>backend/tests/test_reactor*.py</code>.</p>
