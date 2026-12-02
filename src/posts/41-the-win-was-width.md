---
{
 "series": "New molecular fingerprints",
 "status": "published",
 "date": "2026-12-01",
 "title": "The win was vector width, not bonds",
 "slug": "the-win-was-width",
 "order": 41,
 "read_minutes": 5,
 "thread": "molfp",
 "icon": "the-win-was-width",
 "hero": "fig/p41_width.json",
 "description": "Concatenating a radius-1 bond fingerprint onto ECFP2 beats ECFP4 by about +1.1 margin units in both models. Give ECFP4 the same 4096 bits the concatenation implicitly has, and the advantage falls to +0.24 and +0.09 with intervals spanning zero. The comparison most people would publish is the one without the control.",
 "dek_html": "Concatenating a radius-1 bond fingerprint onto ECFP2 beats ECFP4 by about +1.1 margin units in both models. Give ECFP4 the same 4096 bits the concatenation implicitly has, and the advantage falls to +0.24 and +0.09 with intervals spanning zero. The comparison most people would publish is the one without the control.",
 "blurb": "Concatenating a radius-1 bond fingerprint onto ECFP2 beats ECFP4 by about +1.1 margin units. Give ECFP4 the same 4096 bits the concatenation implicitly has, and the advantage falls to within noise."
}
---
<p>One configuration beat the baseline. ECFP at radius 1, concatenated with a radius-1 bond-rooted fingerprint, against ECFP4 counts: <b>+1.10</b> margin units under the random forest (89% HDI 0.34 to 1.83) and <b>+1.09</b> under the linear model (0.13 to 2.03). Both intervals clear of zero, both models agreeing, and the construction matches published prior art that reports the same kind of gain.</p>
<p>This is the result that would have been the headline. It is also where a benchmark decides what kind of benchmark it is.</p>
<h2>What the concatenation quietly changed</h2>
<p>Two 2048-slot vectors stapled together are a 4096-slot vector. The comparison was not "ECFP plus bonds versus ECFP"; it was "4096 slots versus 2048 slots". And vector width is, on its own, a performance lever: a wider fold collides less, so more features stay distinguishable, so both models see a cleaner feature space. Any concatenation at all gets that for free, whatever the second fingerprint contains.</p>
<figure class="rxf" data-rxfig="fig/p41_width.json"><figcaption>Figure 1. The same concatenation (ECFP2 + a radius-1 bond fingerprint) measured against ECFP4 at 2048 bits and at 4096 bits, in margin units above the reference. Hover for the 89% highest-density intervals: both of the upper pair exclude zero, both of the lower pair span it. Five datasets in the random forest arm.</figcaption></figure>
<h2>Give the baseline the same width</h2>
<p>Run ECFP4 at 4096 bits and compare again. The advantage drops to <b>+0.24</b> under the random forest (−0.56 to +1.05) and <b>+0.09</b> under the linear model (−0.53 to +0.78). Both intervals straddle zero, and the point estimates are a tenth to a quarter of a margin unit — a fifth of the effect that the uncontrolled comparison showed.</p>
<p>So four-fifths of the apparent gain was slots, not bonds. Had ECFP4 at 4096 bits not been in the baseline grid from the start, I would have written a post claiming a bond-centred fingerprint improves on ECFP4, with two model families and a credible interval clear of zero to back it.</p>
<h2>The control isn't perfect either</h2>
<p>Being fair to my own negative result: ECFP2+BM1 against ECFP4 at 4096 bits is matched on width but not on radius. One arm reaches two bonds out from each atom; the other reaches four. So the residual +0.09 to +0.24 confounds "has bond features" with "has a different receptive field", and I can't attribute what's left to either.</p>
<p>The clean version of this experiment holds radius fixed and width fixed and varies only whether the second notation is present — ECFP2 plus bonds against ECFP2 at double width, radius by radius. That is the experiment to run before anyone claims a bond-centred concatenation helps. I did not run it, and the series doesn't need it to reach its conclusion: whatever is left after the width control is small enough that the whole idea is, at best, a marginal effect hiding inside a well-known one.</p>
<h2>Why this generalises past fingerprints</h2>
<p>The pattern is not specific to chemistry. Any time a new representation is formed by appending something to an old one, three things change at once: the information content, the dimensionality, and the hashing pressure. Reporting the first while silently varying the other two is how a method gets published and then fails to reproduce elsewhere. The cheap defence is to put the width-matched baseline in the grid before you look at any result, so the control is already there when the exciting number appears.</p>
<p>It cost me one configuration in the baseline list and saved me from the wrong conclusion.</p>
