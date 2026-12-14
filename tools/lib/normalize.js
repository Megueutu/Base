// Pure, deterministic derivations. All arithmetic on observations happens here.

/** 12 monthly salaries + 13th salary + one-third vacation bonus (Brazilian CLT). */
export const CLT_PAYMENTS_PER_YEAR = 40 / 3;

const round = (value, digits) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

export function paymentsPerYear(contractType, region) {
  if (contractType === 'clt' && region.currency === 'BRL') return CLT_PAYMENTS_PER_YEAR;
  return region.salary_payments_per_year;
}

/**
 * Annual gross amount in the salary's own currency, or null when it cannot be derived
 * without assumptions (net pay cannot be grossed up).
 */
export function annualGrossLocal(salary, region) {
  if (salary.basis === 'net') return null;
  switch (salary.period) {
    case 'year':
      return round(salary.amount, 2);
    case 'month':
      return round(salary.amount * paymentsPerYear(salary.contract_type, region), 2);
    case 'hour':
      return round(salary.amount * region.annual_work_hours, 2);
    default:
      throw new Error(`Unknown period "${salary.period}"`);
  }
}

const MAX_FX_AGE_DAYS = 10;

/** BRL per unit of `currency` on the latest PTAX date on or before `date` (within 10 days). */
export function rateOn(fxRows, currency, date) {
  if (currency === 'BRL') return { rate: 1, date };
  const limit = new Date(`${date}T00:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() - MAX_FX_AGE_DAYS);
  const floor = limit.toISOString().slice(0, 10);
  let best = null;
  for (const row of fxRows) {
    if (row.currency !== currency || row.date > date || row.date < floor) continue;
    if (!best || row.date > best.date) best = row;
  }
  if (!best) throw new Error(`No ${currency} PTAX rate between ${floor} and ${date}: run "npm run fx -- ${date}"`);
  return { rate: best.brl_per_unit, date: best.date };
}

/** Derived salary columns: annual gross in local currency, BRL and USD, and the monthly BRL equivalent. */
export function deriveSalary(salary, region, fxRows, fxDate) {
  const local = annualGrossLocal(salary, region);
  if (local === null) {
    return { annual_gross_local: null, annual_gross_brl: null, annual_gross_usd: null, monthly_equiv_brl: null, fx_date: null };
  }
  const toBrl = rateOn(fxRows, salary.currency, fxDate);
  const usd = rateOn(fxRows, 'USD', fxDate);
  const brl = local * toBrl.rate;
  return {
    annual_gross_local: local,
    annual_gross_brl: round(brl, 2),
    annual_gross_usd: round(brl / usd.rate, 2),
    monthly_equiv_brl: round(brl / 12, 2),
    // Oldest rate used; for BRL salaries that is the USD rate.
    fx_date: [toBrl.date, usd.date].sort()[0],
  };
}

/** Rescale an index value to 0–1 where 1 always means "most exposed". */
export function normalizeExposure({ raw_value, scale_min, scale_max, higher_means }) {
  if (!(scale_max > scale_min)) throw new Error(`scale_max (${scale_max}) must be greater than scale_min (${scale_min})`);
  const v = (raw_value - scale_min) / (scale_max - scale_min);
  if (v < 0 || v > 1) throw new Error(`raw_value ${raw_value} is outside its scale [${scale_min}, ${scale_max}]`);
  return round(higher_means === 'less-exposed' ? 1 - v : v, 4);
}

export function median(values) {
  const sorted = values.filter((v) => typeof v === 'number').sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : round((sorted[mid - 1] + sorted[mid]) / 2, 2);
}
