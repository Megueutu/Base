#!/usr/bin/env node
// Report missing / stale / single-source cells (occupation × region × table).
// Usage: node tools/coverage.js [--json] [--stale-days N] [--limit N]

import { computeCoverage } from './lib/coverage.js';
import { today } from './lib/paths.js';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : fallback;
};

const report = computeCoverage({ now: today(), staleDays: option('--stale-days', 180) });

if (args.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`coverage on ${report.now} (stale after ${report.stale_days} days)`);
  for (const [table, t] of Object.entries(report.totals)) {
    console.log(`  ${table.padEnd(12)} ok ${t.ok}  stale ${t.stale}  missing ${t.missing}`);
  }
  const limit = option('--limit', 40);
  console.log(`\ntop ${Math.min(limit, report.gaps.length)} of ${report.gaps.length} gaps (missing first, then stale, then single-source):`);
  for (const g of report.gaps.slice(0, limit)) {
    console.log(`  ${g.status.padEnd(8)} ${g.table.padEnd(12)} ${g.occupation_id.padEnd(32)} ${g.region_id.padEnd(14)} sources ${g.sources}${g.newest_accessed_at ? `  last ${g.newest_accessed_at}` : ''}`);
  }
}
