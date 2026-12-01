---
{
 "series": "Reaction data, honestly",
 "status": "published",
 "date": "2026-12-01",
 "title": "How big is reaction space? RGD-1 to RGD-3",
 "slug": "how-big-is-reaction-space",
 "order": 22,
 "read_minutes": 5,
 "thread": "space",
 "icon": "how-big-is-reaction-space",
 "hero": "fig/p22_sweep.json",
 "description": "Iterating RGD1's enumeration from 24 small reactants: the median reactant reaches 37 reactions at depth 1, about 1,300 at depth 2 and about 12,700 at depth 3 (×34, then ×14), depth-1 counts grow as heavy atoms cubed, and distinct bare reaction centres grow far slower than reactions.",
 "dek_html": "Iterating RGD1's enumeration from 24 small reactants: the median reactant reaches 37 reactions at depth 1, about 1,300 at depth 2 and about 12,700 at depth 3 (×34, then ×14), depth-1 counts grow as heavy atoms cubed, and distinct bare reaction centres grow far slower than reactions.",
 "blurb": "Iterating RGD1's enumeration from 24 small reactants: the median reactant reaches 37 reactions at depth 1, about 1,300 at depth 2 and about 12,700 at depth 3 (×34, then ×14), depth-1 counts grow as heavy atoms cubed, and distinct bare reaction centres grow far slower than reactions."
}
---
<p>RGD1 stops at graph depth 1: one round of break-two, form-two (b2f2) from each reactant. The obvious question is what happens if you keep going, applying the same enumeration to the products, as an RGD2 or RGD3 would. Does reaction space just explode, or does the chemistry inside it saturate? I ran the sweep on 24 reactants with 3–10 heavy atoms (C, H, N, O; all drawn from RDB7 and RGD1 reactants).</p>
<h2>Result 1: ×34, then ×14</h2>
<p>For the median reactant, depth 1 gives 37 reactions, depth 2 gives 1,288, and depth 3 about 12,700. Per reactant, the median branching is ×34 from depth 1 to 2 and ×14 from 2 to 3. Depth-1 counts grow with size as roughly (heavy atoms)<sup>3.0</sup>; for the 8–10 heavy-atom reactants, depth 3 is a median of about 280,000 reactions per reactant, up to 1.2 million.</p>
<figure class="rxf" data-rxfig="fig/p22_sweep.json"><noscript><img loading="lazy" alt="Reactions reachable at depth 1, 2 and 3 against reactant size" src="fig/p22_sweep.png" /></noscript><figcaption>Figure 1. Reactions reachable from one reactant at each depth, log scale. Depth 3 is sampled for the larger reactants: 20 expanded states per reactant, scaled up by the number of states available (hover a point to see the sampling).</figcaption></figure>
<p>That's per reactant. RGD1 has 176,992 reactions because it stops at depth 1; multiply a depth-3 count like these by RGD1's reactant set and you are orders of magnitude past anything anyone will compute transition states for.</p>
<h2>Result 2: the reaction centres saturate long before the reactions do</h2>
<p>The more interesting curve is what's <i>inside</i> those reactions. Counting distinct bare reaction centres (the atoms that change and how), the median reactant goes 24 → 115 → 188 cumulative over the three depths. Per reactant that is a median +16% from depth 2 to depth 3, while the reactions themselves grew ×14. Radius-1 centres (centre plus one shell of neighbours) are in between: 36 → 1,110 → 1,750, still climbing (+35% per reactant from depth 2 to 3).</p>
<figure class="rxf" data-rxfig="fig/p22_saturate.json"><noscript><img loading="lazy" alt="Median reactions and centres per reactant by depth" src="fig/p22_saturate.png" /></noscript><figcaption>Figure 2. Medians over the 24 reactants, log scale. Reactions are per depth; centres are cumulative.</figcaption></figure>
<p>Read with care: at depth 3 only sampled states are expanded, so the centre counts there are lower bounds. The six reactants small enough to enumerate fully (3–4 heavy atoms) still show the shape — e.g. oxete (C1=COC1) goes 8 → 41 → 53 bare centres and 8 → 59 → 82 radius-1 centres — but the "+16%" itself shouldn't be quoted as a constant of nature.</p>
<h2>So what</h2>
<p>Two practical things. First, a barrier model that has learned bare centres well is learning something close to finite: per reactant, a couple of hundred kinds of bond change cover what depth-3 enumeration produces from a small CHNO molecule. Second, the explosion is in the <i>environment</i> around the centre, which is exactly where the next post's additivity question lives.</p>
<p>The run is cheap at this size: median 3.9 s per reactant for all three depths, the slowest 62 s, on two CPUs.</p>
<h3>Reproduce it</h3>
<p><code>examples/rgd1_style_cards/sweep.py</code> and <code>sweep_more.py</code> (InteractiveRxn's <code>explore/enumerate.py</code> b2f2 enumerator, iterated) write <code>sweep_all.json</code>, which has every per-depth count and the sampling for each reactant.</p>
