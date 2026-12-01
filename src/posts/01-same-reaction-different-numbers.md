---
{
 "title": "Same reaction, different numbers",
 "slug": "same-reaction-different-numbers",
 "order": 1,
 "date": "2026-12-01",
 "read_minutes": 11,
 "thread": "data",
 "icon": "same-reaction-different-numbers",
 "hero": "fig/fig1_overlap.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "I lined up RMG-database's thermo and kinetics libraries, 2,698 NIST rate records and two high-throughput yield sets, matched the same species and reactions, and plotted how much the numbers disagree.",
 "dek_html": "I lined up RMG-database&#x27;s thermo and kinetics libraries, 2,698 NIST rate records and two high-throughput yield sets, matched the same species and reactions, and plotted how much the numbers disagree.",
 "blurb": "I lined up RMG-database's thermo and kinetics libraries, 2,698 NIST rate records and two high-throughput yield sets, matched the same species and reactions, and plotted how much the numbers disagree."
}
---
<p>Every few months someone asks me which reaction dataset they should train on. The honest answer usually starts with a question back: <em>have you checked whether the dataset agrees with itself, or with anyone else?</em> Reaction data gets copied between libraries, mechanisms, papers and benchmark repos, and every copy is a chance to lose a unit, swap an electronic state, or quietly drop a few hundred rows. So I did the boring thing. I pulled every reaction thermochemistry, kinetics and yield source I could get to, matched the same species and the same reactions across them, and plotted the differences.</p>
<p>The short version:</p>
<ul>
<li><strong>Thermochemistry libraries agree less than you'd hope.</strong> Of the 1,159 species that show up in two or more RMG-database thermo libraries, 48% differ by more than 1 kcal/mol (4.184 kJ/mol) between the highest and lowest value, and 13% by more than 4 kcal/mol.</li>
<li><strong>The biggest disagreements are bookkeeping, not physics:</strong> electronic states that share a molecular graph, typos, and unit labels that are off by Avogadro's number.</li>
<li><strong>Half of the "independent" kinetics values are copies.</strong> For 52% of the reactions found in two or more RMG kinetics libraries, every library carries exactly the same rate constant at 1000 K.</li>
<li><strong>NIST rate determinations for the same reaction are mostly consistent:</strong> 74% of records sit within a factor of 2 of the median for their reaction. A few are off by more than 1,000×.</li>
<li><strong>The yield copies I could check were faithful,</strong> but a reaction SMILES without its conditions is not a reaction: the same reactants and product span 69 percentage points of yield (median) across conditions in the Buchwald–Hartwig set.</li>
<li><strong>The thermo/kinetics world and the yield world barely touch.</strong> They share 9 molecules (mostly solvents and water) and no reactions.</li>
</ul>
<p>All the code is in <code>examples/blog_thermo_yield/</code> in my InteractiveRxn repo. Every number below comes out of those scripts.</p>
<h2>What I compared</h2>
<table>
<thead>
<tr>
<th>Source</th>
<th>What it holds</th>
<th>How I got it</th>
</tr>
</thead>
<tbody>
<tr>
<td><a href="https://github.com/ReactionMechanismGenerator/RMG-database">RMG-database</a> thermo libraries</td>
<td>24,280 species entries in 63 gas-phase libraries (GRI-Mech, JetSurF, Burcat, G4 sets, CCSD(T)-F12 sets, ...)</td>
<td>git</td>
</tr>
<tr>
<td>RMG-database kinetics libraries</td>
<td>20,429 reaction entries in 61 libraries</td>
<td>git</td>
</tr>
<tr>
<td>RMG-database family <code>NIST/</code> records</td>
<td>2,698 Arrhenius determinations of 968 reactions, each with its NIST citation</td>
<td>git</td>
</tr>
<tr>
<td><a href="https://doi.org/10.1038/s41597-023-02043-z">RGD1</a> (Zhao et al. 2023)</td>
<td>176,992 DFT reactions; I used the 1,200-reaction sample that ships with InteractiveRxn</td>
<td>sample only, see below</td>
</tr>
<tr>
<td><a href="https://doi.org/10.1038/s41597-022-01529-6">RDB7</a> (Spiekermann et al. 2022)</td>
<td>11,926 reactions at CCSD(T)-F12 and two DFT levels; I used the 400-reaction sample</td>
<td>sample only, see below</td>
</tr>
<tr>
<td>Buchwald–Hartwig HTE (<a href="https://doi.org/10.1126/science.aar5169">Ahneman et al. 2018</a>)</td>
<td>4,599 wells: original <a href="https://github.com/doylelab/rxnpredict"><code>doylelab/rxnpredict</code></a> and the copy in <a href="https://github.com/rxn4chemistry/rxn_yields"><code>rxn4chemistry/rxn_yields</code></a></td>
<td>git</td>
</tr>
<tr>
<td>Suzuki–Miyaura HTE (<a href="https://doi.org/10.1126/science.aap9112">Perera et al. 2018</a>)</td>
<td>5,760 wells: the SI spreadsheet and the reaction-SMILES copy in <code>rxn_yields</code></td>
<td>git</td>
</tr>
</tbody>
</table>
<p>Two things I could not get from this sandbox, and I want to be upfront about them. The RGD1 and RDB7 energy files live on figshare and Zenodo, and the USPTO yield subset and the Open Reaction Database copies sit behind Box and Hugging Face. So RGD1 and RDB7 appear here only as structure samples (for the overlap analysis), not as energies. The obvious follow-up post is RDB7's three levels of theory against each other, and against RGD1's B3LYP-D3 barriers for whatever reactions the two share.</p>
<h3>Reading RMG-database without running it</h3>
<p>RMG-database stores its data as Python files full of <code>entry(...)</code> calls. You <em>could</em> <code>exec</code> them with RMG-Py installed. I didn't want to run downloaded code, so I parse each file with Python's <code>ast</code> module and read the arguments of every <code>entry(...)</code> call as literals:</p>
<pre><code class="language-python">tree = ast.parse(path.read_text())
for st in tree.body:
    if isinstance(st, ast.Expr) and getattr(st.value.func, &quot;id&quot;, &quot;&quot;) == &quot;entry&quot;:
        yield {k.arg: lit(k.value) for k in st.value.keywords}   # Arrhenius(...) -&gt; tagged dict
