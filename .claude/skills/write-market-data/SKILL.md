---
name: write-market-data
description: Update the Base data map for one run — dispatch market-researcher agents in parallel to collect verbatim, linked evidence per batch, then the market-normalizer agent to turn it into strict staged records, then ingest them into the append-only observation tables. Use when the update-market-base skill delegates a run, or when asked to add specific salary, vacancy, AI-exposure or education data.
---

# Write market data

This skill only updates the data map (`runs/<run-id>/` and `data/`). It does not
write analysis, build the site view or commit: the orchestrator does that.

Inputs: a run id that exists under `runs/`, and a list of batches
(`batch_id`, `occupations`, `regions`, `tables`). If called directly without them,
create the run with `npm run run:new`, fetch rates with `npm run fx`, and derive
batches from `npm run coverage`.

## Why two agents

Sources disagree in shape: percentages vs absolute values, monthly vs annual,
ranges vs medians, net vs gross, CBO vs SOC vs ISCO. Searching and normalizing
at the same time produces silent guesses. So:

- `market-researcher` finds and **captures** evidence verbatim with links, no conversion.
- `market-normalizer` **maps** evidence to the schema enums, one record per number.
- `tools/ingest.js` **computes** every derived value and validates everything.

## Procedure

1. **Research (parallel).** For each batch, launch one `market-researcher` agent
   (Agent tool, `subagent_type: market-researcher`), all batches in the same message.
   Each prompt contains: run id, batch id, occupations (ids + names + codes from
   `data/reference/occupations.csv`), regions, tables, the output path
   `runs/<run-id>/raw/<batch-id>.json`, and the pointer to `docs/sources.md`.
   Wait for all of them.
2. **Check raw files.** Each file parses as JSON, has `findings` with unique
   `finding_id`s, and every finding has `url`, `accessed_at`, `quote` and `as_found`.
   Re-dispatch a researcher for a batch whose file is missing or malformed (once).
3. **Normalize.** Launch one `market-normalizer` agent with the run id and the list of
   raw files. It adds any new sources to `data/reference/sources.csv`, writes
   `runs/<run-id>/staged/<batch-id>.json`, and runs `npm run ingest -- <run-id> --dry-run`
   until it passes.
4. **Ingest.** `npm run ingest -- <run-id>`. It is atomic: either every record is
   appended or nothing is.
5. **Fix loop (max 2 rounds).** If ingest or `npm run validate` reports problems,
   send the exact messages back to the normalizer (mapping errors) or to a researcher
   (missing or wrong evidence). Records that still fail are removed from staged and
   listed as dropped, with the reason, in `runs/<run-id>/ingest-notes.md`.
6. **Return** to the caller: rows appended per table, new sources, dropped records,
   dead ends, and anything suspicious you noticed.

## Guardrails

- Never write to `data/observations/*.csv` directly; only `npm run ingest` does.
- Never edit raw files after the researcher wrote them, except to fix JSON syntax.
- A number that appears only in a tier D source (news, blog) is not data.
- Do not duplicate work: before dispatching, check `dead_ends` in earlier runs'
  raw files for the same batch and pass them to the researcher.
