// Staged records -> observation rows. See tools/ingest.js.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadPackage, OBSERVATION_TABLES } from './datapackage.js';
import { RUNS_DIR, RUN_ID_PATTERN, runDate } from './paths.js';
import { deriveSalary, normalizeExposure } from './normalize.js';
import { validateTable } from './table-schema.js';
import { checkRawRef } from './raw.js';

const COMPUTED = {
  common: ['observation_id', 'run_id', 'source_tier'],
  salaries: ['annual_gross_local', 'annual_gross_brl', 'annual_gross_usd', 'monthly_equiv_brl', 'fx_date'],
  'ai-exposure': ['normalized_value'],
};

const toCell = (v) => (v === null || v === undefined ? '' : typeof v === 'boolean' ? String(v) : String(v));
const contentKey = (row, header) => header.filter((h) => h !== 'observation_id').map((h) => row[h] ?? '').join('\u0000');

export function ingestRun(runId, { dryRun = false, pkg = loadPackage(), runsDir = RUNS_DIR } = {}) {
  if (!RUN_ID_PATTERN.test(runId)) throw new Error(`Invalid run id "${runId}"`);
  const dir = path.join(runsDir, runId);
  const stagedDir = path.join(dir, 'staged');
  const files = readdirSync(stagedDir).filter((f) => f.endsWith('.json')).sort();
  if (files.length === 0) throw new Error(`No staged files in runs/${runId}/staged/`);

  const sources = new Map(pkg.read('sources').map((s) => [s.source_id, s]));
  const regions = new Map(pkg.read('regions').map((r) => [r.region_id, r]));
  const fxRows = pkg.read('fx-rates');
  const cache = new Map();
  const lookup = (name) => {
    if (!cache.has(name)) cache.set(name, pkg.read(name));
    return cache.get(name);
  };

  const errors = [];
  const pending = new Map(Object.values(OBSERVATION_TABLES).map((t) => [t.resource, []]));
  let skipped = 0;

  for (const file of files) {
    const body = JSON.parse(readFileSync(path.join(stagedDir, file), 'utf8'));
    if (body.run_id !== runId) errors.push(`${file}: run_id "${body.run_id}" does not match "${runId}"`);
    (body.records ?? []).forEach((record, index) => {
      const where = `${file} record ${index + 1}`;
      const table = OBSERVATION_TABLES[record.kind];
      if (!table) return errors.push(`${where}: unknown kind "${record.kind}" (use ${Object.keys(OBSERVATION_TABLES).join(', ')})`);

      const header = pkg.fieldNames(table.resource);
      const computed = new Set([...COMPUTED.common, ...(COMPUTED[table.resource] ?? [])]);
      const allowed = new Set(header.filter((h) => !computed.has(h)));
      for (const key of Object.keys(record)) {
        if (key !== 'kind' && !allowed.has(key)) errors.push(`${where}: field "${key}" is not an input of ${table.resource}${computed.has(key) ? ' (it is computed by ingest)' : ''}`);
      }

      const refError = checkRawRef(record.raw_ref, runsDir);
      if (refError) errors.push(`${where}: ${refError}`);

      const source = sources.get(record.source_id);
      if (!source) return errors.push(`${where}: unknown source_id "${record.source_id}" (add it to data/reference/sources.csv first)`);

      const row = { ...record, run_id: runId, source_tier: source.tier };
      delete row.kind;
      try {
        if (table.resource === 'salaries') {
          const region = regions.get(record.region_id);
          if (!region) return errors.push(`${where}: unknown region_id "${record.region_id}"`);
          Object.assign(row, deriveSalary(record, region, fxRows, runDate(runId)));
        }
        if (table.resource === 'ai-exposure') row.normalized_value = normalizeExposure(record);
      } catch (error) {
        return errors.push(`${where}: ${error.message}`);
      }
      const cells = Object.fromEntries(header.map((h) => [h, toCell(row[h])]));
      pending.get(table.resource).push({ where, cells });
    });
  }

  const report = { run_id: runId, files, appended: {}, skipped_duplicates: 0 };
  const toAppend = new Map();

  for (const [resourceName, items] of pending) {
    if (items.length === 0) continue;
    const resource = pkg.resource(resourceName);
    const header = pkg.fieldNames(resourceName);
    const { prefix } = Object.values(OBSERVATION_TABLES).find((t) => t.resource === resourceName);
    const { header: fileHeader, rows: existing } = pkg.readRaw(resourceName);
    const seen = new Set(existing.map((r) => contentKey(r, header)));
    let seq = existing.filter((r) => r.run_id === runId).length;

    const fresh = [];
    for (const item of items) {
      const key = contentKey(item.cells, header);
      if (seen.has(key)) {
        skipped++;
        continue;
      }
      seen.add(key);
      seq++;
      item.cells.observation_id = `${prefix}-${runId}-${String(seq).padStart(4, '0')}`;
      fresh.push(item);
    }

    const problems = validateTable(resource, fileHeader, [...existing, ...fresh.map((i) => i.cells)], lookup);
    for (const p of problems) {
      const i = p.row - 2 - existing.length;
      const where = i >= 0 ? fresh[i].where : `${resource.path} row ${p.row}`;
      errors.push(`${where}: ${p.field} ${p.message}`);
    }
    toAppend.set(resourceName, fresh.map((i) => i.cells));
    report.appended[resourceName] = fresh.length;
  }
  report.skipped_duplicates = skipped;

  if (errors.length > 0) {
    const error = new Error(`ingest rejected (${errors.length} problems), nothing was written:\n- ${errors.join('\n- ')}`);
    error.problems = errors;
    throw error;
  }
  if (!dryRun) {
    for (const [name, rows] of toAppend) pkg.append(name, rows);
    writeFileSync(path.join(dir, 'ingest-report.json'), JSON.stringify(report, null, 2) + '\n');
  }
  return report;
}
