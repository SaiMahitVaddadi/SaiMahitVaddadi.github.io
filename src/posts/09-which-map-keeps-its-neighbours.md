---
{
 "title": "Which map of reaction space keeps its neighbours?",
 "slug": "which-map-keeps-its-neighbours",
 "order": 9,
 "date": "2026-12-01",
 "read_minutes": 4,
 "thread": "space",
 "icon": "which-map-keeps-its-neighbours",
 "hero": "fig/p9_maps.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "Six reaction fingerprints × UMAP, t-SNE and FloDR on 2,100 reactions. t-SNE keeps the most nearest neighbours, FloDR almost never puts unrelated reactions together, and UMAP, the default, is last on both every time.",
 "dek_html": "Six reaction fingerprints × UMAP, t-SNE and FloDR on 2,100 reactions. t-SNE keeps the most nearest neighbours, FloDR almost never puts unrelated reactions together, and UMAP, the default, is last on both every time.",
 "blurb": "Six reaction fingerprints × UMAP, t-SNE and FloDR on 2,100 reactions. t-SNE keeps the most nearest neighbours, FloDR almost never puts unrelated reactions together, and UMAP, the default, is last on both every time."
}
---
<p>Every reaction-ML paper seems to have one: a 2D map of reaction space, points coloured by something, clusters circled. Mine has one too — the <a href="https://github.com/SaiMahitVaddadi/InteractiveRxn">reaction explorer</a> puts the 2,100 gold reactions from post 2 on a UMAP of DRFP fingerprints. I'd never checked how much of the fingerprint's structure that map actually keeps. So I made 18 maps — six fingerprints × three projections — and scored each one. Two results:</p>
<ol>
<li><strong>t-SNE keeps the most neighbours for every fingerprint, and FloDR is the most trustworthy for every fingerprint.</strong> UMAP, the one everyone uses, is last on both measures for all six fingerprints.</li>
<li><strong>A map being faithful to its fingerprint isn't the same as the fingerprint grouping chemistry well.</strong> The fingerprint that's easiest to flatten is the RDKit structural one, which describes the molecules, not the reaction.</li>
</ol>
<h2>The setup</h2>
<p>Same 2,100 reactions as post 2: 1,200 RGD1 and 400 RDB7 elementary steps and 500 patent-style reactions. Six fingerprints:</p>
<ul>
<li><strong>DRFP</strong> (2048 bits, radius 3) on the unmapped reaction SMILES — the usual default;</li>
<li><strong>RDKit difference fingerprint</strong> (atom-pair counts, products minus reactants);</li>
<li><strong>RDKit structural fingerprint</strong> (path bits of reactants and products, side by side);</li>
<li><strong>Morgan difference</strong> (radius-2 counts, products minus reactants);</li>
<li><strong>Reaction-centre Morgan</strong> (environments of radius 0–2 rooted on the atoms whose bonds change) — uses the gold atom map;</li>
<li><strong>CGR-Morgan</strong> (Weisfeiler–Lehman radius 2 on the condensed graph of reaction) — also uses the gold map.</li>
</ul>
<p>Three projections: UMAP (n_neighbors 20, min_dist 0.15), t-SNE (openTSNE, perplexity 30), and <a href="https://github.com/daenuprobst/flodr">FloDR</a> (Baraka &amp; Probst 2026), a normalising-flow method whose map is the first two coordinates of an invertible flow. FloDR ran in its fast mode for 1,600 steps on the first 50 principal components. All seeds were fixed at 7.</p>
<figure class="rxf" data-rxfig="fig/p9_maps.json"><noscript><img loading="lazy" alt="The 18 maps" src="fig/p9_maps.png" /></noscript><figcaption>Figure 1. The 18 maps: pick a fingerprint and a projection. 700 of the 2,100 reactions are drawn, coloured by source (orange RGD1, violet RDB7, blue patent). The corner gives the two scores for that map.</figcaption></figure>
<h2>Two ways to score a map</h2>
<p>A 2D map can fail in two directions. It can tear neighbourhoods apart, so reactions that are close in fingerprint space end up far apart. Or it can glue unrelated reactions together. I measured both, with each fingerprint's own metric (Jaccard for bit vectors, cosine for count differences) as the truth:</p>
<ul>
<li><strong>Kept</strong>: for each reaction, take its 10 nearest neighbours in fingerprint space and count how many are also among its 10 nearest on the map. Average over reactions.</li>
<li><strong>Trustworthiness</strong> (scikit-learn, k = 10): penalises map neighbours that weren't near in fingerprint space. 1 means the map never invents a neighbour.</li>
</ul>
<figure class="rxf" data-rxfig="fig/p9_scores.json"><noscript><img loading="lazy" alt="Scores for all 18 maps" src="fig/p9_scores.png" /></noscript><figcaption>Figure 2. Left: share of each reaction's 10 nearest neighbours that the map keeps. Right: trustworthiness. Grey UMAP, rust t-SNE, blue FloDR.</figcaption></figure>
<table>
<thead>
<tr>
<th>Fingerprint</th>
<th>UMAP kept / trust</th>
<th>t-SNE kept / trust</th>
<th>FloDR kept / trust</th>
</tr>
</thead>
<tbody>
<tr>
<td>DRFP</td>
<td>27% / 0.840</td>
<td>38% / 0.880</td>
<td>29% / 0.924</td>
</tr>
<tr>
<td>RDKit difference</td>
<td>27% / 0.859</td>
<td>38% / 0.904</td>
<td>32% / 0.909</td>
</tr>
<tr>
<td>RDKit structural</td>
<td>36% / 0.973</td>
<td>49% / 0.985</td>
<td>46% / 0.987</td>
</tr>
<tr>
<td>Morgan difference</td>
<td>30% / 0.896</td>
<td>40% / 0.927</td>
<td>36% / 0.936</td>
</tr>
<tr>
<td>Reaction-centre Morgan</td>
<td>31% / 0.905</td>
<td>42% / 0.933</td>
<td>37% / 0.959</td>
</tr>
<tr>
<td>CGR-Morgan</td>
<td>24% / 0.840</td>
<td>35% / 0.895</td>
<td>29% / 0.957</td>
</tr>
</tbody>
</table>
<p>The ranking doesn't depend on the fingerprint. <strong>t-SNE keeps 35–49% of neighbours</strong>, against 24–36% for UMAP. <strong>FloDR has the highest trustworthiness every time</strong> (0.909–0.987): it rarely puts unrelated reactions next to each other. But it keeps fewer exact neighbours than t-SNE, so it preserves the coarse geometry better than the local order. UMAP is last on both, for every fingerprint.</p>
<p>None of these is great in absolute terms. Even the best map keeps fewer than half of a reaction's ten nearest neighbours. If you're using a 2D map to say "these reactions are similar", check them in the fingerprint itself.</p>
<h2>Faithful to what?</h2>
<p>The top scorer under every projection is the RDKit structural fingerprint. That doesn't make it the best fingerprint for reactions — it just has the most low-dimensional structure to keep. It concatenates reactant and product path bits, so two reactions on similar molecules look alike even if they do different chemistry. The two fingerprints that actually encode the reaction, the centre and CGR ones, sit in the middle.</p>
<p>There's a related trap in the colours. On every map, 71–82% of a reaction's 10 nearest map neighbours come from the same source dataset, against 42% if neighbours were picked at random. The maps mostly separate <em>where the reactions came from</em>. That's real structure: RGD1 and RDB7 are small CHNO elementary steps and the patent set is drug-like chemistry. But it's not the mechanistic grouping people usually read into these pictures.</p>
<h2>What I'd use</h2>
<ul>
<li><strong>To look for local neighbours</strong> — which reactions resemble this one — t-SNE. It keeps the most.</li>
<li><strong>For a picture whose clusters you can trust</strong>, FloDR. It almost never invents a neighbour, and as a flow it can map new reactions in and back out. The cost is time: 8–12 minutes per fit on 2 CPUs here (about 35 for the centre fingerprint), against seconds to a minute for UMAP and t-SNE.</li>
<li><strong>UMAP</strong> I'd keep only because it's fast and familiar. On these data it's never the best choice.</li>
</ul>
<p>And whichever map you use, say which fingerprint it's faithful to. That's a statement about the fingerprint, not about chemistry.</p>
<p>One fingerprint is missing: RXNFP, the BERT reaction fingerprint. Installing its package wasn't permitted in my build environment. With <code>pip install rxnfp</code> the script picks it up.</p>
<h3>Reproduce it</h3>
<p><code>examples/atom_mapping_gold/embed_2100.py</code> in the InteractiveRxn repo builds all 18 maps and both scores, written to <code>embeddings_2100.json</code>. The explorer's Fingerprint and Projection menus switch between them.</p>
