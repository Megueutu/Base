#!/usr/bin/env node
// Validate the whole database. Exit code 1 when there are errors; warnings are printed only.
// Usage: node tools/validate.js

import { validateDatabase } from './lib/validate.js';

const { errors, warnings } = validateDatabase();
for (const w of warnings) console.warn(`warning: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`validate: ${errors.length} errors, ${warnings.length} warnings`);
if (errors.length > 0) process.exit(1);
