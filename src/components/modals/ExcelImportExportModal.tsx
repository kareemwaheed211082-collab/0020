import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Info,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadExcelWorkbook,
  readExcelFile,
  type ExcelColumnDef,
} from '../../utils/excelIO';
import type {
  ImportMode,
  ParsedRowError,
  RawExcelRow,
} from '../../utils/excelParsers';

export interface PreviewSummary {
  totalValid: number;
  toCreateCount: number;
  toUpdateCount: number;
  skippedCount: number;
  newCategoryNames?: string[];
  previewColumns: string[];
  previewRows: Array<Array<string | number>>;
}

export interface ImportExecutionResult {
  created: number;
  updated: number;
  skipped: number;
  newCategories?: number;
}

export interface ExcelImportExportModalProps<TParsed> {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  accentColor: string;
  existingCount: number;
  exportFilename: string;
  exportSheetName: string;
  exportColumns: ExcelColumnDef[];
  getExportRows: () => Array<Array<string | number>>;
  templateFilename: string;
  templateColumns: ExcelColumnDef[];
  templateSampleRows: Array<Array<string | number>>;
  parseRows: (rawRows: RawExcelRow[]) => { rows: TParsed[]; errors: ParsedRowError[] };
  buildPreview: (parsed: TParsed[], mode: ImportMode) => PreviewSummary;
  onConfirmImport: (parsed: TParsed[], mode: ImportMode) => Promise<ImportExecutionResult>;
}

