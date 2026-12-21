| Claim | Paper value | My value | Verdict |
|---|---|---|---|
| **RQ4** | | | |
| Sample: posts | 90,944 | 90,944 | MATCH |
| Sample: people | 2,303 | 2,303 | MATCH |
| (a) personal story vs industry insight, reactions, ln(1+count) | 1.87x [1.81, 1.93] | 1.874x [1.815, 1.935] | MATCH |
| (a) same, comments | 1.71x [1.65, 1.77] | 1.709x [1.649, 1.770] | MATCH |
| (a) same, reposts | 0.90x [0.88, 0.91] | 0.895x [0.879, 0.912] | MATCH |
| (b) posts with 10+ reactions | 70,058 | 70,058 | MATCH |
| (b) of those, with a reaction breakdown | 70,047 | 70,047 | MATCH |
| (b) reposts per 100 reactions, personal story | -1.37 [-1.49, -1.25] | -1.371 [-1.494, -1.249] | MATCH |
| (b) comments per 100 reactions, question ending | 3.50 [2.48, 4.53] | 3.502 [2.480, 4.525] | MATCH |
| (b) insightful share, 1,500+ characters (points) | 1.69 [1.52, 1.86] | 1.689 [1.521, 1.856] | MATCH |
| (b) celebrate share, labeled celebratory (points) | 8.99 [8.63, 9.36] | 8.991 [8.625, 9.356] | MATCH |
| (c) Poisson, question ending, comments | 0.95x [0.87, 1.05] | 0.954x [0.868, 1.049] | MATCH |
| (c) Poisson, question ending, reactions | 0.81x [0.75, 0.89] | 0.814x [0.747, 0.887] | MATCH |
| (c) Poisson, question ending, comments / reactions | 1.17x [1.07, 1.29] | 1.172x [1.068, 1.287] | MATCH; my person bootstrap (B=200) interval [1.09, 1.29] |
| (c) Poisson, personal story, reposts / reactions | 0.38x [0.30, 0.48] | 0.381x [0.304, 0.479] | MATCH; my person bootstrap (B=200) interval [0.31, 0.46] |
| (d) posts with zero reposts | 49,762 | 49,762 | MATCH |
| Log scale: comparisons passing Holm (of 42) | 34 | 34 | MATCH |
| Log scale: traits covered | 21 | 21 | MATCH |
| Raw counts: comparisons passing Holm (of 42) | 22 | 22 | MATCH |
| Raw counts: traits covered | 18 | 18 | MATCH |
| Raw counts: traits with no rejection | PDF, celebratory, tags a company | format: PDF document, topic: celebratory, tags a company | MATCH |
| Four rate/share contrasts keep direction in both halves, both years, 30+ days | same direction in all 5 | signs (reposts/100, comments/100, insightful, celebrate) -1,1,1,1 in all 5, every interval excludes 0 | MATCH |
| **RQ5** | | | |
| (a) authors with a follower count | 637 | 637 | MATCH |
| (a) their posts | 30,244 | 30,244 | MATCH |
| (a) authors without | 1,666 | 1,666 | MATCH |
| (a) median of person medians, with count | 50.50 [45.50, 55.00] | 50.500 [45.500, 56.000] | MISMATCH; point identical; interval end is bootstrap seed |
| (a) median of person medians, without | 25.25 [23.50, 27.00] | 25.250 [23.500, 27.000] | MATCH |
| (b) authors in the log slope | 631 | 631 | MATCH |
| (b) their posts | 29,960 | 29,960 | MATCH |
| (b) slope of log median reactions on log followers | 0.57 [0.51, 0.63] | 0.569 [0.511, 0.627] | MATCH; my analytic HC1 interval [0.510, 0.627] |
| (b) multiplier per doubling | 1.48x [1.42, 1.54] | 1.483x [1.425, 1.545] | CLOSE |
| (b) median reactions per 1,000 followers, bottom third | 11.4 [9.9, 13.1] | 11.40 [9.92, 13.05] | MATCH |
| (b) median reactions per 1,000 followers, middle third | 7.4 [6.4, 8.0] | 7.39 [6.37, 7.96] | MATCH |
| (b) median reactions per 1,000 followers, top third | 4.4 [3.7, 5.1] | 4.42 [3.69, 5.06] | MATCH |
| (b) follower cutoff 1 | 4,387 | 4,387 | MATCH |
| (b) follower cutoff 2 | 11,662 | 11,662 | MATCH |
| (c) tags a person, follower lower third | 1.20x [1.14, 1.27] | 1.204x [1.144, 1.267] | MATCH |
| (c) tags a person, follower upper third | 1.01x [0.95, 1.08] | 1.011x [0.949, 1.076] | MATCH |
| (c) upper / lower, followers | 0.84x [0.77, 0.91] | 0.839x [0.773, 0.912] | MATCH |
| (c) later posts in the earlier-reaction model | 46,045 | 46,045 | MATCH |
| (c) earlier-reaction cutoff 1 | 18 | 18 | MATCH |
| (c) earlier-reaction cutoff 2 | 51 | 51 | MATCH |
| (c) tags a person, earlier-reaction lower third | 1.40x [1.31, 1.50] | 1.399x [1.309, 1.495] | MATCH |
| (c) tags a person, earlier-reaction upper third | 1.02x [0.98, 1.06] | 1.021x [0.980, 1.064] | MATCH |
| (c) upper / lower, earlier reactions | 0.73x [0.67, 0.79] | 0.730x [0.675, 0.790] | MATCH |
| (d) celebratory, company page followers, upper / lower (03-model.txt:59; appendix) | 0.686x [0.627, 0.750] | 0.6856x [0.6269, 0.7497] | MATCH |
| (d) posts in the page-follower model | 88,769 | 88,769 | MATCH |
| Differences passing Holm (12 tests), fc | 1 | 1 | MATCH |
| Differences passing Holm (12 tests), prior | 4 | 4 | MATCH |
| Differences passing Holm (12 tests), role | 7 | 7 | MATCH |
| Differences passing Holm (12 tests), emp | 5 | 5 | MATCH |
| Differences passing Holm (12 tests), cfc | 5 | 5 | MATCH |
| Follower tag result misses Holm in 2025 and in one half | miss in half A and 2025 | half A miss (p 0.234), half B pass (p 0.000), 2025 miss (p 0.244), 2026 pass (p 0.001) | MATCH |
| Earlier-reaction tag result passes both years, both halves | pass x4 | pass (p 0.000), pass (p 0.000), pass (p 0.000), pass (p 0.000) | MATCH |
| Celebratory by page followers lower in each half and year | below 1 x4, pass x4 | 0.677 pass (p 0.000), 0.709 pass (p 0.000), 0.730 pass (p 0.000), 0.672 pass (p 0.000) | MATCH |
| Same direction in all five groupings | tagging a person, hiring | topic: hiring, tags a person | MATCH |
