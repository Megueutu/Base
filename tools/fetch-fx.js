#!/usr/bin/env node
// Fetch Banco Central do Brasil PTAX closing rates (selling rate, BRL per unit) for every
// currency used in regions.csv, for the 10 days up to the given date, and append new rows.
// Usage: node tools/fetch-fx.js [YYYY-MM-DD]

import { loadPackage } from './lib/datapackage.js';
import { today } from './lib/paths.js';

const API = 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata';
const WINDOW_DAYS = 10;

const toBcbDate = (iso) => `${iso.slice(5, 7)}-${iso.slice(8, 10)}-${iso.slice(0, 4)}`;

async function fetchClosingRates(currency, startIso, endIso) {
  const url =
    `${API}/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)` +
    `?@moeda='${currency}'&@dataInicial='${toBcbDate(startIso)}'&@dataFinalCotacao='${toBcbDate(endIso)}'` +
    `&$format=json&$select=cotacaoVenda,dataHoraCotacao,tipoBoletim`;
  const response = await fetch(url, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`PTAX ${currency}: HTTP ${response.status}`);
  const body = await response.json();
  return body.value
    .filter((q) => q.tipoBoletim === 'Fechamento')
    .map((q) => ({ date: q.dataHoraCotacao.slice(0, 10), currency, brl_per_unit: q.cotacaoVenda, source_id: 'bcb-ptax', bulletin: 'closing' }));
}

async function main() {
  const endIso = process.argv[2] ?? today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endIso)) throw new Error(`Invalid date "${endIso}"`);
  const start = new Date(`${endIso}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - WINDOW_DAYS);
  const startIso = start.toISOString().slice(0, 10);

  const pkg = loadPackage();
  const currencies = [...new Set(pkg.read('regions').map((r) => r.currency))].filter((c) => c !== 'BRL').sort();
  const existing = new Set(pkg.read('fx-rates').map((r) => `${r.date}|${r.currency}`));

  const added = [];
  for (const currency of currencies) {
    const rows = await fetchClosingRates(currency, startIso, endIso);
    if (rows.length === 0) throw new Error(`PTAX returned no closing rate for ${currency} between ${startIso} and ${endIso}`);
    for (const row of rows) {
      if (existing.has(`${row.date}|${row.currency}`)) continue;
      existing.add(`${row.date}|${row.currency}`);
      added.push(row);
    }
  }
  added.sort((a, b) => a.date.localeCompare(b.date) || a.currency.localeCompare(b.currency));
  pkg.append('fx-rates', added);
  console.log(`fx: ${added.length} new PTAX rows (${currencies.join(', ')}) for ${startIso}..${endIso}`);
}

main().catch((error) => {
  console.error(`fx: ${error.message}`);
  process.exit(1);
});
