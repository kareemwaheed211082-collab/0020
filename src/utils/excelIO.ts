import * as XLSX from 'xlsx';
import type { RawExcelRow } from './excelParsers';

export interface ExcelColumnDef {
  header: string;
  width?: number;
}

/**
 * Generates and triggers download of a real .xlsx workbook with RTL sheet direction.
 */
export function downloadExcelWorkbook(
  filename: string,
  sheetName: string,
  columns: ExcelColumnDef[],
  rows: Array<Array<string | number>>
): void {
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  const headers = columns.map((c) => c.header);
  const aoa = [headers, ...rows];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = columns.map((c) => ({ wch: c.width || Math.max(14, c.header.length + 6) }));
  // Set Right-To-Left view for Arabic Excel users
  ws['!views'] = [{ rightToLeft: true }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, safeName);
}

/**
 * Reads an uploaded .xlsx, .xls, or .csv file into an array of row objects
 * keyed by the first row's headers.
 */
export async function readExcelFile(file: File): Promise<RawExcelRow[]> {
  const lower = file.name.toLowerCase();
  let workbook: XLSX.WorkBook;

  if (lower.endsWith('.csv')) {
    const text = await file.text();
    // Strip UTF-8 BOM if present so first Arabic header matches cleanly
    const cleanText = text.replace(/^\uFEFF/, '');
    workbook = XLSX.read(cleanText, { type: 'string', raw: true });
  } else {
    const buffer = await file.arrayBuffer();
    workbook = XLSX.read(buffer, { type: 'array' });
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const ws = workbook.Sheets[firstSheetName];
  if (!ws) return [];

  const json = XLSX.utils.sheet_to_json<RawExcelRow>(ws, {
    defval: '',
    raw: true,
  });
  return json;
}
