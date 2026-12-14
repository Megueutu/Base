# Data model

The schema of every table lives in [`data/datapackage.json`](../data/datapackage.json)
(Frictionless Table Schema). This page explains the meaning and the flow.

## Flow of one run

```
research (market-researcher agents)     normalize (market-normalizer agent)     tools
runs/<run>/raw/<batch>.json      ──►    runs/<run>/staged/<batch>.json    ──►   npm run ingest -- <run>
verbatim evidence + links               strict records, one per number          derive, id, validate, append
                                                                                 ▼
                                                                  data/observations/*.csv (append-only)
                                                                                 ▼
                                                                  npm run build → data/latest/market.json
```

## Raw file — `runs/<run-id>/raw/<batch-id>.json`

Written by `market-researcher`. One file per batch, file name in kebab-case
(`software-br.json`, `ai-exposure-indices.json`).

```json
{
  "run_id": "2026-12-14",
  "batch_id": "software-br",
  "agent": "market-researcher",
  "scope": { "occupations": ["software-engineer"], "regions": ["br"], "tables": ["salary", "vacancies"] },
  "findings": [
    {
      "finding_id": "f001",
      "table": "salary",
      "occupation_hint": "Analista de desenvolvimento de sistemas (CBO 2124-05)",
      "region_hint": "Brasil",
      "source_id": "mte-novo-caged",
      "source_name": "Novo CAGED",
      "url": "https://… (the exact page or file holding the number)",
      "accessed_at": "2026-12-14",
      "published_at": "2026-11-28",
      "reference_period": "2025-10/2026-09",
      "quote": "verbatim excerpt (≤ 300 characters) that contains the number",
      "as_found": "R$ 7.412,00 salário médio de admissão, CLT, 12 meses",
      "context": "filters used, table name, page section, sample size, caveats",
      "suggested_source": null
    }
  ],
  "dead_ends": [
    { "source_id": "glassdoor", "url": "https://…", "reason": "paywall" }
  ]
}
```

- `finding_id` is unique inside the file (`f001`, `f002`, …).
- `source_id` must exist in `data/reference/sources.csv`. For a source that is not
  catalogued yet, leave `source_id` null and fill `suggested_source` with
  `{ name, publisher, url, tier, kind, domains, regions, access, update_cadence }`;
  the normalizer adds the row to `sources.csv` before staging.
- `dead_ends` records what was tried and failed, so the next run does not repeat it.

## Staged file — `runs/<run-id>/staged/<batch-id>.json`

Written by `market-normalizer`. One record per number, already mapped to the
table's enums. Only **input** fields are allowed; computed fields are rejected.

```json
{
  "run_id": "2026-12-14",
  "records": [
    {
      "kind": "salary",
      "occupation_id": "software-engineer",
      "region_id": "br",
      "seniority": "any",
      "contract_type": "clt",
      "work_mode": "any",
      "statistic": "mean",
      "amount": 7412,
      "currency": "BRL",
      "period": "month",
      "basis": "gross",
      "sample_size": null,
      "source_id": "mte-novo-caged",
      "url": "https://…",
      "published_at": "2026-11-28",
      "reference_period": "2025-10/2026-09",
      "accessed_at": "2026-12-14",
      "confidence": "high",
      "is_estimate": false,
      "raw_ref": "runs/2026-12-14/raw/software-br.json#f001",
      "notes": "Average salary at hiring (admissions), not of the whole workforce."
    }
  ]
}
```

`kind` is one of `salary`, `vacancies`, `ai-exposure`, `education`.

## Computed by `tools/ingest.js`

| Column | Rule |
|--------|------|
| `observation_id` | `<prefix>-<run-id>-<seq>`; prefixes `sal`, `vac`, `aie`, `edu`. |
| `run_id` | The run being ingested. |
| `source_tier` | Copied from `sources.csv`. |
| `annual_gross_local` | `year` → amount; `month` → amount × 13.33 for CLT in BRL, else × region `salary_payments_per_year`; `hour` → amount × region `annual_work_hours`. Empty when `basis` is `net`. |
| `annual_gross_brl` | `annual_gross_local` × PTAX (BRL per unit) on or before the run date. |
| `annual_gross_usd` | `annual_gross_brl` ÷ PTAX USD. |
| `monthly_equiv_brl` | `annual_gross_brl` ÷ 12 — a comparison figure, **not** a CLT monthly salary. |
| `fx_date` | Oldest PTAX date used in the conversion. |
| `normalized_value` | `(raw − min) ÷ (max − min)`, inverted when `higher_means = less-exposed`. 0 = least, 1 = most exposed. |

`basis = total-compensation` (salary + bonus + equity, e.g. Levels.fyi) is
annualized like gross pay but never mixed with gross pay in summaries.

## Field guide

| Field | Meaning |
|-------|---------|
| `seniority` | As the source labels it; `any` when the source does not split by level. |
| `contract_type` | `clt`, `pj` (Brazil); `employee`, `contractor`, `freelance` (elsewhere); `any`. |
| `segment` (salaries) | Optional kebab-case cut the source applies that no other column captures, e.g. `company-size-large`, `company-size-small-medium`, `big-tech`. Part of the series key, so rows that differ only by segment never replace each other. |
| `statistic` | One row per statistic. A published range becomes a `min` row and a `max` row. |
| `metric` (vacancies) | `open-postings` (job board count), `new-hires` (CAGED admissions), `separations`, `net-hires`. |
| `window` (vacancies) | Period the count covers; `snapshot` for a live job-board count. |
| `query` (vacancies) | The exact search string and filters; counts with different queries are not comparable. |
| `dimension` (ai-exposure) | `exposure` (tasks an AI could affect), `automation`, `augmentation`, `usage-share` (observed usage), `applicability`. |
| `confidence` | `high`: primary source, number read directly. `medium`: secondary source or mapped occupation. `low`: weak mapping, small sample or indirect reading. |
| `is_estimate` | `true` only when the source itself calls the value an estimate or model output. |

## Series and the latest view

A **series** is the same measurement repeated across runs (for salaries:
occupation, region, seniority, contract, work mode, statistic, basis, source and
URL). `data/latest/market.json` keeps the newest observation of each series and
summarizes gross medians per occupation × region, listing the observation ids
used, so every figure on the site can be traced back to its row and its raw evidence.
