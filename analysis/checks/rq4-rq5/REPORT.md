# Response types and account size

I removed person effects by subtracting each person’s mean and fitted calendar months as separate indicators. I also fitted Poisson models to raw counts. Run `node replicate.mjs`, `node seedcheck.mjs` and `node claims.mjs` here. The optional runs `SIM=1 node replicate.mjs` and `BOOT=200 node replicate.mjs` generate the simulation and bootstrap checks.

## What the response comparison can show

I randomly thinned reactions, comments and reposts on half the posts. The expected raw counts then differed by a factor of two. In [three simulations](out/sim.json), the multipliers on one plus the counts were about 1.88 for reactions, 1.49 for comments and 1.25 for reposts. Both log-scale comparisons rejected equality each time, even with the same underlying multiplier. Adding one matters more when counts are small. The raw-count estimates were near two, though one of the six ratio tests gave p = 0.03. Neither comparison measures views.

Among 87,611 posts with reaction types, the types failed to sum to the reported total on 541. Another 12 posts had positive reactions and no breakdown. The raw-count models found differences for 18 of 21 traits. The [comparison table](out/claims.md) includes the estimates, intervals and discrepancies.

## Account size

The median of the person medians is 50.50 for people with follower counts. The bootstrap upper endpoint [varies between 55 and 56](out/seedcheck.txt) with the seed. The adjusted p-values can differ in the third decimal because I counted the month indicators in the small-sample correction. For the follower and earlier-reaction groups, the model rows give totals. The group sizes are in the headers on lines 1 and 14 of `../../rq5/out/03-model.txt`.

I did not independently repeat the 15 appendix rows on company changes, role restrictions and exploratory tags, the personal-story mix bootstrap and Holm tests, or all the individual coefficient significance markers. I checked the two families of 42 response comparisons.
