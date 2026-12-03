---
{
 "series": "Antibody fingerprints, measured",
 "status": "published",
 "date": "2026-12-02",
 "title": "Half an assay can disappear without raising an error",
 "slug": "reading-flab-carefully",
 "order": 49,
 "read_minutes": 6,
 "thread": "abfp",
 "icon": "reading-flab-carefully",
 "description": "Read heavy-chain-only, koenig2017 looks like 53% single mutants; concatenate heavy and light and it is 100%, because the rest mutate the light chain. Of 159 FLAb datasets 69 have equal-length sequences — and the loader reports why each of the other 90 doesn't, rather than dropping them quietly.",
 "dek_html": "Read heavy-chain-only, koenig2017 looks like 53% single mutants; concatenate heavy and light and it is 100%, because the rest mutate the light chain. Of 159 FLAb datasets 69 have equal-length sequences — and the loader reports why each of the other 90 doesn't, rather than dropping them quietly.",
 "blurb": "Read heavy-only, koenig2017 looks like 53% single mutants; concatenate heavy and light and it is 100%. Of 159 FLAb datasets 69 are usable, and the loader reports why each of the rest isn't."
}
---
<p>The benchmark posts in this series have a dependency that gets no credit: a loader. Most of what went wrong in this project went wrong there first, and every defect in it was silent — no exception, no warning, just numbers that were quietly about less data than I thought.</p>
<h2>The one that nearly cost half an assay</h2>
<p>An antibody has two chains. FLAb's CSVs give <code>heavy</code> and, where applicable, <code>light</code>. The obvious first implementation reads the heavy chain, because that is where most of the binding action is and where CDR-H3 lives.</p>
<p>Read that way, <code>koenig2017</code> reports <b>53% single mutants</b> and a maximum Hamming distance of 1. Both numbers look fine. A 53% single-mutant assay is perfectly plausible, and you would proceed.</p>
<p>Concatenate heavy and light, and the same dataset is <b>100% single mutants</b>, 4,275 of them. The missing 47% mutate the <em>light</em> chain. Read heavy-only, those variants are byte-identical to the wild type: the loader records them as unmutated, assigns them a Hamming distance of zero, and the delta-mode fingerprint of every one of them is the zero vector — paired with whatever fitness the assay measured. No error is raised, because nothing is wrong with the arithmetic. Half the assay becomes a cloud of identical inputs with different labels, which is pure noise added to every model trained on it.</p>
<p>So the loader concatenates, and a test pins the fact: this assay must come back at 100% single mutants, and the docstring says why.</p>
<h2>The index reports why, instead of dropping</h2>
<p>Of <b>159</b> datasets in the pinned commit, <b>69</b> have equal-length sequences and can be used in delta mode. The other 90 are indel-containing — delta mode needs alignment and must not silently pad — or use non-standard fitness column names.</p>
<p>The easy implementation filters them out with a list comprehension. Mine returns every dataset with a <code>usable</code> flag and a <b>reason</b> string, because "69 datasets" and "69 of 159, with 90 excluded for these stated reasons" are different claims, and only the second one can be checked by somebody else. It also means a future fix — an aligner, a column-name map — has a list of exactly what it would unlock.</p>
<h2>Three smaller decisions that each have a trap</h2>
<p><b>Pin the data by commit, not by URL.</b> FLAb is a live repository. Others benchmark against specific commits, and numbers from different commits are not comparable. The loader stores a full 40-character SHA and refuses a clone that is at a different one, rather than reading it and producing numbers that look like everyone else's and aren't.</p>
<p><b>Infer the wild type, then expose the check.</b> FLAb doesn't record which sequence is the parent, so the loader takes the per-position consensus. That is correct whenever most variants differ from the parent at few positions — and wrong, silently, when they don't. So the assay object exposes <code>single_mutant_fraction</code> and <code>max_hamming</code>, which let a caller verify the inference held rather than assume it. (My own unit test for the consensus was wrong first: with three sequences the majority at a position can land on a mutant residue. The fixture now uses enough wild-type copies to make the consensus unambiguous.)</p>
<p><b>Thresholds must be relative.</b> Selecting the extreme-effect variants — the cliffs — looks like a job for a cutoff. But FLAb mixes Kd, melting temperatures, titres and ELISA signal, so an absolute threshold means a completely different thing in each dataset, and in some of them it means nothing at all. The selection is a percentile of each assay's own effect distribution, and the test that pins it rescales a fitness column by 1000× and asserts the same rows come back.</p>
<h2>The column I wrongly called degenerate</h2>
<p>One correction against myself. I looked at <code>adams2017</code>, saw a fitness column that printed as zeros at two decimal places, and called it degenerate. It isn't: 215 distinct values between 0 and 10⁻⁵ — a real molar Kd, rounded to nothing by my own print format. The data was fine; my inspection was two decimal places wide.</p>
<p>That is the same class of error as the heavy-chain read, and it points the same way. Every one of these defects produced plausible output. None of them raised anything. The only thing that caught them was checking a quantity whose correct value was known in advance — the single-mutant fraction, the rescaled percentile, the distinct-value count — which is the same discipline as the label-free gate in post 45, applied to data instead of to representations.</p>
