// Minimal RFC 4180 CSV reader and writer. Values are strings; typing is done by table-schema.js.

export function parseCsv(text) {
  const records = [];
  let record = [];
  let field = '';
  let inQuotes = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      record.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (inQuotes) throw new Error('CSV ends inside a quoted field');
  if (field !== '' || record.length > 0) {
    record.push(field);
    records.push(record);
  }

  const [header = [], ...body] = records.filter((r) => !(r.length === 1 && r[0] === ''));
  const rows = body.map((values, index) => {
    if (values.length !== header.length) {
      throw new Error(`CSV row ${index + 2} has ${values.length} fields, header has ${header.length}`);
    }
    return Object.fromEntries(header.map((name, j) => [name, values[j]]));
  });
  return { header, rows };
}

function escapeField(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsvLine(header, row) {
  return header.map((name) => escapeField(row[name])).join(',');
}

export function toCsv(header, rows) {
  return [header.join(','), ...rows.map((row) => toCsvLine(header, row))].join('\n') + '\n';
}
