# Team and posting frequency

I compared two definitions of a nearby post. Run `node rep.mjs B` and `node rep.mjs C` to compare the two ways of dropping boundary posts. The second gives 88,868 posts by 2,303 people at 586 companies. `node rep2.mjs` uses the paper’s definition. The remaining scripts check precision, restrictions, weekly totals and the share of posts close together.

With two flags and an inclusive 24-hour window I get 0.873 for a nearby post by the same person and 1.016 for a teammate. The paper uses strictly less than 24 hours and accounts separately for quote reposts. That gives 0.876 and 1.013. For 187 posts, another original was exactly 24 hours away. For the weekly comparison I dropped each person’s first and last observed week and kept 86,143 posts.

The [58 estimates](../../rq7/out/s6-teammate-list.txt) reuse the same data. Their intervals include 1 in 49 cases and lie above 1 in nine. None lies entirely below 1. I only observe tracked colleagues and short windows. I cannot rule out changes over months.

Rounding twice shifted five appendix values by 0.001: two same-person estimates, the no-controls upper bound, the 2025 teammate estimate and the top-person upper bound. The [six-decimal check](out_rep3_precision.txt) supports the values printed in the published paper. The list counts model estimates, and the top-person comparison pools 259 companies. I omit the individual batch ranks and the two highest posting bands to protect small groups.

I checked the reported counts and intervals without separately refitting the two-person week restriction, the split by teammates’ sample size, the before/after split and weekly frequency by company half. The employee counts, topic labels and reaction counts come from the original file.