</code></pre>
<p>Species come from the adjacency lists, with every hydrogen explicit and radicals stated rather than guessed. That is better than SMILES for radical chemistry. ΔfH(298 K) is read directly from <code>ThermoData</code> entries or integrated from the NASA polynomials.</p>
<p><strong>The first trap: InChIKeys ignore spin.</strong> N₂ and triplet N₂(T), or singlet and triplet CH₂, share one InChIKey. My first pass reported a 722 kJ/mol spread for N₂. That wasn't a disagreement, it was two different electronic states. So the key I match on is the InChIKey plus the spin multiplicity from the adjacency list, and I drop the 60 entries labelled as excited states (<code>(S)</code>, <code>*</code>). Match on InChIKey alone and you will "discover" a lot of fake errors.</p>
<h2>How much do the datasets even overlap?</h2>
<figure class="rxf" data-rxfig="fig/fig1_overlap.json"><noscript><img loading="lazy" alt="Overlap of species and reactions across the sets" src="fig/fig1_overlap.png" /></noscript><figcaption>Figure 1. Shared species (left, by InChIKey) and shared reactions (right, direction-free, spectators removed) between every pair of sets.</figcaption></figure>
<p>The thermochemistry and kinetics sets are a small-molecule club. RMG's thermo libraries contain 1,523 of the 1,758 species in its kinetics libraries, and the NIST records and the RGD1/RDB7 samples overlap them at the level of hundreds of species. At the reaction level the overlap thins out fast. The 1,200 RGD1 reactions share 12 reactions with the RMG kinetics libraries and 3 with the NIST records, and RGD1 and RDB7 share only 2 reactions between the two samples. That is what you'd expect from enumerated graph-depth chemistry compared with curated combustion mechanisms.</p>
<p>The yield sets are a different universe. Across both HTE sets and every thermo/kinetics set, the shared molecules are THF, acetonitrile, triethylamine, DMF, methanol, 5-methylisoxazole, HCl, water and Li⁺: solvents, a base, an additive and salts. <strong>No reaction appears on both sides.</strong> If you were hoping to put a computed reaction enthalpy next to a measured yield for the same reaction, these datasets can't do it yet. Sizes make the point too: the B–H and Suzuki sets each contain only 15 distinct reactant→product pairs. The remaining thousands of rows are conditions.</p>
<h2>Same molecule, different ΔfH</h2>
<figure class="rxf" data-rxfig="fig/fig2_species_spread.json"><noscript><img loading="lazy" alt="Spread of ΔfH across libraries" src="fig/fig2_species_spread.png" /></noscript><figcaption>Figure 2. For each species found in two or more RMG thermo libraries: the highest minus the lowest ΔfH(298 K).</figcaption></figure>
<p>Three populations show up:</p>
<ol>
<li><strong>A spike of exact agreement:</strong> 113 species (10%) are identical to 0.01 kJ/mol in every library that has them. Across all 8,744 library-pair comparisons, 32% are identical to 0.01 kJ/mol. These aren't independent confirmations. They are the same number copied from one source (often GRI-Mech or Burcat) into many mechanisms.</li>
<li><strong>A broad hump around 1–20 kJ/mol:</strong> genuine method differences. The median spread is 3.7 kJ/mol, 48% of species exceed 1 kcal/mol and 13% exceed 4 kcal/mol. Group additivity, G4, CCSD(T)-F12 with bond-additivity corrections and fitted mechanism thermo simply don't agree to chemical accuracy, especially for radicals and strained or unsaturated species.</li>
<li><strong>A tail beyond 40 kJ/mol</strong> (42 species over 10 kcal/mol). I read through the worst ones, and they are mostly bookkeeping:
   - <strong>Atomic carbon:</strong> 717 kJ/mol in five libraries (the accepted value) and about 400 kJ/mol higher in one. That gap looks like an excited electronic state stored under the ground-state graph.
   - <strong>HSS:</strong> about 105 kJ/mol in five libraries and 438 kJ/mol in BurcatNS.
   - <strong>2-pentyl radical (<code>C[CH]CCC</code>):</strong> 46 kJ/mol in CurranPentane and JetSurF1.0, and 174 kJ/mol in JetSurF2.0. Same label, same structure, and 128 kJ/mol apart. That pattern looks like a transcription error in one mechanism file.</li>
