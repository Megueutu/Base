---
name: update-market-base
description: Refresh the Base job-market database end to end — plan a run from coverage gaps, call the write-market-data skill to research and store new observations, validate, rebuild data/latest/market.json, write the pt-BR analysis and commit to main. Use when asked to update, refresh or run the market base, or to add occupations, regions or sources to it.
---

# Update market base (orchestration)

You run one complete, auditable update of this repository. You plan, delegate,
check and publish; the data itself is gathered by the `write-market-data` skill.
Read `AGENTS.md` first: its rules on rigor, language and git are binding.

## Inputs

Optional arguments narrow the run, e.g. `focus=data-scientist,ml-engineer regions=br,remote-br-usd tables=salary`.
Without arguments, the run is driven by coverage gaps.

## Procedure

Copy this checklist into your task list and complete it in order.

1. **Preflight**
   - `git pull --ff-only` on `main`; the tree must be clean.
   - `npm run check` must pass before you start. If it fails, fix that first.
2. **Open the run**
   - `npm run run:new` prints the run id (`YYYY-MM-DD`, or `-2`, `-3` for extra runs that day).
   - `npm run fx` fetches PTAX rates up to today. Ingest refuses rates older than 10 days.
3. **Plan**
   - `npm run coverage` (or `-- --json`) lists missing, stale and single-source cells.
   - Pick at most **8 batches**. A batch is one occupation family × one market group
     (e.g. `software × br`, `data × remote`, `all × ai-exposure`). Order: user focus,
     then `missing`, then `stale`, then single-source cells; always keep Brazil and
     remote-from-Brazil ahead of other markets.
   - Write the plan into `runs/<run-id>/manifest.json` (`focus`, `batches` with
     `batch_id`, `occupations`, `regions`, `tables`), status `researching`.
4. **Gather data** — follow `.claude/skills/write-market-data/SKILL.md` with the run id
   and the batches. It returns after ingest succeeded.
5. **Check**
   - `npm run validate`. Errors: send the batch back through write-market-data's fix loop.
   - Every warning (drift > 50 %, uncatalogued domain) must be explained in the run report:
     a real market move, a method change, or a mistake corrected with new rows.
   - Spot-check 5 random new rows: open the `url`, find the number, compare with the row.
     Record the checked ids in the report.
6. **Build** — `npm run build` regenerates `data/latest/market.json`.
7. **Write the analysis** (pt-BR) — `content/analysis/<run-id>.md`, following
   [references/analysis-guide.md](references/analysis-guide.md). Only numbers
   present in `data/latest/market.json`; cite observation ids.
8. **Run report** — `runs/<run-id>/report.md` (English): batches done, rows added per
   table, sources used and newly catalogued, dead ends, warnings explained, spot-checks,
   gaps left for the next run. Set manifest status `done`.
9. **Commit and push to `main`** — separate commits, lowercase conventional messages, no AI trailers:
   - `chore(data): add raw evidence for run <run-id>` — `runs/<run-id>/`
   - `chore(data): add sources found in run <run-id>` — `data/reference/` (only if changed)
   - `feat(data): ingest run <run-id>` — `data/observations/`, `data/fx/`, `data/latest/`
   - `docs(analysis): write market analysis for run <run-id>` — `content/analysis/`
   - `npm run check` before the first commit; then `git push origin main`.

## Stop conditions

- Never commit with validation errors.
- If a batch produced no usable evidence, keep its dead ends in `raw/` and report it; do not pad.
- If a tool fails, fix the cause (and its test) instead of editing generated files by hand.

## Changing the scope

- New occupation: add a row to `data/reference/occupations.csv` (verify SOC, ISCO and CBO
  codes against the official lists; set `codes_verified=true` only when all filled codes were checked).
- New region: add a row to `regions.csv` with its currency and annualization rules.
- New source: add a row to `sources.csv` and to the right table in `docs/sources.md`.
- Commit catalog changes on their own: `feat(data): add <thing> to catalog`.
