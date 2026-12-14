#!/usr/bin/env node
// Create runs/<run-id>/ with raw/ and staged/ folders and a manifest.
// Usage: node tools/new-run.js [YYYY-MM-DD]   (adds -2, -3 ... if that day already has a run)

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { runDir, today } from './lib/paths.js';

const date = process.argv[2] ?? today();
let runId = date;
for (let n = 2; existsSync(runDir(runId)); n++) runId = `${date}-${n}`;

const dir = runDir(runId);
mkdirSync(path.join(dir, 'raw'), { recursive: true });
mkdirSync(path.join(dir, 'staged'), { recursive: true });
writeFileSync(
  path.join(dir, 'manifest.json'),
  JSON.stringify({ run_id: runId, created_at: new Date().toISOString(), status: 'planned', focus: null, batches: [] }, null, 2) + '\n',
);
console.log(runId);