</ol>
<figure class="rxf" data-rxfig="fig/fig3_library_pairs.json"><noscript><img loading="lazy" alt="Library-pair agreement" src="fig/fig3_library_pairs.png" /></noscript><figcaption>Figure 3. Median absolute ΔfH difference over shared species, for the 16 libraries with the most overlap.</figcaption></figure>
<p>The pair map makes the provenance visible. The combustion mechanisms (GRI-Mech, JetSurF, USC-Mech, FFCM, Chernov, Fluorine, 2-BTP) agree to within ~0.2 kJ/mol of each other because they share ancestors. The quantum-chemistry libraries (<code>thermo_DFT_CCSDTF12_BAC</code>, <code>DFT_QCI_thermo</code>, <code>CHON_G4</code>) sit ~1–3 kJ/mol away from that cluster. Off the map, the worst pairs are systematic: <code>CHON</code> vs <code>CHON_G4</code> differ by a median of 30 kJ/mol over 20 shared species, and the aromatic libraries (<code>Lai_Hexylbenzene</code>, <code>SABIC_aromatics</code>, <code>C10H11</code>, <code>naphthalene_H</code>) differ from each other by a median of 11–13 kJ/mol.</p>
<h2>Same reaction, different ΔrH</h2>
<p>Species errors propagate into reactions. For each of the 11,798 directional reactions in the RMG kinetics libraries and NIST records, I computed ΔrH(298 K) separately from every thermo library that covers all of its species. 5,522 reactions can be computed by at least two libraries (median 3).</p>
<figure class="rxf" data-rxfig="fig/fig4_reaction_dH_spread.json"><noscript><img loading="lazy" alt="Reaction enthalpy spread" src="fig/fig4_reaction_dH_spread.png" /></noscript><figcaption>Figure 4. Spread of ΔrH(298 K) for the same reaction when each thermo library computes it, with the species spreads from Figure 2 for comparison.</figcaption></figure>
<p>The median spread is 3.3 kJ/mol. 43% of reactions disagree by more than 1 kcal/mol, and 12% by more than 4 kcal/mol. A 4 kcal/mol error in ΔrH is a factor of ~7 in an equilibrium constant at 1000 K and ~850 at room temperature. That is plenty to flip a predicted product distribution. So the thermo library you pair with a mechanism is a modelling choice, not a detail. The biggest ΔrH disagreements are inherited from the species tail: reactions through atomic C, CH₂ and vinylidene (H₂CC) top the list.</p>
<h2>Same reaction, different rate constant</h2>
<figure class="rxf" data-rxfig="fig/fig5_kinetics_libraries.json"><noscript><img loading="lazy" alt="Kinetics libraries" src="fig/fig6_kinetics_libraries.png" /></noscript><figcaption>Figure 5. Reactions found (same direction) in two or more RMG kinetics libraries, binned by the spread of k(1000 K).</figcaption></figure>
<p>3,172 reactions appear in at least two kinetics libraries with a comparable rate expression (Arrhenius, multi-Arrhenius, or the high-pressure limit of a Troe/Lindemann fall-off). They break down like this:</p>
<ul>
<li>52% are identical: copies again.</li>
<li>24% agree within a factor of 2.</li>
<li>15% agree within a factor of 10.</li>
<li>8% are 10–1000× apart.</li>
<li>50 reactions (2%) are more than 1000× apart.</li>
</ul>
<p>I looked at the worst of those 50:</p>
<ul>
<li><strong>IC₃H₇ + O₂ → C₃H₆ + HO₂:</strong> one library writes A = 4.5×10⁻¹⁹ in <code>cm^3/(mol*s)</code>. That number only makes sense per <em>molecule</em>, so the units label is off by Avogadro's number (~10²⁴).</li>
<li><strong>NH₂OH → NH₂ + OH:</strong> two libraries are 24 orders apart, which again smells like a per-molecule vs per-mole label.</li>
<li><strong>Many of the 3–5-order cases are pressure-dependent reactions</strong> (HCO ⇌ H + CO, CO + OH ⇌ HOCO). Here one library gives a high-pressure limit and another an effective rate at some pressure, and my comparison treats them alike. That is a caveat on my method as much as on the data.</li>
</ul>
<figure class="rxf" data-rxfig="fig/fig6_nist_spread.json"><noscript><img loading="lazy" alt="NIST spread" src="fig/fig5_nist_spread.png" /></noscript><figcaption>Figure 6. Left: each NIST record against the median for the same reaction at 1000 K. Only records whose stated validity range contains 1000 K are included, for reactions with at least three such records (522 records, 94 reactions). Right: all 36 records for CH₄ + OH.</figcaption></figure>
<p>NIST is where you'd expect real disagreement, because these are independent measurements and calculations. It is better behaved than the libraries' tail:</p>
<ul>
<li>74% of records fall within a factor of 2 of their reaction's median, and 5% are more than 10× off.</li>
<li>Theory and experiment agree on average: for the 43 reactions with both, the median log₁₀(k_theory / k_exp) is −0.06, and the median absolute difference is 0.26 log units (about a factor of 1.8).</li>
<li>The kinetics libraries match NIST experiment to a median 0.18 log units for the 69 reactions I could pair.</li>
</ul>
<p><strong>Six records are more than 1,000× off.</strong> The CH₄ + OH panel shows why you still have to look. 34 of 36 records sit within 2.4 log units of each other, most within half a unit of 10⁶ m³ mol⁻¹ s⁻¹. Two experimental records (Madronich 1985 and Felder 1986, the same Arrhenius parameters entered twice) sit 5.4 orders of magnitude lower. Average over all 36 naively and you get a number that is wrong. Taking the median and flagging outliers per reaction costs three lines of pandas.</p>
<h2>Same reaction, different yield</h2>
<figure class="rxf" data-rxfig="fig/fig7_yields.json"><noscript><img loading="lazy" alt="Yields" src="fig/fig7_yields.png" /></noscript><figcaption>Figure 7. Left: Buchwald–Hartwig yields in the original release vs the <code>rxn_yields</code> copy. Middle: yields for each reactant→product pair across conditions. Right: Suzuki–Miyaura LC-UV area % vs MS ion count for the same well.</figcaption></figure>
<p>The good news first: <strong>the copies I could check are faithful.</strong></p>
<ul>
<li><strong>Buchwald–Hartwig:</strong> all 3,955 rows of the <code>rxn_yields</code> spreadsheet match the original <code>rxnpredict</code> table to floating-point precision, once I compared SMILES without stereo. One copy writes AdBrettPhos with meaningless stereo tags on the adamantyl cages, so even a join on stereo-aware canonical SMILES loses 990 rows.</li>
<li><strong>The 644 rows that didn't make it into the copy</strong> are exactly the 287 controls with no aryl halide, the 180 wells with no additive, and the 177 wells of one additive (3-phenyl-1,2,4-oxadiazole). Know that before comparing your model to a paper that used the other version.</li>
<li><strong>The <code>Plate2_new</code> sheet</strong> in the same workbook is the same 3,955 numbers again, not a replicate plate.</li>
<li><strong>Suzuki:</strong> all 5,760 <code>rxn_yields</code> values are the SI spreadsheet's LC-UV area % divided by 100.</li>
</ul>
<p>Now the less comfortable part:</p>
<ul>
<li><strong>A reaction SMILES is not a reaction.</strong> Both HTE sets contain just 15 reactant→product pairs each. For a given pair, B–H yields span a median of 69 percentage points across 288 conditions, and Suzuki yields span 92 points across 384 conditions. Strip the conditions and treat "the reaction" as the unit, and the label is mostly noise.</li>
<li><strong>"Yield" isn't always yield.</strong> The Suzuki "yield" is an LC-UV area percentage. The same spreadsheet also reports the MS ion count for each well, and the two agree only loosely (Spearman ρ = 0.30). The scatter splits into bands, plausibly different products ionising differently. Nobody is doing anything wrong here, but a model trained on area % is learning area %.</li>
</ul>
<h2>What I'd take away</h2>
<ol>
<li><strong>Count your copies.</strong> Agreement between sources often means they share a source. Before treating two values as independent confirmation, check whether they are bit-identical. A third of thermo library pairs and half of kinetics library reactions are.</li>
<li><strong>Match on the right identity.</strong> InChIKey plus spin multiplicity for thermochemistry. Reactants, product <em>and</em> conditions for yields. Neither SMILES nor InChIKey alone is enough.</li>
<li><strong>Look at the tail by hand.</strong> The 5–30 order-of-magnitude outliers here are units and states, not chemistry. They are easy to fix once seen and hard to see in an aggregate metric.</li>
<li><strong>Report the spread, not just the value.</strong> For thermochemistry, the spread between libraries (median 3–4 kJ/mol) is the same size as the errors ML models claim to beat. If your test labels disagree with each other by 1 kcal/mol, don't celebrate a 0.5 kcal/mol MAE.</li>
<li><strong>Thermo and yield data don't meet yet.</strong> Linking computed reaction energetics to measured outcomes needs datasets designed for it: the same reactions, computed and run.</li>
</ol>
<h3>Reproduce it</h3>
<pre><code class="language-bash">git clone --depth 1 https://github.com/ReactionMechanismGenerator/RMG-database
git clone --depth 1 https://github.com/rxn4chemistry/rxn_yields
git clone --depth 1 https://github.com/doylelab/rxnpredict
cd examples/blog_thermo_yield/scripts
python rmg_load.py ../../RMG-database/input ../data        # tables from RMG-database (ast-parsed, nothing executed)
python thermo.py ../data                                     # species / reaction / kinetics / NIST spreads
python yields.py ../../rxnpredict ../../rxn_yields ../data   # yield copies and condition spread
python overlap.py ../data ../../atom_mapping_gold ../../rxn_yields ../../rxnpredict
python figures.py ../data ../figures
</code></pre>
<p>Versions: RMG-database commit <code>2cb99fa</code> (15 November 2026), rxn_yields <code>d9e6b87</code>, rxnpredict <code>57e15fd</code> (MIT). RGD1 (CC BY 4.0) and RDB7 (CC BY 4.0) appear here only as structure samples.</p>
