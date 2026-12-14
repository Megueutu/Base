import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DATA_DIR = path.join(ROOT, 'data');
export const RUNS_DIR = path.join(ROOT, 'runs');
export const LATEST_FILE = path.join(DATA_DIR, 'latest', 'market.json');

export const RUN_ID_PATTERN = /^\d{4}-\d{2}-\d{2}(-\d+)?$/;

export function runDir(runId) {
  if (!RUN_ID_PATTERN.test(runId)) throw new Error(`Invalid run id "${runId}" (expected YYYY-MM-DD or YYYY-MM-DD-N)`);
  return path.join(RUNS_DIR, runId);
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Date part of a run id: "2026-12-14-2" -> "2026-12-14". */
export function runDate(runId) {
  return runId.slice(0, 10);
}
