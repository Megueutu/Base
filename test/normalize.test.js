import { test } from 'node:test';
import assert from 'node:assert/strict';
import { annualGrossLocal, deriveSalary, normalizeExposure, rateOn, median } from '../tools/lib/normalize.js';

const br = { region_id: 'br', currency: 'BRL', salary_payments_per_year: 12, annual_work_hours: 2080 };
const pt = { region_id: 'pt', currency: 'EUR', salary_payments_per_year: 14, annual_work_hours: 2080 };
const fx = [
  { date: '2026-12-11', currency: 'USD', brl_per_unit: 5.5 },
  { date: '2026-12-11', currency: 'EUR', brl_per_unit: 6 },
  { date: '2026-12-01', currency: 'USD', brl_per_unit: 9 },
];

test('CLT monthly salary includes 13th salary and vacation third', () => {
  assert.equal(annualGrossLocal({ amount: 9000, period: 'month', basis: 'gross', contract_type: 'clt' }, br), 120000);
});

test('PJ monthly salary is × 12, Portugal monthly × 14, hourly × annual hours', () => {
  assert.equal(annualGrossLocal({ amount: 10000, period: 'month', basis: 'gross', contract_type: 'pj' }, br), 120000);
  assert.equal(annualGrossLocal({ amount: 2000, period: 'month', basis: 'gross', contract_type: 'employee' }, pt), 28000);
  assert.equal(annualGrossLocal({ amount: 50, period: 'hour', basis: 'gross', contract_type: 'contractor' }, br), 104000);
});

test('net pay is never grossed up', () => {
  assert.equal(annualGrossLocal({ amount: 5000, period: 'month', basis: 'net', contract_type: 'clt' }, br), null);
});

test('uses the latest rate on or before the date and converts to BRL and USD', () => {
  assert.deepEqual(rateOn(fx, 'USD', '2026-12-14'), { rate: 5.5, date: '2026-12-11' });
  const d = deriveSalary({ amount: 30000, currency: 'EUR', period: 'year', basis: 'gross', contract_type: 'employee' }, pt, fx, '2026-12-14');
  assert.equal(d.annual_gross_brl, 180000);
  assert.equal(d.annual_gross_usd, 32727.27);
  assert.equal(d.monthly_equiv_brl, 15000);
  assert.equal(d.fx_date, '2026-12-11');
});

test('refuses stale exchange rates', () => {
  assert.throws(() => rateOn(fx, 'GBP', '2026-12-14'), /No GBP PTAX rate/);
  assert.throws(() => rateOn([{ date: '2026-11-01', currency: 'USD', brl_per_unit: 5 }], 'USD', '2026-12-14'), /npm run fx/);
});

test('normalizes exposure so 1 means most exposed', () => {
  assert.equal(normalizeExposure({ raw_value: 0.75, scale_min: 0, scale_max: 1, higher_means: 'more-exposed' }), 0.75);
  assert.equal(normalizeExposure({ raw_value: 2, scale_min: 1, scale_max: 5, higher_means: 'less-exposed' }), 0.75);
  assert.throws(() => normalizeExposure({ raw_value: 7, scale_min: 1, scale_max: 5, higher_means: 'more-exposed' }), /outside/);
});

test('median ignores nulls', () => {
  assert.equal(median([3, null, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
});
