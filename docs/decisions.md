# Design decisions

Record of the design interview ("grilling") that shaped this repository. Each
question was asked with a recommended answer; every recommendation was accepted.
Change a decision by editing it here first, then the code and skills.

Date: 2026-12-14.

## Round 1 — scope and foundations

| # | Question | Decision |
|---|----------|----------|
| 1 | Which occupations? | A catalog in `data/reference/occupations.csv`, seeded with tech roles plus a few knowledge-work roles that are highly exposed to AI (accountant, translator, customer support, lawyer, graphic designer, marketing, financial analyst) as a contrast group. Adding an occupation is one CSV row. |
| 2 | Which hiring markets? | Brazil (national and São Paulo), remote-from-Brazil paid in USD or EUR, United States, Canada, United Kingdom, Germany, Netherlands, Ireland, Portugal, Spain, France, EU aggregate and a global bucket for indices that are not country specific. Catalog in `data/reference/regions.csv`. |
| 3 | How is data stored? | Three layers: `runs/<run-id>/raw/` (what the researcher found, verbatim, with links), `runs/<run-id>/staged/` (normalized records awaiting ingest), and append-only CSV tables in `data/observations/`. CSV for tables (diff friendly in git), JSON for metadata. |
| 4 | Which runtime? | Node.js ≥ 22, ES modules, zero runtime dependencies, tests with `node:test`. |
| 5 | Repository name? | Renamed `Guia` → `Base`. |

## Round 2 — data model and rigor

| # | Question | Decision |
|---|----------|----------|
| 6 | Canonical salary unit? | Keep the value exactly as published (`amount`, `currency`, `period`, `basis`) and let a tool derive `annual_gross_local`, `annual_gross_brl`, `annual_gross_usd` and `monthly_equiv_brl` (annual ÷ 12). The LLM never does conversion math. |
| 7 | Brazilian CLT annualization? | Monthly CLT × 13.33 (12 salaries + 13th + ⅓ vacation bonus). Other contracts use the region's `salary_payments_per_year` (Portugal 14, others 12). Hourly × `annual_work_hours`. |
| 8 | Exchange rates? | Banco Central do Brasil PTAX (closing bulletin), fetched by `tools/fetch-fx.js` into `data/fx/fx-rates.csv`. Conversions use the rate on or before the run date, so all numbers in one run share one FX snapshot. |
| 9 | Statistics? | One row per statistic (`median`, `mean`, `p10`–`p90`, `min`, `max`) with `sample_size` when known. Ranges become two rows (`min`, `max`). Values are never averaged across sources inside the tables. |
| 10 | Vacancy counts? | `metric` distinguishes `open-postings` (job boards), `new-hires` (CAGED admissions), `separations` and `net-hires`. Counts from different sources are never summed: each row keeps its `query` and `window`. |
| 11 | AI substitution? | Store published indices (Eloundou et al., ILO, Felten AIOE, Anthropic Economic Index, Microsoft applicability, …) with their raw scale, and derive `normalized_value` in 0–1 where 1 = most exposed. `dimension` separates exposure, automation, augmentation, usage share and applicability: exposure is not replacement. |
| 12 | Education ("formação")? | `education.csv` with metrics such as share by education level, typical entry level, wage premium, common degree field, common certification and graduates per year. |
| 13 | Which dates? | `accessed_at` (when we read it), `published_at` (when the source published it) and `reference_period` (period the number describes). All ISO 8601. |
| 14 | Source priority? | Tiers A (official statistics) > B (large surveys, research datasets, recruiter reports) > C (job boards, aggregators) > D (news, blogs: only as pointers to a primary source, never stored). Catalog in `data/reference/sources.csv`, guide in `docs/sources.md`. |

## Round 3 — workflow, agents and tooling

| # | Question | Decision |
|---|----------|----------|
| 15 | Table layout? | Long ("tidy") tables, one per domain: `salaries`, `vacancies`, `ai-exposure`, `education`. Described by a Frictionless `data/datapackage.json`, which is also the validator's schema: one source of truth. |
| 16 | Versioning? | Append-only. A run id is the run date (`YYYY-MM-DD`, suffix `-2` for a second run that day). Rows are never edited; a newer run adds new rows and history stays queryable. Corrections are new rows plus a note in the run report. |
| 17 | Skills and agents? | `update-market-base` (orchestration: plans the run from coverage gaps, calls the writing skill, validates, builds, writes the pt-BR analysis, commits). `write-market-data` (writing: updates the map only, by dispatching `market-researcher` agents in parallel and then the `market-normalizer` agent, then ingesting). |
| 18 | Why split search and insert? | Sources disagree in shape (percent vs absolute, monthly vs annual, ranges vs medians, net vs gross). The researcher captures verbatim evidence; the normalizer maps it into strict records; tools do the math. Each step is auditable through `raw_ref`. |
| 19 | Validation? | `npm run validate`: schema types, enums, patterns, primary and foreign keys, URL format, date order, salary plausibility bounds, and drift warnings (> 50 % change against the previous run for the same key). |
| 20 | Commits? | Conventional commits, lowercase English, split by layer (raw evidence, observations, analysis), pushed straight to `main`. |
| 21 | Analysis text? | Written in pt-BR by the orchestrator into `content/analysis/<run-id>.md`, quoting only numbers present in `data/latest/market.json` and citing observation ids. |
| 22 | Site? | Deferred. It will read `data/latest/market.json` and `content/analysis/`. |

## External references

Prior art reused instead of reinventing:

- [Git scraping](https://simonwillison.net/2020/Oct/9/git-scraping/) (Simon Willison) — commit snapshots of external data so git history becomes the change log.
- [Frictionless Tabular Data Package](https://specs.frictionlessdata.io//tabular-data-package) — `datapackage.json` + Table Schema describing CSV resources.
- [Our World in Data ETL](https://github.com/owid/etl) — snapshot step records the origin of every upstream file; derived indicators carry their origins.
- [Anthropic Economic Index](https://huggingface.co/datasets/Anthropic/EconomicIndex) — dated releases, each with its own documentation, mapped to O*NET tasks.
- [Indeed Hiring Lab job postings tracker](https://github.com/hiring-lab/job_postings_tracker) — public time series of postings, a model for vacancy data.
- [GPTs are GPTs](https://arxiv.org/abs/2303.10130) (Eloundou et al.) — occupation-level LLM exposure built on O*NET.
- [ai-jobs-net-salaries](https://github.com/foorilla/ai-jobs-net-salaries) and [open-jobs-data](https://github.com/ConorsCode/open-jobs-data) — open salary and postings datasets with similar goals.
