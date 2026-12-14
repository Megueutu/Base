# Run 2026-12-14 — report

First run: broad baseline, Brazil and remote-from-Brazil first.

## Batches

| Batch | Raw findings | Notes |
|-------|--------------|-------|
| `software-br` | 46 | No direct tier A access; CAGED figures via Salário.com.br. |
| `tech-other-br` | 48 | CAGED via Numerando; LinkedIn counts rounded; State of Data shares dropped. |
| `tech-remote` | 49 | Revelo is the main source; no EUR-paid source found; LATAM-wide figures dropped. |
| `tech-north-america` | 47 | BLS API hit its daily limit (no key); OOH pages used for the rest. |
| `tech-europe` | 42 | ONS ASHE and Entgeltatlas unreachable (ZIP download / API key); broad-group proxies dropped. |
| `ai-exposure-indices` | 78 | Six indices; ILO read from the author's GitHub file (ilo.org returns 403). |
| `contrast-br-us` | 34 | Brazil: Robert Half only; no data for customer support, graphic designer, translator. |

## Rows appended

| Table | Rows | Sources (tier) |
|-------|------|----------------|
| salaries | 337 | robert-half-guia-salarial (B) 135, revelo-salaries (B) 72, bls-oews (A) 25, salario-com-br (C) 21, stackoverflow-survey (B) 20, bls-ooh (A) 14, canada-job-bank (A) 11, numerando (C) 9, levels-fyi (B) 8, michael-page-guia-salarial (B) 8, cbs-statline (A) 6, lemon-io-rates (B) 6, insee (A) 1, howdy-latam-salaries (C) 1 |
| vacancies | 52 | himalayas-jobs 17, linkedin-jobs 14, gupy 12, salario-com-br 9 (all C) |
| ai-exposure | 78 | eloundou 18, bls-ep (A) 18, ilo 16, felten-aioe 14, microsoft 8, anthropic 4 |
| education | 24 | bls-ep (A) 18, planalto-legislation (A) 2, brasscom (B) 2, state-of-data-brazil (B) 2 |

Salary confidence: high 35, medium 276, low 26.

## Catalog changes

- New region `br-sp-city` (São Paulo city): Robert Half and LinkedIn publish city figures.
- New optional salary column `segment` (company size, sub-role, experience band), part of the
  series key so rows differing only by segment do not replace each other in the latest view.
- New sources: bls-ooh, planalto-legislation, brasscom-talent-report, cbs-statline, ine-eaes,
  insee, numerando, revelo-salaries, lemon-io-rates, howdy-latam-salaries, himalayas-jobs.
  `levels-fyi` regions extended (pt, es, fr); `bls-ep` domains extended to ai-exposure.

## Orchestrator decisions

- Dropped 35 findings: Working Nomads / Remote OK (Latin America-wide); Eurostat SES ISCO
  OC2 × NACE J, INE group C and sector J, CSO all professionals, CBS 0813 (broad groups);
  State of Data "share earning above R$ X" (no matching statistic).
- Removed 35 staged duplicates where one number shared by a code (SOC 15-1252, ISCO 2512,
  NOC 21232) had been copied to backend, full-stack and mobile developer; kept under
  `software-engineer`, as `occupations.csv` prescribes.
- Robert Half 2027 guide: read as monthly BRL (period and currency not stated; amounts are
  monthly-range), `is_estimate=true` everywhere (the guide calls them projections). The page's
  embedded `salaryLow/Midpoint/High` match the visible 25th/50th/75th percentile columns
  (checked on the CFO row).
- Financial analyst (Brazil): treasury and planning/controlling rows split by `segment`.

## Tool fix found during the run

`tools/lib/ingest.js` validated new rows against the schema's field list instead of the
CSV file's real header, so it would append to a file with a stale header. Fixed to use the
file header; regression test added.

## Validation

`npm run validate`: 0 errors, 0 warnings (after adding `ai-exposure` to `bls-ep` domains).
No drift warnings possible on a first run.

## Spot-checks (6, all confirmed at source on 2026-12-14)

| Observation | Value | Result |
|-------------|-------|--------|
| aie-2026-12-14-0014 | Eloundou β 13-2051 = 0.4615 | `dv_rating_beta` column of `occ_level.csv` matches. |
| sal-2026-12-14-0170 | Data scientists US median $120,230 | OOH page text matches. |
| sal-2026-12-14-0259 | Revelo junior $52,000 | Table row matches. |
| sal-2026-12-14-0129 | CBS 0814 p25 €26.9/h (2025) | OData TypedDataSet record matches. |
| sal-2026-12-14-0015 | Robert Half Analista Contábil/Fiscal Pleno (P/M) p25 5750 | Embedded page data matches. |
| vac-2026-12-14-0036 | Himalayas software engineer Brazil 1,423 | Page header text matches. |

## Gaps for the next run

1. Tier A Brazil: Novo CAGED and RAIS microdata by CBO (needs file downloads, which this run
   did not do without the owner's approval). Would replace the Salário.com.br / Numerando figures.
2. UK ONS ASHE Table 14 (ZIP) and German Entgeltatlas (API key header).
3. BLS OEWS medians/means for the codes the API limit blocked (register a free API key).
4. Remote paid in EUR; remote pay for data scientist, security analyst, product manager.
5. CLT vs PJ split (recruiter guides with PJ columns, job posts with PJ ranges).
6. Brazil salaries for customer support, graphic designer, translator.
7. SOC/ISCO/CBO codes in `occupations.csv` still `codes_verified=false`; data-analyst,
   ml-engineer and product-manager have no codes, so they get no exposure index.
8. Anthropic `job_exposure.csv` (observed exposure, all codes), remaining Microsoft rows,
   AIOE language-modeling variant.
9. LinkedIn São Paulo counts (rate-limited, 429).
