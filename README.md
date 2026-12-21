# What Kinds of LinkedIn Posts Get More Reactions? The Person, the Post and the Team at B2B Companies

[Paper](https://arxiv.org/abs/2612.30300) · [PDF](https://arxiv.org/pdf/2612.30300) · [Project page](https://wethedarkness.github.io/b2b-linkedin-reactions/) · [Figures and sources](figures/SOURCES.md) · [BibTeX](#citation)

I studied 90,944 LinkedIn posts by 2,303 people at 587 B2B companies and found that a person’s other posts predicted reactions far better than all the post traits I measured together.

[![Reactions by author rank, where the top tenth of posts came from and what predicted reactions on a held-out fifth](docs/img/fig1.png)](docs/img/fig1.svg)

## Results

| Comparison | Estimate | 95% interval |
|:--|--:|--:|
| Top 10% of posts written by the highest-median 10% of authors | 62.1% | 56.6–67.8% |
| Month-only squared error removed by author history | 70.3% | 68.3–72.3% |
| Additional share removed by post traits | 5.5% | 4.9–6.1% |
| 3+ images vs. text only | 1.74× | 1.68–1.81 |
| Link card vs. text only | 0.69× | 0.67–0.71 |
| Labeled celebratory vs. industry insight | 2.11× | 2.03–2.20 |
| Teammate posted within 24 hours vs. none | 1.01× | 0.99–1.03 |
| Weekly total, two posts vs. one | 1.92× | 1.88–1.96 |

The first row uses all 90,944 posts and ranks authors by median reactions. Those authors [wrote 11.6% of all posts](analysis/rq1/out/share.txt). I tested predictions on 18,147 held-out posts. Multipliers compare geometric means of one plus reactions within an author. The last row uses weekly totals. I had no view counts and ran no experiments. I corrected the overstated image gap in [my October blog post](https://useimagine.ai/blog/four-habits-b2b-linkedin).

## Files

| Paper section | Analysis | Saved output | Figure |
|:--|:--|:--|:--|
| 3. The person or the post | [rq1](analysis/rq1/) | [Prediction](analysis/rq1/out/A.txt), [top posts](analysis/rq1/out/C.txt) | [1](docs/img/fig1.png) |
| 4. Post traits | [rq2](analysis/rq2/) | [Main model](analysis/rq2/out/01_main.json) | [2](docs/img/fig2.png) |
| 5. The image or the occasion | [rq3](analysis/rq3/) | [Topic mix](analysis/rq3/out/a.txt), [models](analysis/rq3/out/b.txt) | [3](docs/img/fig3.png) |
| 6. Responses | [rq4](analysis/rq4/) | [Response models](analysis/rq4/out/analysis.txt) | [2](docs/img/fig2.png) |
| 7. Account size | [rq5](analysis/rq5/) | [Followers](analysis/rq5/out/02-scale.txt), [traits](analysis/rq5/out/03-model.txt) | [2](docs/img/fig2.png) |
| 8. Team and cadence | [rq7](analysis/rq7/) | [Timing](analysis/rq7/out/s1-timing.txt), [weeks](analysis/rq7/out/s2-weeks.txt) | [4](docs/img/fig4.png) |
| 9. 2021 to 2026 | [rq6](analysis/rq6/) | [Habits](analysis/rq6/out/a_habits.txt), [models](analysis/rq6/out/b_multipliers.txt) | [5](docs/img/fig5.png) |

AI agents wrote and ran the analysis code, checked each other’s numbers and drafted the text, tables and figures. I am responsible for the numbers and claims. The [paper source](paper/main.tex) has the limits of the data. The checks use separate implementations of the models on the same input data.

## Reproduce

Node.js 22 or later. The figures use saved results and a binned aggregate. No post data is needed.

```sh
npm ci --prefix figures
node figures/build.mjs
node figures/check.mjs
```

Open `docs/index.html`. The [response estimates](figures/fig2-values.csv) and [topic shares](figures/fig3-values.csv) include 95% intervals. For the main model, use a separate working copy: the analysis overwrites its saved outputs.

```sh
# Set this to the folder containing the replication file bench-own.jsonl.
export B2B_DATA_DIR=/path/to/replication
node analysis/rq2/scripts/01_main.mjs
node figures/aggregate.mjs --check
```

To try the same model on made-up data, start in a fresh copy without a replication file. The following commands fit the 32 traits without writing over the saved estimates. The replication script above checks the paper’s reference values and will stop on synthetic data.

```sh
unset B2B_DATA_DIR
node data/make-synthetic.mjs
node --input-type=module <<'JS'
import { loadBench, traits, fe, L1 } from './analysis/lib.mjs';
const fit = fe(loadBench(), traits({ time: true }), [['reactions', L1]]);
console.log(fit.N, 'posts,', fit.G, 'people,', fit.names.length, 'traits');
console.table(fit.res.reactions.coef);
JS
```

The six-year analysis needs a [second data source](data/README.md).

## Data

I co-founded Imagine AI, which helps B2B companies post on LinkedIn and runs the [public benchmark](https://benchmark.useimagine.ai) of public LinkedIn posts I use here. Some of the companies in it are customers, and some of their posts may have been drafted with our product.

I don’t redistribute post-level data. Researchers can email [sky@imagineai.me](mailto:sky@imagineai.me) for replication access. See the [schema](data/README.md) and [replication checks](analysis/checks/README.md).

## Citation

```bibtex
@article{yang2026linkedin,
  title = {What Kinds of LinkedIn Posts Get More Reactions? The Person, the Post and the Team at B2B Companies},
  author = {Yang, Sky},
  journal = {arXiv preprint arXiv:2612.30300},
  year = {2026}
}
```

## License

[MIT](LICENSE) for code. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for the paper.
