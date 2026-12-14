import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, toCsv } from '../tools/lib/csv.js';

test('round-trips quotes, commas and newlines', () => {
  const header = ['a', 'b'];
  const rows = [{ a: 'x, "y"', b: 'line\nbreak' }, { a: '', b: 'plain' }];
  const parsed = parseCsv(toCsv(header, rows));
  assert.deepEqual(parsed.header, header);
  assert.deepEqual(parsed.rows, rows);
});

test('handles CRLF and BOM', () => {
  const { rows } = parseCsv('﻿a,b\r\n1,2\r\n');
  assert.deepEqual(rows, [{ a: '1', b: '2' }]);
});

test('rejects rows with the wrong number of fields', () => {
  assert.throws(() => parseCsv('a,b\n1,2,3\n'), /3 fields/);
});
