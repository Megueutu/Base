# AGENTS.md

Instructions for any coding agent working in this repository (Claude Code reads
them through `CLAUDE.md`). They are the owner's rules: follow them exactly.

## What this repository is

**Base** is a versioned, source-backed market database about jobs: salaries,
vacancy counts, AI exposure (substitution / augmentation) and education
requirements, compared across the markets where people in Brazil get hired —
Brazil itself, remote work for foreign companies, the United States, Canada and
Europe. A static site (pt-BR, built later) reads the generated data.

The database is refreshed by running the `/update-market-base` skill. Every run
appends new observations; nothing is overwritten, so the history of the market
stays in the data and in git.

## Repository map

| Path | Content |
|------|---------|
| `data/datapackage.json` | Frictionless descriptor: schema of every table. Single source of truth for validation. |
| `data/reference/` | Catalogs: `occupations.csv`, `regions.csv`, `sources.csv`. |
| `data/observations/` | Append-only facts: `salaries.csv`, `vacancies.csv`, `ai-exposure.csv`, `education.csv`. |
| `data/fx/fx-rates.csv` | BCB PTAX exchange rates (BRL per unit). |
| `data/latest/market.json` | Generated. Latest view for the site. Never edit by hand. |
| `runs/<run-id>/` | One folder per update: `raw/` evidence, `staged/` normalized records, `report.md`. |
| `content/analysis/` | pt-BR analysis written per run. |
| `docs/` | `decisions.md` (design record), `data-model.md`, `sources.md` (source guide). |
| `tools/` | Node.js scripts (fetch FX, ingest, validate, build, coverage). |
| `.claude/skills/` | `update-market-base` (orchestration), `write-market-data` (writing). |
| `.claude/agents/` | `market-researcher`, `market-normalizer`. |

## Language

- Everything is in **English**: code, comments, skills, agents, docs, file
  names, commit messages, CSV columns and enum values.
- The only exception is **site content**: the pt-BR analysis in
  `content/analysis/` and the future site, written in Brazilian Portuguese.
- Catalogs carry both `name_en` and `name_pt` so the site can show Portuguese labels.

## Git

- Conventional Commits, **lowercase, in English**: `feat: add coverage report`,
  `chore(data): ingest run 2026-12-14`.
- Split work into logical commits (for example raw evidence, observations,
  analysis); never one commit with everything.
- Commit and push **directly to `main`**. No feature branches, no pull requests.
- If a worktree is used, merge it into `main` and delete the worktree and its
  branch right after.
- Never add AI co-author or attribution trailers to commits.

## Naming conventions

- Files and folders: `kebab-case` (`fetch-fx.js`, `ai-exposure.csv`).
  Fixed-name files keep their convention (`AGENTS.md`, `README.md`, `SKILL.md`,
  `datapackage.json`).
- CSV columns and JSON keys: `snake_case`.
- Ids (`occupation_id`, `region_id`, `source_id`) and enum values: `kebab-case`
  lowercase ASCII; enum values that are single words stay plain (`median`, `clt`).
- Dates: ISO 8601 (`2026-12-14`). Periods: `2025`, `2025-06`, `2025-Q2`,
  `2025-01/2025-12`.
- Run ids: the run date, `YYYY-MM-DD`, with `-2`, `-3` for extra runs that day.

## Code

- JavaScript, ES modules, Node.js ≥ 22. No runtime dependencies unless there is
  no reasonable built-in alternative; justify any dependency in the commit body.
- Tests with `node:test` in `test/`. Run `npm run check` (validate + tests)
  before every commit.
- Tools are deterministic and do all arithmetic. Agents never compute
  conversions, annualizations or aggregates in their heads.

## Data rigor (non-negotiable)

1. **No number without a source.** Every observation has `source_id`, a direct
   `url` to the page or file holding the number, `accessed_at`, and a `raw_ref`
   pointing to the verbatim evidence in `runs/<run-id>/raw/`.
2. **Never invent, interpolate or "estimate" a value.** If a source does not
   publish it, it is missing. Values a source itself labels as estimates get
   `is_estimate=true`.
3. **Keep the value as published** (amount, currency, period, gross/net,
   statistic). Derived columns are filled by `tools/ingest.js` only.
4. **Prefer primary sources.** Tier A (official statistics) > B (large surveys,
   research datasets, recruiter reports) > C (job boards, aggregators).
   Tier D (news, blogs) is only a pointer to a primary source and is never stored.
   See `docs/sources.md`.
5. **Conflicts stay visible.** When sources disagree, store both rows; never
   average them in the tables. The analysis explains the disagreement.
6. **Dates are mandatory.** `accessed_at` always; `published_at` and
   `reference_period` whenever the source states them.
7. **Exposure is not replacement.** Keep the index's own meaning in `dimension`
   and `notes`; the analysis must not present exposure scores as job-loss forecasts.
8. **Append-only.** Never edit or delete existing observation rows. Fix mistakes
   by adding corrected rows and explaining it in the run report.
9. Validation must pass (`npm run validate`) before data is committed.
   Warnings (drift) must be explained in the run report.

## Commands

```powershell
npm run run:new          # create runs/<today>/
npm run fx               # fetch BCB PTAX rates for today
npm run coverage         # gaps by occupation × region × table
npm run ingest -- <run>  # staged records -> observations
npm run validate         # schema, keys, plausibility, drift
npm run build            # data/latest/market.json
npm run check            # validate + tests
```
