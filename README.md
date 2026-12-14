# Base

A versioned, source-backed database of the job market for professionals hired
from Brazil: **salaries**, **vacancy counts**, **AI exposure** and **education**,
compared across Brazil (CLT and PJ), remote work for foreign companies, the
United States, Canada and Europe.

Every number links to the page or file it came from, with the date it was read
and a verbatim quote of the evidence. Nothing is overwritten: each update appends
a new run, so the market's history lives in the data and in git
([git scraping](https://simonwillison.net/2020/Oct/9/git-scraping/)).

The public site (Portuguese) will read `data/latest/market.json` and `content/analysis/`.

## Updating

In Claude Code, from this folder:

```
/update-market-base
/update-market-base focus=data-scientist,ml-engineer regions=br,remote-br-usd
```

The orchestration skill plans the run from coverage gaps, delegates research and
normalization to two agents through the `write-market-data` skill, validates,
rebuilds the latest view, writes the pt-BR analysis and commits to `main`.

```
update-market-base ─► write-market-data ─┬► market-researcher × N  (raw evidence, verbatim)
                                         └► market-normalizer      (strict staged records)
                   ◄─ npm run ingest ◄───┘   (derives, ids, validates, appends)
validate ► build ► analysis (pt-BR) ► commits on main
```

## Layout

| Path | Content |
|------|---------|
| [`data/datapackage.json`](data/datapackage.json) | [Frictionless](https://specs.frictionlessdata.io//tabular-data-package) schema of every table |
| [`data/reference/`](data/reference/) | Occupations (SOC / ISCO / CBO), regions, sources (tiered) |
| [`data/observations/`](data/observations/) | Append-only salaries, vacancies, AI exposure, education |
| [`data/fx/fx-rates.csv`](data/fx/fx-rates.csv) | Banco Central do Brasil PTAX rates |
| `data/latest/market.json` | Generated latest view |
| [`runs/`](runs/) | Raw evidence, staged records and report of each run |
| [`docs/`](docs/) | [Decisions](docs/decisions.md), [data model](docs/data-model.md), [source guide](docs/sources.md) |
| [`tools/`](tools/) | Zero-dependency Node.js scripts |

## Tools

Requires Node.js 22 or newer. No install step.

```powershell
npm run run:new          # create runs/<today>/
npm run fx               # fetch PTAX rates
npm run coverage         # missing / stale / single-source cells
npm run ingest -- <run>  # staged records -> observations (atomic)
npm run validate         # schema, keys, plausibility, drift
npm run build            # data/latest/market.json
npm run check            # validate + tests
```

## Rules

See [AGENTS.md](AGENTS.md). In short: no number without a link and a date,
primary sources first, values stored as published, all arithmetic done by tools,
append-only history.

## License

Code: [Unlicense](LICENSE). Third-party data keeps the license of its source,
listed in [`data/reference/sources.csv`](data/reference/sources.csv).
