# Data

I used public LinkedIn posts tracked by the [Imagine AI benchmark](https://benchmark.useimagine.ai). I don’t redistribute individual posts or account records. For replication access, email [sky@imagineai.me](mailto:sky@imagineai.me).

The [analysis folders](../analysis/) contain model scripts and saved aggregate results. Each `numbers.json` links selected results to output lines. Some values are rounded, derived from several rows or taken from earlier aggregate fits. The [checks](../analysis/checks/README.md) describe exceptions. The [synthetic example](../README.md#reproduce) uses the same columns. Its dates, counts and categories are simulated, and it cannot reproduce the paper’s estimates.

## `bench-own.jsonl`: one row per post

| column | meaning |
|---|---|
| `id` | LinkedIn activity id |
| `pid`, `cid` | person and company (benchmark UUIDs) |
| `t` | posting time, Unix seconds |
| `r`, `c`, `s` | reactions, comments, reposts |
| `age` | days between posting and the read of the counts |
| `len` | characters in the post text |
| `cat` | one of nine topic labels from a language model (one missing in the main sample) |
| `mt`, `ni`, `vid`, `doc`, `art` | media type, image count, video, PDF document, link card |
| `rep` | quote repost (dropped from the main sample) |
| `nm`, `nc`, `nl` | tagged people, tagged companies, links in text |
| `q`, `hash`, `url` | ends with "?", has hashtags, has a URL |
| `rl` `rp` `re` `ri` `ra` `rf` | reaction types: like, celebrate, love, insightful, support, funny (-1 = no breakdown) |
| `wd`, `hr` | weekday and hour, US Eastern |
| `fc`, `rc` | person's current followers (637 of 2,303 people) and role |
| `ind`, `cfc`, `emp` | company industry, page followers, approximate employees |

The benchmark file covers Jan 1, 2025 through Nov 20, 2026. I use `loadBench()` in [the shared library](../analysis/lib.mjs) to drop quote reposts and counts read less than 14 days after posting. I then keep people with at least 10 posts:
**90,944 posts by 2,303 people at 587 companies.**

For the main sample, set `B2B_DATA_DIR` to the folder containing `bench-own.jsonl`. For 2021 to 2026, I use a separate collection of public posts. Set `B2B_BACKFILL_DIR` to the folder containing `people.json` and `raw/` (one JSON file per author). The defaults are `data/` and `data/backfill/` in this repository. The second source has no topic labels or reaction breakdowns. It cannot distinguish PDF posts from text.
