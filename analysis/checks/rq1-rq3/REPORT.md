# Prediction and comparisons within topic

I used a separate loader, least-squares solver and clustered intervals in `replib.mjs`. Run `node sanity.mjs`, `node rq1_rep.mjs`, `node rq1_seedcheck.mjs` and `node rq3_rep.mjs` here. The other scripts check the split, matching, table cells and figure coordinates.

The sample has 90,944 posts by 2,303 people at 587 companies. The two ways I removed the person and month effects agree to within 9e-14. The reference for 1,500 or more characters without timing was 1.35. The fit gives 1.3557, which rounds to 1.36.

## Prediction

Using the paper’s split, I get 70.29% of the month-only squared error removed by author history and another 5.50% by post traits. The second number is sensitive to the split. In [200 other splits](out_rq1_seedcheck.txt), the mean was 5.9%, and 188 of 200 estimates fell within the reported interval of 4.9% to 6.1%. The paper’s value was at the 1.5th percentile. The last-fifth split gave 70.01% and 5.70%.

At the top-tenth cutoff, 62 posts tied for 33 places. Different tie breaks give 61.8% to 62.2% of the top posts from the highest-median authors. I held membership fixed in this check. The paper ranks the posts again in each bootstrap draw. I also used different seeds and fewer draws, so interval endpoints can differ.

## Images and occasions

I reproduced the [216 topic and tag values and 36 figure coordinates](out_rq3_extra.txt). The full comparison left 74.1% [69.5, 78.7] of the initial log gap for three or more images. For one or two images the interval included 100%.

Matching the closest dates first gave 2,252 wins and 145 ties in 3,850 pairs. The [alternative chronological match](out_rq3.txt) gave 3,884 pairs and 59.7% wins instead of 58.5%. The bootstrap upper bound for the original match was 60.3% here and 60.2% in the paper.

I did not independently repeat the quote-repost and follower variants, the 300 refits, the 65.3% variant, all random-split sensitivities or the Holm decisions for these two sections.
