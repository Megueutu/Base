// Build the latest view consumed by the site: the newest observation of every series,
// plus small per occupation × region summaries. Output is deterministic for a given database.

import { loadPackage, OBSERVATION_TABLES } from './datapackage.js';
import { median } from './normalize.js';

const SERIES_KEYS = {
  salaries: ['occupation_id', 'region_id', 'seniority', 'contract_type', 'work_mode', 'segment', 'statistic', 'basis', 'source_id', 'url'],
  vacancies: ['occupation_id', 'region_id', 'work_mode', 'metric', 'window', 'query', 'source_id'],
  'ai-exposure': ['occupation_id', 'region_id', 'index_name', 'dimension', 'source_id'],
  education: ['occupation_id', 'region_id', 'metric', 'level', 'value_text', 'source_id'],
};

function latestPerSeries(rows, keyFields) {
  const latest = new Map();
  for (const row of rows) {
    const key = keyFields.map((f) => row[f]).join('|');
    const current = latest.get(key);
    if (!current || row.run_id > current.run_id || (row.run_id === current.run_id && row.observation_id > current.observation_id)) {
      latest.set(key, row);
    }
  }
  return [...latest.values()].sort((a, b) => a.observation_id.localeCompare(b.observation_id));
}

function group(rows, keyFn) {
  const map = new Map();
  for (const row of rows) {
    const key = keyFn(row);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  return map;
}

export function buildLatest({ pkg = loadPackage() } = {}) {
  const tables = {};
  const runs = new Set();
  for (const { resource } of Object.values(OBSERVATION_TABLES)) {
    const rows = pkg.read(resource);
    rows.forEach((r) => runs.add(r.run_id));
    tables[resource] = latestPerSeries(rows, SERIES_KEYS[resource]);
  }

  const salarySummary = [];
  for (const [key, rows] of group(tables.salaries, (r) => `${r.occupation_id}|${r.region_id}`)) {
    const [occupation_id, region_id] = key.split('|');
    const medians = rows.filter((r) => r.statistic === 'median' && r.basis === 'gross' && r.annual_gross_brl !== null);
    const values = medians.map((r) => r.annual_gross_brl);
    salarySummary.push({
      occupation_id,
      region_id,
      observations: rows.length,
      sources: [...new Set(rows.map((r) => r.source_id))].sort(),
      gross_median_observations: medians.length,
      median_of_gross_medians_annual_brl: median(values),
      lowest_gross_median_annual_brl: values.length ? Math.min(...values) : null,
      highest_gross_median_annual_brl: values.length ? Math.max(...values) : null,
      observation_ids: medians.map((r) => r.observation_id),
    });
  }

  const exposureSummary = [];
  for (const [occupation_id, rows] of group(tables['ai-exposure'], (r) => r.occupation_id)) {
    const byDimension = {};
    for (const [dimension, list] of group(rows, (r) => r.dimension)) {
      byDimension[dimension] = {
        indices: list.length,
        median_normalized_value: median(list.map((r) => r.normalized_value)),
        observation_ids: list.map((r) => r.observation_id),
      };
    }
    exposureSummary.push({ occupation_id, dimensions: byDimension });
  }

  const sortedRuns = [...runs].sort();
  const fx = latestPerSeries(pkg.read('fx-rates').map((r) => ({ ...r, run_id: r.date, observation_id: r.date })), ['currency'])
    .map(({ date, currency, brl_per_unit }) => ({ date, currency, brl_per_unit }));

  return {
    as_of: sortedRuns.at(-1) ?? null,
    runs: sortedRuns,
    notes: [
      'annual_gross_* columns are derived by tools/ingest.js; monthly_equiv_brl = annual_gross_brl / 12.',
      'Summaries only combine gross medians; they do not mix statistics, net pay or total compensation.',
      'AI exposure normalized_value: 0 = least exposed, 1 = most exposed on that index. Exposure is not a job-loss forecast.',
    ],
    reference: {
      occupations: pkg.read('occupations'),
      regions: pkg.read('regions'),
      sources: pkg.read('sources'),
    },
    fx,
    summary: {
      salaries: salarySummary.sort((a, b) => `${a.occupation_id}|${a.region_id}`.localeCompare(`${b.occupation_id}|${b.region_id}`)),
      ai_exposure: exposureSummary.sort((a, b) => a.occupation_id.localeCompare(b.occupation_id)),
    },
    latest: tables,
  };
}
