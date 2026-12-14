// Subset of Frictionless Table Schema: types string, number, integer, boolean, date;
// constraints required, unique, enum, pattern, minimum, maximum; primaryKey; foreignKeys.

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(text) {
  if (!DATE.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

export function castValue(field, raw) {
  if (raw === undefined || raw === null || raw === '') return { value: null };
  const text = String(raw);
  switch (field.type) {
    case 'number': {
      if (!/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(text)) return { error: `"${text}" is not a number` };
      return { value: Number(text) };
    }
    case 'integer': {
      if (!/^-?\d+$/.test(text)) return { error: `"${text}" is not an integer` };
      return { value: Number(text) };
    }
    case 'boolean': {
      if (text === 'true') return { value: true };
      if (text === 'false') return { value: false };
      return { error: `"${text}" is not true/false` };
    }
    case 'date': {
      if (!isValidDate(text)) return { error: `"${text}" is not an ISO date (YYYY-MM-DD)` };
      return { value: text };
    }
    default:
      return { value: text };
  }
}

export function castRow(schema, row) {
  const values = {};
  const errors = [];
  for (const field of schema.fields) {
    const { value, error } = castValue(field, row[field.name]);
    if (error) errors.push({ field: field.name, message: error });
    values[field.name] = error ? null : value;
  }
  return { values, errors };
}

function checkConstraints(field, value) {
  const c = field.constraints ?? {};
  const errors = [];
  if (value === null) {
    if (c.required) errors.push('is required');
    return errors;
  }
  if (c.enum && !c.enum.includes(value)) errors.push(`"${value}" is not one of ${c.enum.join(', ')}`);
  if (c.pattern && !new RegExp(c.pattern).test(String(value))) errors.push(`"${value}" does not match ${c.pattern}`);
  if (c.minimum !== undefined && value < c.minimum) errors.push(`${value} is below minimum ${c.minimum}`);
  if (c.maximum !== undefined && value > c.maximum) errors.push(`${value} is above maximum ${c.maximum}`);
  return errors;
}

const asArray = (x) => (Array.isArray(x) ? x : [x]);
const keyOf = (row, fields) => fields.map((f) => row[f]).join('\u0000');

/**
 * Validate raw string rows of one resource.
 * `lookup(resourceName)` returns cast rows of another resource, for foreign keys.
 * Returns a list of { row, field, message } (row is 1-based data row number, header = row 1).
 */
export function validateTable(resource, header, rawRows, lookup = () => []) {
  const { schema } = resource;
  const problems = [];
  const expected = schema.fields.map((f) => f.name);
  if (header.join(',') !== expected.join(',')) {
    problems.push({ row: 1, field: '*', message: `header must be: ${expected.join(',')}` });
    return problems;
  }

  const cast = rawRows.map((raw, i) => {
    const { values, errors } = castRow(schema, raw);
    for (const e of errors) problems.push({ row: i + 2, field: e.field, message: e.message });
    for (const field of schema.fields) {
      for (const message of checkConstraints(field, values[field.name])) {
        problems.push({ row: i + 2, field: field.name, message });
      }
    }
    return values;
  });

  for (const field of schema.fields.filter((f) => f.constraints?.unique)) {
    const seen = new Map();
    cast.forEach((row, i) => {
      const v = row[field.name];
      if (v === null) return;
      if (seen.has(v)) problems.push({ row: i + 2, field: field.name, message: `duplicate of row ${seen.get(v)}` });
      else seen.set(v, i + 2);
    });
  }

  if (schema.primaryKey) {
    const fields = asArray(schema.primaryKey);
    const seen = new Map();
    cast.forEach((row, i) => {
      const key = keyOf(row, fields);
      if (seen.has(key)) problems.push({ row: i + 2, field: fields.join('+'), message: `duplicate primary key of row ${seen.get(key)}` });
      else seen.set(key, i + 2);
    });
  }

  for (const fk of schema.foreignKeys ?? []) {
    const local = asArray(fk.fields);
    const remote = asArray(fk.reference.fields);
    const allowed = new Set(lookup(fk.reference.resource).map((r) => keyOf(r, remote)));
    cast.forEach((row, i) => {
      if (local.some((f) => row[f] === null)) return;
      if (!allowed.has(keyOf(row, local))) {
        problems.push({ row: i + 2, field: local.join('+'), message: `"${keyOf(row, local)}" not found in ${fk.reference.resource}` });
      }
    });
  }

  return problems;
}
