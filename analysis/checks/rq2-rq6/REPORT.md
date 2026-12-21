# Post traits and the six-year comparison

I read both samples separately from the main analysis and fitted the models with person effects and explicit month indicators. Run `node --max-old-space-size=4832 replicate.mjs` and then `node audit.mjs` here. The second command compares the estimates and the cited output rows. See the [saved comparison log](audit.log).

## Post traits

The [historical fit](../../rq2/out/historical.txt) used 123,690 posts. I cannot reconstruct those original rows here. The correction uses 123,635 posts for both ways of classifying quote reposts. Treating them as text gives 2.76696 [2.67016, 2.86727] for three or more images. A separate category gives 1.75. The main sample excludes quote reposts and applies the ten-post threshold again. The checks that include them also enter the range of estimates.

Adding timing changed the other multipliers by at most 0.0023571. A printed change of 0.002 is rounded. The fitted length comparison within text uses 19,721 of 20,041 text posts. Five of 21 traits were flagged under the stated sensitivity rule. Applying Holm separately within each column flags six, including product updates. None reversed direction with an interval excluding the null.

For 88,172 of 88,641 pairs, the next post preceded the estimated count read by more than a day. I do not know when individual reactions arrived.

## Six years

The two-period model includes 383 people early and 994 late, with 340 in both periods. The balanced group has 266 people and 31,427 posts in those periods, versus 48,626 across all six years. No change passed Holm correction for the main ten tests. Four did in the balanced group.

The 2021 held-out result was 0.6667 [0.5925, 0.7204] with a different split and 500 bootstrap draws, versus 0.67 [0.61, 0.72] in the paper. The check flags this difference. I did not independently refit the exploratory rank tests.

The annual output keeps six significant digits. For one or two images in 2021 the log interval half-width rounds to 0.1215 from the saved values and 0.1214 from full precision. The late multi-image upper bound of 2.024998 rounds to 2.02 even though it appears as 2.02500 in the saved output. For the main post traits I use the [full estimates](../../rq2/out/01_main.json) rather than the rounded ledger.
