#!/usr/bin/env node
// Turn staged records of a run into observation rows: derive computed columns, assign ids,
// validate everything, and append atomically (all or nothing).
// Usage: node tools/ingest.js <run-id> [--dry-run]

import { ingestRun } from './lib/ingest.js';

const [runId, flag] = process.argv.slice(2);
try {
  if (!runId) throw new Error('usage: node tools/ingest.js <run-id> [--dry-run]');
  const dryRun = flag === '--dry-run';
  const report = ingestRun(runId, { dryRun });
  console.log(`ingest${dryRun ? ' (dry run)' : ''}: ${JSON.stringify(report.appended)}, ${report.skipped_duplicates} duplicates skipped`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
