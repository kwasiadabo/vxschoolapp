// Generic CSV export for any tabular report — columns describe how to turn
// one row object into one cell each; values are escaped per RFC 4180 (wrap
// in quotes and double any embedded quote whenever a value contains a
// comma, quote, or newline).
function escapeCsvValue(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

// columns: [{ label, accessor: (row, index) => value }]
export function exportRowsAsCsv({ filename, columns, rows }) {
  const lines = [
    columns.map((col) => escapeCsvValue(col.label)).join(','),
    ...rows.map((row, index) => columns.map((col) => escapeCsvValue(col.accessor(row, index))).join(',')),
  ];
  const csv = lines.join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
