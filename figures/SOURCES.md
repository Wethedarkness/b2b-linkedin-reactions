# Figure sources

Paths below start at `analysis/` unless stated otherwise. `plot.mjs` reads the saved files, and each numbered module writes one figure to `docs/img/`. `value`, `lo`, `hi` are the estimate and 95% interval unless noted. Point positions use the saved values. Labels are rounded for display. Brackets are pointwise intervals. Axis ticks, heat-map bins and reference lines are plotting choices. Run the build and check commands in the [README](../README.md) in one environment. The PNG renderer uses installed fonts, so different font sets can change the pixels.

## 1. The person or the post

- A is descriptive. `node figures/aggregate.mjs` with `B2B_DATA_DIR` pointing to the replication folder runs `lib.mjs:loadBench()` without overrides. The optional `--check` compares rather than writes. `figures/density.json` contains only global `edges` plus per-group `people`, `median` and `bins[]`. The 80 equal-rank groups have 28 or 29 authors each. Each column reports the median of individual medians and counts of posts. Contiguous half-integer edges from −0.5 to 9.5 isolate each integer from 0 through 9. Subsequent upper edges are `round(10^(j/10)) − 0.5` for j = 11 through 42. The vertical positions use log10(1 + count) on those edges. The fixed top edge is 15,848.5 and the sample maximum is 15,237. The script rejects out-of-range posts. Color thresholds count posts per cell, not probabilities. Sample dates, N and company count: §2, `rq2/out/01_main.txt` lines 1–2.
- B uses `rq1/numbers.json` IDs `tail10_n`, `tail10_cut`, `tail10_elite`, `tail10_hit`, `tail10_below` from `out/C.txt`. Counts are ranked with seeded tie breaking as in `rq1/scripts/C.mjs` (171204); taking all counts above the cutoff would give the wrong sample. Rank authors by their full histories. Leave one post out only when comparing with its own author's distribution. The three shares overlap.
- C uses `main_random_n` and `main_random_{who,what,left}` from `rq1/out/A.txt`. These are shares of squared log error relative to month only. Multiply fractions in B and C by 100. Intervals resample authors. The compact rendering uses the same inputs.
- The 11.6% and the 60.9% in the text are from `rq1/out/share.txt`, a check I added after the paper. I calculated the reversed order in the caption from `rq1/out/A.txt`: `(main_random_traits − main_random_month) / (1 − main_random_month)` for traits and `(main_random_full − main_random_traits) / (1 − main_random_month)` for author history.

All five figures have wide and stacked phone SVG and PNG editions. The phone versions use the same input records. The two figure CSVs preserve the precision of their source records. `docs/figures/` contains byte-identical copies so the downloads work with only `docs/` served.

## 2. Post traits and account size

- A: `rq2/out/01_main.json`, all 32 `main.*` records with intervals. `traitPosts` counts posts, `pass` encodes Holm across all 32. Names and reference groups follow `lib.mjs:traits({time:true})`. The link-in-text flag excludes cards. The axis is logarithmic.
- B: `rq4/out/analysis.txt` JSON lines filtered to `scope=all`, `model=A`, `on=c,s`, keyed by `t`. These are the 21 log-count-plus-one rows without timing. The teal square is comments and the purple diamond is reposts. `figures/fig2-values.csv` joins A and B by trait name. The 11 timing rows leave comment and repost fields empty. No Poisson estimates appear in the figure. The two in the text are the Poisson column of `rq2/out/02_robust.txt`. The separate raw-count comparison in the caption is `rq4/numbers.json:rq4.DC.any` of `rq4.traits` (§6).
- C: same B1 rows as Figure 5B. The source cannot see PDFs, so text includes PDFs here only. Missing cells are not zeroes.
- D: `rq5/numbers.json` IDs `rq5.rate0` through `rq5.rate2` including `n_people`, `rq5.twice` and `rq5.fc.full.11.{low,high}`. See §7 and Table 6. Only 637 authors have follower counts and only 631 have positive medians. The doubling estimate compares people; the tag estimates compare posts within the same person.

## 3. The image or the occasion

`rq3/numbers.json`, each record has its exact output line. A: `rq3.a{0..5}.{posts,occ,event,personal_story,hiring,company_update,celebratory,industry_insight,product_update,customer_highlight,meme}` in `lib.mjs:FORMATS` order. Shares already use percentages. `figures/fig3-values.csv` includes the 60 values and author-clustered 95% intervals, including the six occasion rows shown in full. B: `rq3.b{1..6}_{1,2}` for one or two and three or more images, versus text only. Day and hour are omitted. Caption: §5, final share of the initial log gap. Tables 4 and 15 give format denominators and topic shares.

## 4. The team and the week

`rq7/numbers.json` and its linked `out/s1-timing.txt`, `out/s2-weeks.txt`. A: `gap_own_0..4`, `gap_mate_0..3`, different windows as in paper Figure 3. B: `own24` and `mate24`, then suffixes `_pm` and `_pw`. A and B use 88,868 posts at 586 companies (§8). C: `pw_0..2` (`n_units` = person-weeks) and `wk_own0..2` (`n_posts`), in order 2, 3, 4–5 originals vs. 1. Company-clustered intervals. `wk_own1` rounds to 0.83.

## 5. Six years

The second source is distinct but overlaps the main sample. Tab-separated output records start with `@` then ID, estimate, lower, upper, posts and people. A: `rq6/out/a_habits.txt`, `A2.{trait}.{year}`, `A2.medlen.{year}`, `A.posts.{year}`. All 125,052 posts by 1,223 people. Habits are descriptive. B: `rq6/out/b_multipliers.txt`, `B1.reactions.{trait}.{year}` plus `A.posts10` and `A.people10` from the habits file. The ten-post rule applies per person per year. C: `B2.reactions.{trait}.{early,late,ratio}`; `B2.N`, `B2.G` and the B2 heading give pooled counts and overlap. The late/early ratios are fitted contrasts. See §9 for the separately balanced 266-person check.

## Correction

In §§1 and 4, I compare two ways to count quote reposts on 123,635 posts (`rq2/out/02_robust.txt`). For the main estimate I exclude quote reposts and apply the ten-post rule again (`rq2/out/01_main.txt`). The earlier 123,690-post run in `rq2/out/historical.txt` used a different sample.
