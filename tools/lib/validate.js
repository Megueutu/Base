// Whole-database validation: schema + keys for every resource, then rigor rules
// that the Table Schema cannot express.

import { loadPackage, OBSERVATION_TABLES } from './datapackage.js';
import { validateTable } from './table-schema.js';
import { checkRawRef } from './raw.js';
import { RUNS_DIR, today } from './paths.js';

const SALARY_USD_BOUNDS = [1_000, 3_000_000];
const SALARY_DRIFT = 0.5;
const EXPOSURE_DRIFT = 0.25;

const DOMAIN_OF = { salaries: 'salary', vacancies: 'vacancies', 'ai-exposure': 'ai-exposure', education: 'education' };

function driftWarnings(rows, keyFields, valueField, isDrift, describe) {
  const series = new Map();
  for (const row of rows) {
    if (row[valueField] === null) continue;
    const key = keyFields.map((f) => row[f]).join('|');
    if (!series.has(key)) series.set(key, []);
    series.get(key).push(row);
  }
  const warnings = [];
  for (const [key, list] of series) {
    const runs = [...new Set(list.map((r) => r.run_id))].sort();
    if (runs.length < 2) continue;
    const [prevRun, lastRun] = runs.slice(-2);
    const prev = list.filter((r) => r.run_id === prevRun);
    const last = list.filter((r) => r.run_id === lastRun);
    for (const a of last) {
      const b = prev.at(-1);
      if (isDrift(b[valueField], a[valueField])) warnings.push(`${a.observation_id}: ${describe(b, a)} (series ${key})`);
    }
  }
  return warnings;
}

export function validateDatabase({ pkg = loadPackage(), runsDir = RUNS_DIR, now = today() } = {}) {
  const errors = [];
  const warnings = [];
  const cache = new Map();
  const lookup = (name) => {
    if (!cache.has(name)) cache.set(name, pkg.read(name));
    return cache.get(name);
  };

  for (const resource of pkg.descriptor.resources) {
    let raw;
    try {
      raw = pkg.readRaw(resource.name);
    } catch (error) {
      errors.push(`${resource.path}: ${error.message}`);
      continue;
    }
    for (const p of validateTable(resource, raw.header, raw.rows, lookup)) {
      errors.push(`${resource.path} row ${p.row}: ${p.field} ${p.message}`);
    }
  }
  if (errors.length > 0) return { errors, warnings };

  const sources = new Map(lookup('sources').map((s) => [s.source_id, s]));

  for (const { resource: name } of Object.values(OBSERVATION_TABLES)) {
    const path = pkg.resource(name).path;
    for (const row of lookup(name)) {
      const at = `${path} ${row.observation_id}`;
      if (row.accessed_at > now) errors.push(`${at}: accessed_at ${row.accessed_at} is in the future`);
      if (row.published_at && row.published_at > row.accessed_at) errors.push(`${at}: published_at is after accessed_at`);
      const refError = checkRawRef(row.raw_ref, runsDir);
      if (refError) errors.push(`${at}: ${refError}`);
      const source = sources.get(row.source_id);
      if (source.tier !== row.source_tier) errors.push(`${at}: source_tier ${row.source_tier} differs from sources.csv (${source.tier})`);
      if (!source.domains.split(';').includes(DOMAIN_OF[name])) warnings.push(`${at}: source ${row.source_id} is not catalogued for ${DOMAIN_OF[name]}`);
    }
  }

  const salaries = lookup('salaries');
  for (const row of salaries) {
    const usd = row.annual_gross_usd;
    if (usd !== null && (usd < SALARY_USD_BOUNDS[0] || usd > SALARY_USD_BOUNDS[1])) {
      errors.push(`salaries ${row.observation_id}: annual_gross_usd ${usd} outside plausible bounds ${SALARY_USD_BOUNDS.join('–')}; check period and currency`);
    }
    if (row.basis !== 'net' && row.annual_gross_local === null) errors.push(`salaries ${row.observation_id}: derived columns missing`);
  }

  warnings.push(
    ...driftWarnings(
      salaries,
      ['occupation_id', 'region_id', 'seniority', 'contract_type', 'work_mode', 'segment', 'statistic', 'basis', 'source_id'],
      'annual_gross_usd',
      (a, b) => Math.abs(b - a) / a > SALARY_DRIFT,
      (a, b) => `annual_gross_usd moved ${a.annual_gross_usd} → ${b.annual_gross_usd} since run ${a.run_id}`,
    ),
    ...driftWarnings(
      lookup('ai-exposure'),
      ['occupation_id', 'region_id', 'index_name', 'dimension', 'source_id'],
      'normalized_value',
      (a, b) => Math.abs(b - a) > EXPOSURE_DRIFT,
      (a, b) => `normalized_value moved ${a.normalized_value} → ${b.normalized_value} since run ${a.run_id}`,
    ),
  );

  return { errors, warnings };
}
