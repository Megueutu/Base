import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DATA_DIR } from '../tools/lib/paths.js';
import { loadPackage } from '../tools/lib/datapackage.js';
import { ingestRun } from '../tools/lib/ingest.js';
import { validateDatabase } from '../tools/lib/validate.js';
import { buildLatest } from '../tools/lib/build.js';
import { computeCoverage } from '../tools/lib/coverage.js';
import { toCsv } from '../tools/lib/csv.js';

const RUN = '2026-12-14';

function sandbox() {
  const root = mkdtempSync(path.join(tmpdir(), 'base-test-'));
  const dataDir = path.join(root, 'data');
  const runsDir = path.join(root, 'runs');
  cpSync(DATA_DIR, dataDir, { recursive: true });
  // Start from empty observation tables and a fixed FX table, whatever the real database holds.
  const pkg = loadPackage(dataDir);
  for (const name of ['salaries', 'vacancies', 'ai-exposure', 'education']) {
    writeFileSync(pkg.resourcePath(name), toCsv(pkg.fieldNames(name), []));
  }
  writeFileSync(
    pkg.resourcePath('fx-rates'),
    toCsv(pkg.fieldNames('fx-rates'), [
      { date: '2026-12-11', currency: 'USD', brl_per_unit: '5.5', source_id: 'bcb-ptax', bulletin: 'closing' },
      { date: '2026-12-11', currency: 'EUR', brl_per_unit: '6', source_id: 'bcb-ptax', bulletin: 'closing' },
    ]),
  );
  mkdirSync(path.join(runsDir, RUN, 'raw'), { recursive: true });
  mkdirSync(path.join(runsDir, RUN, 'staged'), { recursive: true });
  writeFileSync(
    path.join(runsDir, RUN, 'raw', 'software-br.json'),
    JSON.stringify({ run_id: RUN, findings: [{ finding_id: 'f001' }, { finding_id: 'f002' }] }),
  );
  return { pkg, runsDir };
}

const common = {
  source_id: 'bls-oews',
  url: 'https://www.bls.gov/oes/',
  accessed_at: RUN,
  confidence: 'high',
  is_estimate: false,
  raw_ref: `runs/${RUN}/raw/software-br.json#f001`,
};

function stage(runsDir, records) {
  writeFileSync(path.join(runsDir, RUN, 'staged', 'batch-1.json'), JSON.stringify({ run_id: RUN, records }));
}

test('ingests, derives, validates and builds', () => {
  const { pkg, runsDir } = sandbox();
  stage(runsDir, [
    { kind: 'salary', ...common, occupation_id: 'software-engineer', region_id: 'us', seniority: 'any', contract_type: 'employee', work_mode: 'any', statistic: 'median', amount: 130000, currency: 'USD', period: 'year', basis: 'gross', reference_period: '2025-05' },
    { kind: 'ai-exposure', ...common, raw_ref: `runs/${RUN}/raw/software-br.json#f002`, source_id: 'felten-aioe', url: 'https://github.com/AIOE-Data/AIOE', occupation_id: 'software-engineer', region_id: 'us', index_name: 'aioe', dimension: 'exposure', source_code_system: 'soc2018', source_code: '15-1252', raw_value: 1.2, scale_min: -2, scale_max: 2, higher_means: 'more-exposed' },
  ]);

  const report = ingestRun(RUN, { pkg, runsDir });
  assert.deepEqual(report.appended, { salaries: 1, 'ai-exposure': 1 });

  const [salary] = pkg.read('salaries');
  assert.equal(salary.observation_id, `sal-${RUN}-0001`);
  assert.equal(salary.source_tier, 'A');
  assert.equal(salary.annual_gross_brl, 715000);
  assert.equal(salary.annual_gross_usd, 130000);
  assert.equal(pkg.read('ai-exposure')[0].normalized_value, 0.8);

  const again = ingestRun(RUN, { pkg, runsDir });
  assert.equal(again.skipped_duplicates, 2, 're-ingesting a run is idempotent');

  const { errors } = validateDatabase({ pkg, runsDir, now: RUN });
  assert.deepEqual(errors, []);

  const market = buildLatest({ pkg });
  assert.equal(market.as_of, RUN);
  assert.equal(market.summary.salaries[0].median_of_gross_medians_annual_brl, 715000);

  const coverage = computeCoverage({ pkg, now: RUN });
  assert.equal(coverage.totals['ai-exposure'].ok, 1);
});

test('rejects bad records atomically', () => {
  const { pkg, runsDir } = sandbox();
  stage(runsDir, [
    { kind: 'salary', ...common, occupation_id: 'software-engineer', region_id: 'us', seniority: 'any', contract_type: 'employee', work_mode: 'any', statistic: 'median', amount: 130000, currency: 'USD', period: 'year', basis: 'gross' },
    { kind: 'salary', ...common, raw_ref: `runs/${RUN}/raw/software-br.json#missing`, occupation_id: 'astronaut', region_id: 'us', seniority: 'any', contract_type: 'employee', work_mode: 'any', statistic: 'median', amount: 1, currency: 'USD', period: 'year', basis: 'gross', annual_gross_usd: 5 },
  ]);
  assert.throws(() => ingestRun(RUN, { pkg, runsDir }), (error) => {
    const text = error.problems.join('\n');
    assert.match(text, /annual_gross_usd" is not an input/);
    assert.match(text, /finding "missing" not found/);
    assert.match(text, /"astronaut" not found in occupations/);
    return true;
  });
  assert.equal(readFileSync(pkg.resourcePath('salaries'), 'utf8').trim().split('\n').length, 1, 'nothing appended');
});

test('the real database is valid', () => {
  const { errors } = validateDatabase();
  assert.deepEqual(errors, []);
});

test('refuses to append to a table whose header differs from the schema', () => {
  const { pkg, runsDir } = sandbox();
  const file = pkg.resourcePath('salaries');
  writeFileSync(file, readFileSync(file, 'utf8').replace('work_mode,segment,', 'work_mode,'));
  stage(runsDir, [
    { kind: 'salary', ...common, occupation_id: 'software-engineer', region_id: 'us', seniority: 'any', contract_type: 'employee', work_mode: 'any', statistic: 'median', amount: 130000, currency: 'USD', period: 'year', basis: 'gross' },
  ]);
  assert.throws(() => ingestRun(RUN, { pkg, runsDir }), /header must be/);
});