export function ExcelImportExportModal<TParsed>({
  isOpen,
  onClose,
  title,
  subtitle,
  accentColor,
  existingCount,
  exportFilename,
  exportSheetName,
  exportColumns,
  getExportRows,
  templateFilename,
  templateColumns,
  templateSampleRows,
  parseRows,
  buildPreview,
  onConfirmImport,
}: ExcelImportExportModalProps<TParsed>) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<ImportMode>('upsert');
  const [fileName, setFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<TParsed[] | null>(null);
  const [parseErrors, setParseErrors] = useState<ParsedRowError[]>([]);
  const [readingFile, setReadingFile] = useState(false);
  const [importing, setImporting] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportExecutionResult | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const preview = useMemo(() => {
    if (!parsedRows) return null;
    return buildPreview(parsedRows, mode);
  }, [parsedRows, mode, buildPreview]);

  if (!isOpen) return null;

  const resetUpload = () => {
    setFileName('');
    setParsedRows(null);
    setParseErrors([]);
    setReadError(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetUpload();
    setExportNotice(null);
    onClose();
  };

  const handleExportCurrent = () => {
    const rows = getExportRows();
    downloadExcelWorkbook(exportFilename, exportSheetName, exportColumns, rows);
    setExportNotice(`تم تصدير ${rows.length} سجل إلى ملف Excel بنجاح.`);
  };

  const handleDownloadTemplate = () => {
    downloadExcelWorkbook(
      templateFilename,
      exportSheetName,
      templateColumns,
      templateSampleRows
    );
    setExportNotice('تم تحميل نموذج الإكسيل الجاهز مع أمثلة توضيحية.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReadingFile(true);
    setReadError(null);
    setExportNotice(null);
    setResult(null);
    setFileName(file.name);

    try {
      const rawRows = await readExcelFile(file);
      if (rawRows.length === 0) {
        setParsedRows(null);
        setParseErrors([]);
        setReadError('الملف فارغ أو لا يحتوي على صفوف بيانات صالحة.');
        return;
      }
      const { rows, errors } = parseRows(rawRows);
      setParsedRows(rows);
      setParseErrors(errors);
      if (rows.length === 0 && errors.length > 0) {
        setReadError('لم يتم العثور على صفوف صالحة للاستيراد — راجع أسماء الأعمدة والبيانات بالأسفل.');
      }
    } catch {
      setParsedRows(null);
      setParseErrors([]);
      setReadError('تعذر قراءة الملف. تأكد من أن الملف بصيغة Excel (.xlsx / .xls) أو CSV صحيحة.');
    } finally {
      setReadingFile(false);
    }
  };

  const handleConfirm = async () => {
    if (!parsedRows || parsedRows.length === 0 || !preview) return;
    if (preview.toCreateCount + preview.toUpdateCount === 0) return;

    setImporting(true);
    setReadError(null);
    try {
      const summary = await onConfirmImport(parsedRows, mode);
      setResult(summary);
      setParsedRows(null);
      setParseErrors([]);
      setFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      setReadError('حدث خطأ أثناء حفظ البيانات المستوردة. يرجى المحاولة مرة أخرى.');
    } finally {
      setImporting(false);
    }
  };

  const totalActionable = preview ? preview.toCreateCount + preview.toUpdateCount : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="excel-modal-title"
                className="text-base font-extrabold text-slate-900 dark:text-white"
              >
                {title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق نافذة إكسيل"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Export & Template Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleExportCurrent}
              className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-right transition hover:border-emerald-400 hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:hover:border-emerald-700"
            >
              <div>
                <div className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                  تصدير البيانات الحالية
                </div>
                <div className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">
                  تحميل ملف Excel يحتوي على ({existingCount}) سجل
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Download className="h-5 w-5" />
              </div>
            </button>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-right transition hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-500"
            >
              <div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  تحميل نموذج جاهز للتعبئة
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  ملف Excel بالأعمدة المطلوبة وأمثلة توضيحية
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
            </button>
          </div>

          {exportNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{exportNotice}</span>
            </div>
          )}

          {/* Success Result Banner after Import */}
          {result && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>تم استيراد وحفظ البيانات بنجاح!</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold">
                <span>تمت إضافة: {result.created}</span>
                <span>تم تحديث: {result.updated}</span>
                {result.skipped > 0 && <span>تم تجاهل/مكرر: {result.skipped}</span>}
                {result.newCategories && result.newCategories > 0 ? (
                  <span>فئات جديدة أُنشئت: {result.newCategories}</span>
                ) : null}
              </div>
            </div>
          )}

          {/* Import Section */}
          <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <FileUp className="h-4 w-4 text-emerald-600" />
                <span>استيراد من ملف Excel / CSV</span>
              </h4>
              {fileName && (
                <button
                  type="button"
                  onClick={resetUpload}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>اختيار ملف آخر</span>
                </button>
              )}
            </div>

            {/* Duplicate Handling Toggle */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-400">عند وجود سجل مكرر:</span>
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('upsert')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    mode === 'upsert'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  تحديث الموجود وإضافة الجديد
                </button>
                <button
                  type="button"
                  onClick={() => setMode('skip')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    mode === 'skip'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  إضافة الجديد فقط
                </button>
              </div>
            </div>

            {/* File Input Area */}
            <label
              htmlFor="kp-excel-file-input"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-emerald-600"
            >
              {readingFile ? (
                <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
              ) : (
                <Upload className="h-7 w-7 text-emerald-600" />
              )}
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {fileName ? `الملف المحدد: ${fileName}` : 'اضغط هنا لاختيار ملف Excel (.xlsx / .xls) أو CSV'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                الأعمدة المدعومة: {templateColumns.map((c) => c.header).join(' · ')}
              </div>
              <input
                ref={fileInputRef}
                id="kp-excel-file-input"
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
              />
            </label>

            {readError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{readError}</span>
              </div>
            )}

            {/* Preview Summary & Table */}
            {preview && parsedRows && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-100 p-2.5 text-center dark:bg-slate-800">
                    <div className="text-[11px] text-slate-500">صفوف صالحة</div>
                    <div className="kp-tabular text-lg font-extrabold">{preview.totalValid}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2.5 text-center dark:bg-emerald-950/40">
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">إضافة جديدة</div>
                    <div className="kp-tabular text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                      {preview.toCreateCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-indigo-50 p-2.5 text-center dark:bg-indigo-950/40">
                    <div className="text-[11px] text-indigo-700 dark:text-indigo-400">تحديث موجود</div>
                    <div className="kp-tabular text-lg font-extrabold text-indigo-700 dark:text-indigo-300">
                      {preview.toUpdateCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2.5 text-center dark:bg-amber-950/40">
                    <div className="text-[11px] text-amber-700 dark:text-amber-400">مكرر / متجاهل</div>
                    <div className="kp-tabular text-lg font-extrabold text-amber-700 dark:text-amber-300">
                      {preview.skippedCount}
                    </div>
                  </div>
                </div>

                {preview.newCategoryNames && preview.newCategoryNames.length > 0 && (
                  <div className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      سيتم إنشاء الفئات الجديدة تلقائياً:{' '}
                      <strong>{preview.newCategoryNames.join('، ')}</strong>
                    </span>
                  </div>
                )}

                {preview.previewRows.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-right text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/70">
                          {preview.previewColumns.map((col) => (
                            <th key={col} className="whitespace-nowrap px-3 py-2 font-bold">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {preview.previewRows.slice(0, 8).map((r, rIdx) => (
                          <tr key={rIdx}>
                            {r.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="whitespace-nowrap px-3 py-2 text-slate-700 dark:text-slate-200"
                              >
                                {cell === '' ? '—' : cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {preview.previewRows.length > 8 && (
                      <div className="bg-slate-50 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-500 dark:bg-slate-800/50">
                        معاينة أول 8 صفوف من إجمالي {preview.previewRows.length} صف صالح
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Row Errors List */}
            {parseErrors.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/30">
                <div className="mb-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-300">
                  صفوف تم تخطيها بسبب أخطاء ({parseErrors.length}):
                </div>
                <ul className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-amber-800 dark:text-amber-200">
                  {parseErrors.slice(0, 15).map((err, i) => (
                    <li key={i}>
                      الصف {err.rowNumber}: {err.reason}
                    </li>
                  ))}
                  {parseErrors.length > 15 && (
                    <li className="font-bold">...وعدد {parseErrors.length - 15} أخطاء أخرى</li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            إغلاق
          </button>

          {preview && (
            <button
              type="button"
              disabled={importing || totalActionable === 0}
              onClick={() => void handleConfirm()}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: accentColor }}
            >
              {importing && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {importing
                  ? 'جارٍ الاستيراد...'
                  : `تأكيد الاستيراد (${totalActionable})`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
