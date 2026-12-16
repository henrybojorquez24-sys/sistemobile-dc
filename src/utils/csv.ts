import type { DataRecord } from '../types/cloud.ts';

export function parseCsvText(csvText: string): Record<string, unknown>[] {
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const clean = csvText.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i += 1;
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        lines.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else if (ch !== '\r') {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    lines.push(currentRow);
  }

  if (lines.length < 2) return [];

  const headers = lines[0].map((h, idx) => h || `columna_${idx + 1}`);
  return lines.slice(1).map((row) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      const val = row[idx] ?? '';
      if (val === 'true') obj[header] = true;
      else if (val === 'false') obj[header] = false;
      else if (val !== '' && !Number.isNaN(Number(val))) obj[header] = Number(val);
      else obj[header] = val;
    });
    return obj;
  });
}

function escapeCsvCell(value: unknown): string {
  const str =
    value === null || value === undefined
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsToCsv(records: DataRecord[], filename: string): void {
  const payloadKeys = new Set<string>();
  records.forEach((rec) => {
    Object.keys(rec.payload ?? {}).forEach((k) => payloadKeys.add(k));
  });
  const dynamicCols = Array.from(payloadKeys);
  const headers = [
    'id',
    'coleccion',
    'clave_registro',
    'estado',
    'etiquetas',
    'origen',
    'actualizado',
    ...dynamicCols,
  ];

  const rows = records.map((rec) => [
    rec.id,
    rec.collectionName ?? rec.collectionId,
    rec.recordKey,
    rec.status,
    rec.tags.join(';'),
    rec.sourceUrl,
    rec.updatedAt,
    ...dynamicCols.map((col) => rec.payload?.[col]),
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportRecordsToJson(records: DataRecord[], filename: string): void {
  const content = JSON.stringify(records, null, 2);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
