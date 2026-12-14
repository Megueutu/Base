// Coverage of the database: which occupation × region × table cells are missing or stale.
// The orchestrator uses this to plan each run.

import { loadPackage, OBSERVATION_TABLES } from './datapackage.js';

const DAY = 24 * 60 * 60 * 1000;

/** Regions where each table is expected to have data. AI exposure is mostly published globally or for the US. */
function targetRegions(table, regions) {
  if (table === 'ai-exposure') return ['any'];
  return regions.filter((r) => r.kind !== 'aggregate').map((r) => r.region_id);
}

export function computeCoverage({ pkg = loadPackage(), now, staleDays = 180 } = {}) {
  const occupations = pkg.read('occupations');
  const regions = pkg.read('regions');
  const cells = [];

  for (const { resource } of Object.values(OBSERVATION_TABLES)) {
    const rows = pkg.read(resource);
    const newest = new Map();
    const sources = new Map();
    for (const row of rows) {
      for (const region of [row.region_id, 'any']) {
        const key = `${row.occupation_id}|${region}`;
        if (!newest.has(key) || row.accessed_at > newest.get(key)) newest.set(key, row.accessed_at);
        if (!sources.has(key)) sources.set(key, new Set());
        sources.get(key).add(row.source_id);
      }
    }
    for (const occupation of occupations) {
      for (const region of targetRegions(resource, regions)) {
        const key = `${occupation.occupation_id}|${region}`;
        const last = newest.get(key) ?? null;
        const ageDays = last ? Math.floor((new Date(`${now}T00:00:00Z`) - new Date(`${last}T00:00:00Z`)) / DAY) : null;
        cells.push({
          table: resource,
          occupation_id: occupation.occupation_id,
          region_id: region,
          status: last === null ? 'missing' : ageDays > staleDays ? 'stale' : 'ok',
          newest_accessed_at: last,
          age_days: ageDays,
          sources: sources.has(key) ? sources.get(key).size : 0,
        });
      }
    }
  }

  const order = { missing: 0, stale: 1, ok: 2 };
  const gaps = cells
    .filter((c) => c.status !== 'ok' || c.sources < 2)
    .sort((a, b) => order[a.status] - order[b.status] || a.sources - b.sources || a.table.localeCompare(b.table) || a.occupation_id.localeCompare(b.occupation_id));

  const totals = {};
  for (const c of cells) {
    totals[c.table] ??= { missing: 0, stale: 0, ok: 0 };
    totals[c.table][c.status]++;
  }
  return { now, stale_days: staleDays, totals, gaps };
}
