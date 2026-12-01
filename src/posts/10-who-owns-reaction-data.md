---
{
 "title": "Who owns reaction data? Licences across the thermo and kinetics datasets",
 "slug": "who-owns-reaction-data",
 "order": 10,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "data",
 "icon": "who-owns-reaction-data",
 "hero": "fig/p10_flow.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "I tried to put every thermochemistry and kinetics source I use onto Hugging Face. About half are cleanly open, the biggest one has no licence at all, and two corrupted files turned up on the way.",
 "dek_html": "I tried to put every thermochemistry and kinetics source I use onto Hugging Face. About half are cleanly open, the biggest one has no licence at all, and two corrupted files turned up on the way.",
 "blurb": "I tried to put every thermochemistry and kinetics source I use onto Hugging Face. About half are cleanly open, the biggest one has no licence at all, and two corrupted files turned up on the way."
}
---
<p>I wanted one boring thing: every thermochemistry and kinetics dataset I use for InteractiveRxn as a tidy, versioned Parquet dataset on Hugging Face, with a card that says where it came from. Getting there meant reading the licence of every source — the actual record, not what people say about it. Two results:</p>
<ol>
<li><strong>Licences sort reaction data into four tiers</strong>, and the largest, most-used source in my list — RMG-database — has <strong>no data licence at all</strong>.</li>
<li><strong>Converting the files is also a data-quality audit.</strong> Two of the open datasets had silent errors that the conversion scripts now fix.</li>
</ol>
<h2>The tiers</h2>
<table>
<thead>
<tr>
<th>tier</th>
<th>sources</th>
<th>what I do with them</th>
</tr>
</thead>
<tbody>
<tr>
<td><strong>Open licence</strong> (CC BY, MIT, GPL)</td>
<td>RGD1 (features and the CHNO energies), RDB7, Transition1x, RadLogk-AI, CRECK-S, ChemKED, GEOS-Chem KPP, the H₂+OH Bayesian kinetics set</td>
<td>public datasets, attribution in every card</td>
</tr>
<tr>
<td><strong>Restricted but shareable</strong>: no licence file, ShareAlike, or non-commercial</td>
<td>RMG-database, Esther Heid's reaction database and CGR models, TCIT, a flat ORD table (CC BY-SA), openQDC reactive (CC BY-NC)</td>
<td>public but <strong>gated</strong>: users accept the terms; removed on request</td>
</tr>
<tr>
<td><strong>No redistribution</strong></td>
<td>NIST Chemical Kinetics, ReSpecTh, ATcT, published mechanism collections, ACS supporting information</td>
<td>scripts and cards only; <strong>private</strong> repos for my own development</td>
</tr>
<tr>
<td><strong>Already on HF</strong></td>
<td>the Open Reaction Database (<code>open-reaction-database/ord-data</code>, CC BY-SA 4.0)</td>
<td>link it, don't re-upload</td>
</tr>
</tbody>
</table>
<figure class="rxf" data-rxfig="fig/p10_flow.json"><figcaption>Figure 1. Every source in the collection and the tier its licence puts it in. Hover a ribbon to follow one source.</figcaption></figure>
<figure class="rxf" data-rxfig="fig/p10_records.json"><noscript><img loading="lazy" alt="Records built so far, by licence tier" src="fig/p10_records.png" /></noscript><figcaption>Figure 2. Records converted to Parquet so far (log scale). Green: open licence. Orange: no licence file in the source, so gated and attributed. The Zenodo- and figshare-hosted open sets (RGD1 energies, RDB7, Transition1x, RadLogk-AI, CRECK-S) have conversion scripts but are fetched separately.</figcaption></figure>
<h3>"No licence" is not "free to use"</h3>
<p>Legally, a public repository with no licence is all rights reserved. Being non-commercial — this whole project is — doesn't change that. RMG-database is the uncomfortable example: it holds 25,216 thermo-library species, 35,081 kinetics-library reactions, 2,698 NIST rate determinations of 968 reactions, 9,585 training reactions and 4,134 rate rules, it's the backbone of a lot of automated mechanism generation, and its data files carry no licence. Heid's reaction database and models, and TCIT (from the group I did my PhD in), are in the same position.</p>
<p>I've put these up gated, with full attribution and a note that they come down if the authors object. The clean fix is one email per group asking for a licence (CC BY 4.0 would do). If you maintain a reaction dataset: please add a LICENSE file. It's the difference between your data being reused and being quietly re-derived.</p>
<h3>ShareAlike and NonCommercial travel with the data</h3>
<p>ORD is CC BY-SA 4.0, so any table I derive from it has to stay CC BY-SA. openQDC's reactive sets are CC BY-NC, so they can't sit in a collection that someone might use commercially without that being clear. Mixing tiers inside one dataset is how licence obligations get lost; I keep them as separate repos.</p>
<h2>Two things the conversion caught</h2>
<ul>
<li><strong>RGD1's first posting swapped forward and reverse barriers for about 24% of reactions.</strong> The corrected file is on figshare; the converter refuses the first version.</li>
<li><strong>RadLogk-AI's raw rate-constant column is off by powers of ten in 33 rows.</strong> The converter applies the fixes and records them in the card.</li>
</ul>
<p>Neither is unusual. They're exactly the kind of thing post 1 of this series found in the RMG libraries — unit labels and transcription slips that look like chemistry until you plot them.</p>
<h2>Hosting the models, cheaply</h2>
<p>Some of these come with models, and the obvious next step is to let people query them in a browser. On Hugging Face's free CPU tier:</p>
<ul>
<li>a <strong>group-additivity</strong> thermochemistry Space (pgradd, MIT) works now — ethanol comes out at ΔHf = −56.2 kcal/mol;</li>
<li>a <strong>TCIT lookup</strong> Space works for the 41,108 molecules TCIT has predictions for (ethanol −234.4 kJ/mol, within a kJ/mol of the group-additivity value of −235.1);</li>
<li>an <strong>EGAT</strong> barrier Space and Heid's <strong>CGR Chemprop</strong> ensembles are written but not yet tested.</li>
</ul>
<p>The free tier sleeps after 48 hours without visitors and takes 30 seconds to a couple of minutes to wake. A T4 GPU is about $0.40/hour; an always-on deployment is roughly $300–800 a month per model plus engineering time. That last step is a grant-funding question, not a weekend one.</p>
<h3>Reproduce it</h3>
<p><code>hf_datasets/</code> in the InteractiveRxn repo has a folder per dataset (card, <code>convert.py</code>, and Parquet where the source was reachable) and the upload commands per tier; <code>hf_spaces/</code> has the Spaces.</p>
