#!/usr/bin/env node
// Write data/latest/market.json (generated; never edit by hand).
// Usage: node tools/build-latest.js

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildLatest } from './lib/build.js';
import { LATEST_FILE } from './lib/paths.js';

const market = buildLatest();
mkdirSync(path.dirname(LATEST_FILE), { recursive: true });
writeFileSync(LATEST_FILE, JSON.stringify(market, null, 2) + '\n');
const counts = Object.fromEntries(Object.entries(market.latest).map(([k, v]) => [k, v.length]));
console.log(`build: data/latest/market.json as of ${market.as_of ?? 'no runs yet'} ${JSON.stringify(counts)}`);
