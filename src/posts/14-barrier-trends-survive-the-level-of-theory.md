---
{
 "title": "Barrier trends survive the level of theory; the offset doesn't",
 "slug": "barrier-trends-survive-the-level-of-theory",
 "order": 14,
 "date": "2026-12-01",
 "read_minutes": 3,
 "thread": "data",
 "icon": "barrier-trends-survive-the-level-of-theory",
 "hero": "fig/pC_scatter.json",
 "status": "published",
 "series": "Reaction data, honestly",
 "description": "On 20,848 reactions computed at two levels of theory, B97-D3 and ωB97X-D3 rank barriers almost identically, but the gap between them runs from 3 to 11 kcal/mol depending on how many bonds break and form.",
 "dek_html": "On 20,848 reactions computed at two levels of theory, B97-D3 and ωB97X-D3 rank barriers almost identically, but the gap between them runs from 3 to 11 kcal/mol depending on how many bonds break and form.",
 "blurb": "On 20,848 reactions computed at two levels of theory, B97-D3 and ωB97X-D3 rank barriers almost identically, but the gap between them runs from 3 to 11 kcal/mol depending on how many bonds break and form."
}
---
<p>Grambow, Pattanaik and Green computed the same gas-phase reactions twice: once cheaply with B97-D3/def2-mSVP and once with ωB97X-D3/def2-TZVP. Heid's reaction database keeps both as a pretraining set and a training set, and 20,848 atom-mapped reactions appear in both. That's an unusually clean experiment: same reactions, same transition-state search, two functionals. Two results:</p>
<ol>
<li><strong>The ranking survives; the offset doesn't.</strong> Barriers at the two levels have a Spearman correlation of 0.975, and the bNfM classes come out in nearly the same order (0.976). But ωB97X-D3 sits a median 3.2 kcal/mol above B97-D3 for <code>b1f2</code> and 10.9 kcal/mol above it for <code>b3f3</code>.</li>
<li><strong>What predicts the barrier is the direction, not the size.</strong> The number of bonds formed minus broken correlates with the barrier at −0.43; the total number of bonds changed at 0.15.</li>
</ol>
<h2>Same reactions, two functionals</h2>
<figure class="rxf" data-rxfig="fig/pC_scatter.json"><noscript><img loading="lazy" alt="B97-D3 against ωB97X-D3 barriers" src="fig/pC_scatter.png" /></noscript><figcaption>Figure 1. Activation energy at B97-D3 against ωB97X-D3 for the same reactions (1,500 of 20,848 drawn), coloured by bNfM class (hover a point for its class). Dashed: parity.</figcaption></figure>

<p>ωB97X-D3 is higher for 90.6% of the reactions, by 8.2 kcal/mol on average (mean absolute difference 8.5, standard deviation 6.7). A constant shift would take out most of that. It's the obvious first Δ-learning baseline, and it's what you'd do if you only had the two numbers.</p>
<h2>The offset depends on the class</h2>
<figure class="rxf" data-rxfig="fig/pC_offset.json"><noscript><img loading="lazy" alt="ωB97X-D3 minus B97-D3 by bNfM class" src="fig/pC_offset.png" /></noscript><figcaption>Figure 2. Median ωB97X-D3 minus B97-D3 barrier per bNfM class (classes with at least 100 reactions). Hover for the interquartile range and count.</figcaption></figure>

<p>Split by bNfM and the "8 kcal/mol" turns into a ladder: <code>b1f2</code> 3.2, <code>b1f1</code> 3.3, <code>b2f3</code> 3.6, <code>b4f4</code> 5.3, <code>b2f1</code> 6.0, <code>b2f2</code> 7.7, <code>b3f2</code> 9.2, <code>b3f3</code> 10.9. The cheap functional underestimates barriers most where the most bonds rearrange at once. The interquartile ranges are wide (for <code>b2f2</code>, 3.8 to 12.9), so class isn't the whole story, but a 7.7 kcal/mol difference between the median offsets of two classes is larger than the few-kcal/mol errors ML models typically report on this data.</p>
<p>The practical upshot: if you transfer a model from B97-D3 pretraining to ωB97X-D3, or correct one level with the other, give the correction the reaction class (or something that knows how many bonds rearrange). A single shift will be too big for additions and too small for b3f3 rearrangements.</p>
<h2>Direction beats size</h2>
<figure class="rxf" data-rxfig="fig/pC_direction.json"><noscript><img loading="lazy" alt="Median barrier by bonds formed minus bonds broken" src="fig/pC_direction.png" /></noscript><figcaption>Figure 3. Median barrier by bonds formed minus bonds broken, at both levels.</figcaption></figure>

<p>Reactions that form one more bond than they break have a median ωB97X-D3 barrier of 21.5 kcal/mol; balanced ones 68.6; ones that break one more than they form 78.1. Same ordering at B97-D3 (16.9, 59.8, 71.2). The total number of bonds changed barely matters by comparison.</p>
<p>This is Bell–Evans–Polanyi in disguise. RDB7 contains every reaction in both directions, so f − b = +1 is mostly the exothermic direction of an addition and −1 its endothermic reverse. The E2/SN2 set shows the same kind of thing within one mechanism family: E2 (a <code>b2f1</code> by the topology count) has a median barrier of 12.0 kcal/mol against 24.3 for SN2 (<code>b1f1</code>).</p>
<p>I tried to test BEP directly by pairing each barrier with a reaction enthalpy from TCIT's heats of formation. Only 3.2% of the reactions (756) have every species in TCIT's table, and the pooled slope on those is 0.50 (r = 0.56). That's too few to say anything per class. RDB7's own enthalpies are on Zenodo, which my build environment can't reach; with them this becomes a proper per-class BEP plot.</p>
<h3>Reproduce it</h3>
<p><code>examples/bnfm_across_datasets/</code> in the InteractiveRxn repo; the two levels are Heid's <code>wb97xd3</code> training and pretraining splits in <code>hf_datasets/heid-reactiondatabase/</code>. <code>figdata.py</code> prints every number above.</p>
