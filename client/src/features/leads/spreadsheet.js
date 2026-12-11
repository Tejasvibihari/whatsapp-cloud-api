/** Reading lead lists from .xlsx / .csv files, in the browser. */

export const LEAD_FIELDS = [
  { key: 'name', label: 'Name', match: /^(full\s*)?name$|customer|client|contact\s*name|first\s*name/i },
  { key: 'phone', label: 'WhatsApp number', required: true, match: /phone|mobile|whats\s*app|number|contact\s*no|cell|^wa/i },
  { key: 'email', label: 'Email', match: /e-?mail/i },
  { key: 'city', label: 'City', match: /city|town|location|district/i },
  { key: 'tags', label: 'Tags', match: /tag|label|group|segment|category/i },
  { key: 'notes', label: 'Notes', match: /note|remark|comment|description/i },
];

export const MAX_ROWS = 10000;

/** Splits CSV text into rows. Handles quoted cells, "" escapes and new lines inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const sep = (text.split('\n', 1)[0].match(/;/g) || []).length > (text.split('\n', 1)[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const cellText = (v) => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  // Phone numbers often come as numbers: 9876543210 must not become 9.87e9.
  if (typeof v === 'number') return Number.isInteger(v) ? v.toFixed(0) : String(v);
  return String(v).replace(/^﻿/, '').trim();
};

/** → { headers: string[], rows: string[][] } from the first sheet. Throws a readable Error. */
export async function readSpreadsheet(file) {
  const name = file.name.toLowerCase();
  let grid;
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    grid = parseCsv(await file.text());
  } else if (name.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser');
    grid = await readSheet(file);
  } else if (name.endsWith('.xls')) {
    throw new Error('Old .xls files can’t be read. In Excel choose File → Save As → Excel Workbook (.xlsx) or CSV, then try again.');
  } else {
    throw new Error('Choose an Excel (.xlsx) or CSV file.');
  }

  const cleaned = grid.map((r) => r.map(cellText)).filter((r) => r.some(Boolean));
  if (cleaned.length < 2) throw new Error('The file needs a header row and at least one row of data.');
  const width = Math.max(...cleaned.map((r) => r.length));
  const headers = Array.from({ length: width }, (_, i) => cleaned[0][i] || `Column ${i + 1}`);
  const rows = cleaned.slice(1).map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''));
  if (rows.length > MAX_ROWS) throw new Error(`The file has ${rows.length.toLocaleString('en-IN')} rows. Import at most ${MAX_ROWS.toLocaleString('en-IN')} at a time.`);
  return { headers, rows };
}

/** Best guess of which column holds each field: { name: 0, phone: 2, ... } (-1 = not in file). */
export function guessMapping(headers) {
  const used = new Set();
  const mapping = {};
  for (const f of LEAD_FIELDS) {
    const i = headers.findIndex((h, idx) => !used.has(idx) && f.match.test(h));
    mapping[f.key] = i;
    if (i >= 0) used.add(i);
  }
  return mapping;
}

/** Spreadsheet rows → lead objects for the import API. `__row` is the line number in the file. */
export const toLeadRows = (rows, mapping) =>
  rows.map((r, i) => {
    const lead = { __row: i + 2 };
    for (const f of LEAD_FIELDS) lead[f.key] = mapping[f.key] >= 0 ? r[mapping[f.key]] : '';
    return lead;
  });

/** Downloads a sample CSV with the expected columns. */
export function downloadSample() {
  const csv = 'Name,WhatsApp number,Email,City,Tags,Notes\nRahul Sharma,9876543210,rahul@example.com,Patna,"bike-service, newsletter",Met at expo\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'leads-sample.csv';
  a.click();
  URL.revokeObjectURL(url);
}
