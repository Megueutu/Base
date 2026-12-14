import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { RUNS_DIR } from './paths.js';

const cache = new Map();

/** Parse "runs/<run>/raw/<file>.json#<finding_id>" (also accepts the path without "runs/"). */
export function parseRawRef(ref) {
  const match = /^(?:runs\/)?(\d{4}-\d{2}-\d{2}(?:-\d+)?)\/raw\/([a-z0-9-]+\.json)#([A-Za-z0-9._-]+)$/.exec(ref ?? '');
  if (!match) return null;
  return { runId: match[1], file: match[2], findingId: match[3] };
}

/** Returns an error message, or null when the reference points to an existing finding. */
export function checkRawRef(ref, runsDir = RUNS_DIR) {
  const parsed = parseRawRef(ref);
  if (!parsed) return `raw_ref "${ref}" must look like runs/<run-id>/raw/<file>.json#<finding_id>`;
  const file = path.join(runsDir, parsed.runId, 'raw', parsed.file);
  if (!cache.has(file)) {
    if (!existsSync(file)) {
      cache.set(file, null);
    } else {
      const body = JSON.parse(readFileSync(file, 'utf8'));
      cache.set(file, new Set((body.findings ?? []).map((f) => f.finding_id)));
    }
  }
  const ids = cache.get(file);
  if (!ids) return `raw_ref file not found: runs/${parsed.runId}/raw/${parsed.file}`;
  if (!ids.has(parsed.findingId)) return `finding "${parsed.findingId}" not found in runs/${parsed.runId}/raw/${parsed.file}`;
  return null;
}
