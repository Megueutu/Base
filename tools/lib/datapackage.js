import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './paths.js';
import { parseCsv, toCsvLine } from './csv.js';
import { castRow } from './table-schema.js';

export function loadPackage(dataDir = DATA_DIR) {
  const descriptor = JSON.parse(readFileSync(path.join(dataDir, 'datapackage.json'), 'utf8'));
  const byName = new Map(descriptor.resources.map((r) => [r.name, r]));
  return {
    descriptor,
    dataDir,
    resource(name) {
      const resource = byName.get(name);
      if (!resource) throw new Error(`Unknown resource "${name}"`);
      return resource;
    },
    resourcePath(name) {
      return path.join(dataDir, this.resource(name).path);
    },
    fieldNames(name) {
      return this.resource(name).schema.fields.map((f) => f.name);
    },
    /** Raw string rows plus header, as stored. */
    readRaw(name) {
      return parseCsv(readFileSync(this.resourcePath(name), 'utf8'));
    },
    /** Rows cast to their schema types (numbers, booleans, null for empty). */
    read(name) {
      const { rows } = this.readRaw(name);
      const { schema } = this.resource(name);
      return rows.map((row) => castRow(schema, row).values);
    },
    append(name, rows) {
      if (rows.length === 0) return;
      const header = this.fieldNames(name);
      const file = this.resourcePath(name);
      const current = readFileSync(file, 'utf8');
      const prefix = current.endsWith('\n') || current.length === 0 ? '' : '\n';
      appendFileSync(file, prefix + rows.map((row) => toCsvLine(header, row)).join('\n') + '\n');
    },
    writeJson(relativePath, value) {
      writeFileSync(path.join(dataDir, relativePath), JSON.stringify(value, null, 2) + '\n');
    },
  };
}

export const OBSERVATION_TABLES = {
  salary: { resource: 'salaries', prefix: 'sal' },
  vacancies: { resource: 'vacancies', prefix: 'vac' },
  'ai-exposure': { resource: 'ai-exposure', prefix: 'aie' },
  education: { resource: 'education', prefix: 'edu' },
};
