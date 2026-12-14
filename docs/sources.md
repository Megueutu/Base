# Source guide

Where to look first, by question and market. The catalog with ids is
[`data/reference/sources.csv`](../data/reference/sources.csv); a source must be
there before any observation can cite it.

## Tiers

| Tier | What | Use |
|------|------|-----|
| **A** | Official statistics and official taxonomies (IBGE, MTE, BLS, Eurostat, ONS, BA, StatCan, BCB) | Always the first choice. Large samples, documented methods. Usually lagged. |
| **B** | Large surveys, peer-reviewed or institutional research, recruiter salary guides | Fills what A does not split (seniority, remote, stack). State the sample. |
| **C** | Job boards and aggregators | Live posting counts and posted ranges. Record the exact query. Never the only source for a conclusion. |
| D | News, blogs, social media | Not stored. Follow them to the primary source and cite that. |

## Where to look first

### Salaries

| Market | First choice (A) | Then (B) | Then (C) |
|--------|------------------|----------|----------|
| Brazil — CLT | Novo CAGED (salary at hiring by CBO), RAIS (stock, annual), PNAD Contínua | Robert Half, Michael Page, Hays guides; State of Data Brazil (data roles) | ProgramaThor posted ranges; Glassdoor; Salário.com.br (only to locate CAGED figures) |
| Brazil — PJ | — (official data covers CLT) | Recruiter guides that split PJ; State of Data Brazil | Job posts with PJ ranges |
| Remote from Brazil | — | Stack Overflow survey (country = Brazil, remote); Deel reports | Posts on remote boards with explicit USD/EUR pay for LATAM/Brazil |
| United States | BLS OEWS (by SOC) | Stack Overflow survey; Levels.fyi (total compensation) | Glassdoor |
| Canada | Job Bank wages (by NOC) | Stack Overflow survey; Levels.fyi | Glassdoor |
| United Kingdom | ONS ASHE (by SOC 2020) | Stack Overflow survey; Levels.fyi | Glassdoor |
| Germany | BA Entgeltatlas (by KldB) | Stack Overflow survey; Levels.fyi | Glassdoor |
| EU, NL, IE, PT, ES, FR | Eurostat SES (by ISCO, every 4 years); national statistics offices | Stack Overflow survey; Levels.fyi | Glassdoor |

### Vacancies

| Market | First choice | Notes |
|--------|--------------|-------|
| Brazil | Novo CAGED admissions/separations by CBO (`new-hires`, `separations`) | Hires are not openings; say so. |
| Brazil — live | Gupy, LinkedIn, ProgramaThor counts (`open-postings`, `snapshot`) | Same query every run; store the query string. |
| US, CA, UK, DE, NL, IE, FR, ES | Indeed Hiring Lab tracker (index, not counts); BLS Employment Projections (projected openings) | Index values go in `notes`, not in `count`. |
| EU | Cedefop Skills OVATE (online ads by ISCO) | |

### AI exposure / substitution

| Index | Unit | Notes |
|-------|------|-------|
| Eloundou et al., *GPTs are GPTs* | Share of tasks exposed (0–1) by O*NET occupation | Has α, β, ζ variants; record which in `index_name` (`eloundou-beta`). |
| ILO generative AI exposure index | Exposure score and gradients by ISCO-08 | Separates automation from augmentation potential; has Brazil-relevant breakdowns. |
| Felten, Raj & Seamans AIOE | Standardized score by SOC (can be negative) | Use the published min/max as the scale. |
| Anthropic Economic Index | Share of observed usage by O*NET task/occupation; automation vs augmentation | `dimension = usage-share`; usage ≠ exposure. Dated releases: cite the release folder. |
| Microsoft *Working with AI* | AI applicability score by occupation | `dimension = applicability`. |
| WEF Future of Jobs | Employer expectations of growth/decline | Survey of expectations; store as notes-heavy `exposure` only when a number per occupation exists. |

Occupation mapping: indices use SOC/O*NET or ISCO codes. Map through the codes in
`occupations.csv`; when the mapping is approximate, set `confidence = medium` and
say which code was used in `source_code` and `notes`.

### Education

| Question | Source |
|----------|--------|
| Typical entry education (US) | BLS Employment Projections; O*NET |
| Education level of workers (Brazil) | RAIS (escolaridade by CBO); PNAD Contínua |
| Education of developers (any market) | Stack Overflow survey (`EdLevel`, learning paths) |
| Data professionals in Brazil | State of Data Brazil |
| Graduates per year (Brazil) | INEP Censo da Educação Superior |
| Common certifications | Job-post analysis with the exact query; recruiter guides |

## Rules of thumb

- Read the methodology page once per source and put the caveats in `notes`.
- Prefer files (CSV/XLSX/API) over web pages; link the file itself.
- When a page shows a number computed from another source (aggregators), find
  and cite the original.
- Record the access date of every number, even for sources that change yearly.
- Update `last_verified` in `sources.csv` when a run confirms a source's URL and method.
