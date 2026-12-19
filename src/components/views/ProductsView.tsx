import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FolderPlus, PackagePlus, Pencil, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Product, ProductUnitType } from '../../types';
import { formatCurrency } from '../../utils/calculations';
import {
  parseProductRows,
  planProductImport,
  UNIT_TYPE_ARABIC_LABEL,
  type ParsedProductRow,
} from '../../utils/excelParsers';
import { ExcelImportExportModal } from '../modals/ExcelImportExportModal';

const UNIT_LABELS: Record<ProductUnitType, string> = {
  cm: 'مقاس بالسم (طول × عرض)',
  paper: 'مقاس ورق (A4 / A3...)',
  piece: 'بالقطعة / العدد',
  meter: 'بالمتر الطولي',
};

const PAPER_SIZES = ['A5', 'A4', 'A3', 'A2', 'A1', 'A0', 'B4', 'B2'];

export const ProductsView: React.FC = () => {
  const {
    categories,
    products,
    theme,
    addCategory,
    updateCategory,
    deleteCategory,
    addProduct,
    updateProduct,
    deleteProduct,
    importProducts,
  } = useApp();

  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showExcelModal, setShowExcelModal] = useState(false);

  // Category Form State
  const [catName, setCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  // Product Form State
  const [showProdForm, setShowProdForm] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCategoryId, setPCategoryId] = useState(categories[0]?.id || '');
  const [pUnitType, setPUnitType] = useState<ProductUnitType>('cm');
  const [pDefaultSize, setPDefaultSize] = useState('A4');
  const [pWidthCm, setPWidthCm] = useState('50');
  const [pHeightCm, setPHeightCm] = useState('70');
  const [pRetail, setPRetail] = useState('');
  const [pWholesale, setPWholesale] = useState('');
  const [pNotes, setPNotes] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.defaultSize || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, selectedCat, search]);

  const resetProdForm = () => {
    setEditingProdId(null);
    setPName('');
    setPCategoryId(categories[0]?.id || '');
    setPUnitType('cm');
    setPDefaultSize('A4');
    setPWidthCm('50');
    setPHeightCm('70');
    setPRetail('');
    setPWholesale('');
    setPNotes('');
    setShowProdForm(false);
  };

  const openEditProduct = (prod: Product) => {
    setEditingProdId(prod.id);
    setPName(prod.name);
    setPCategoryId(prod.categoryId);
    setPUnitType(prod.unitType);
    setPDefaultSize(prod.defaultSize || 'A4');
    setPWidthCm(prod.widthCm ? String(prod.widthCm) : '');
    setPHeightCm(prod.heightCm ? String(prod.heightCm) : '');
    setPRetail(String(prod.retailPrice));
    setPWholesale(String(prod.wholesalePrice));
    setPNotes(prod.notes || '');
    setShowProdForm(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await addCategory(catName.trim());
    setCatName('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const catId = pCategoryId || categories[0]?.id || 'cat-general';
    const w = pUnitType === 'cm' ? Math.max(0, Number(pWidthCm) || 0) : undefined;
    const h = pUnitType === 'cm' ? Math.max(0, Number(pHeightCm) || 0) : undefined;
    const sizeLabel =
      pUnitType === 'cm' && w && h
        ? `${w}×${h} سم`
        : pDefaultSize.trim();

    const payload: Omit<Product, 'id'> = {
      name: pName.trim(),
      categoryId: catId,
      unitType: pUnitType,
      defaultSize: sizeLabel,
      ...(typeof w === 'number' ? { widthCm: w } : {}),
      ...(typeof h === 'number' ? { heightCm: h } : {}),
      retailPrice: Math.max(0, Number(pRetail) || 0),
      wholesalePrice: Math.max(0, Number(pWholesale) || 0),
      notes: pNotes.trim(),
    };

    if (editingProdId) {
      await updateProduct(editingProdId, payload);
    } else {
      await addProduct(payload);
    }
    resetProdForm();
  };

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name || 'عام';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            المنتجات والفئات
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            أضف منتجات بمقاسات متغيرة (طول × عرض بالسم أو مقاسات ورق A4 / A3...) وسعر قطاعي وجملة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowExcelModal(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>استيراد وتصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetProdForm();
              setShowProdForm(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
            style={{ backgroundColor: theme.accentColor }}
          >
            <PackagePlus className="h-4 w-4" />
            <span>إضافة منتج جديد</span>
          </button>
        </div>
      </div>

      {/* Categories Management */}
      <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold">الفئات ({categories.length})</h3>
          <form onSubmit={(e) => void handleSaveCategory(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="اسم فئة جديدة..."
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 dark:bg-slate-100 dark:text-slate-900"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>إضافة فئة</span>
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              selectedCat === 'all'
                ? 'text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
            style={selectedCat === 'all' ? { backgroundColor: theme.accentColor } : undefined}
          >
            الكل ({products.length})
          </button>

          {categories.map((cat) => (
            <div
              key={cat.id}
              className={`flex items-center gap-1 rounded-xl border px-2 py-1 text-xs ${
                selectedCat === cat.id
                  ? 'border-[#637EE7] bg-indigo-50/70 dark:bg-indigo-950/40'
                  : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60'
              }`}
            >
              {editingCatId === cat.id ? (
                <form
                  className="flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void updateCategory(cat.id, editingCatName);
                    setEditingCatId(null);
                  }}
                >
                  <input
                    type="text"
                    autoFocus
                    value={editingCatName}
                    onChange={(e) => setEditingCatName(e.target.value)}
                    className="w-24 rounded-md border border-slate-300 px-1.5 py-0.5 text-xs dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                  />
                  <button type="submit" className="text-[11px] font-bold text-emerald-600">
                    حفظ
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedCat(cat.id)}
                    className="px-1 font-bold text-slate-800 dark:text-slate-100"
                  >
                    {cat.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setEditingCatName(cat.name);
                    }}
                    aria-label={`تعديل فئة ${cat.name}`}
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteCategory(cat.id)}
                    aria-label={`حذف فئة ${cat.name}`}
                    className="p-0.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add/Edit Product Form */}
      {showProdForm && (
        <form
          onSubmit={(e) => void handleSaveProduct(e)}
          className="kp-app-surface rounded-2xl border border-slate-200 p-5 shadow-sm dark:border-slate-800"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold">
              {editingProdId ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد'}
            </h3>
            <button
              type="button"
              onClick={resetProdForm}
              aria-label="إغلاق نموذج المنتج"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="p-name" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                اسم المنتج
              </label>
              <input
                id="p-name"
                type="text"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="مثال: تابلوه خشب أو طباعة A4"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="p-cat" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                الفئة
              </label>
              <select
                id="p-cat"
                value={pCategoryId || categories[0]?.id || ''}
                onChange={(e) => setPCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="p-unit" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                نوع المقاس
              </label>
              <select
                id="p-unit"
                value={pUnitType}
                onChange={(e) => setPUnitType(e.target.value as ProductUnitType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {Object.entries(UNIT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {pUnitType === 'cm' ? (
              <>
                <div>
                  <label htmlFor="p-w" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                    العرض الافتراضي (سم)
                  </label>
                  <input
                    id="p-w"
                    type="number"
                    min="1"
                    value={pWidthCm}
                    onChange={(e) => setPWidthCm(e.target.value)}
                    className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="p-h" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                    الطول الافتراضي (سم)
                  </label>
                  <input
                    id="p-h"
                    type="number"
                    min="1"
                    value={pHeightCm}
                    onChange={(e) => setPHeightCm(e.target.value)}
                    className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </>
            ) : pUnitType === 'paper' ? (
              <div>
                <label htmlFor="p-paper" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  مقاس الورق
                </label>
                <select
                  id="p-paper"
                  value={pDefaultSize}
                  onChange={(e) => setPDefaultSize(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {PAPER_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="p-custom-size" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  المقاس / الوحدة
                </label>
                <input
                  id="p-custom-size"
                  type="text"
                  value={pDefaultSize}
                  onChange={(e) => setPDefaultSize(e.target.value)}
                  placeholder="مثال: 9×5 سم أو رول"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            )}

            <div>
              <label htmlFor="p-retail" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                سعر القطاعي (ج.م)
              </label>
              <input
                id="p-retail"
                type="number"
                min="0"
                step="0.01"
                required
                value={pRetail}
                onChange={(e) => setPRetail(e.target.value)}
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="p-wholesale" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                سعر الجملة (ج.م)
              </label>
              <input
                id="p-wholesale"
                type="number"
                min="0"
                step="0.01"
                required
                value={pWholesale}
                onChange={(e) => setPWholesale(e.target.value)}
                className="kp-tabular w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="p-notes" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                ملاحظات الخامة / الطباعة
              </label>
              <input
                id="p-notes"
                type="text"
                value={pNotes}
                onChange={(e) => setPNotes(e.target.value)}
                placeholder="مثال: ورق كوشيه 150 جرام أو لامينيشن حراري"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: theme.accentColor }}
            >
              {editingProdId ? 'حفظ التعديلات' : 'إضافة المنتج'}
            </button>
            <button
              type="button"
              onClick={resetProdForm}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Products Table */}
      <div className="kp-app-surface rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="relative mb-4 max-w-md">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج أو المقاس..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {filteredProducts.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            لا توجد منتجات مطابقة. أضف منتجك الأول بالأعلى.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 px-3">اسم المنتج</th>
                  <th className="py-2.5 px-3">الفئة</th>
                  <th className="py-2.5 px-3">المقاس / النوع</th>
                  <th className="py-2.5 px-3 text-center">سعر قطاعي</th>
                  <th className="py-2.5 px-3 text-center">سعر جملة</th>
                  <th className="py-2.5 px-3 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProducts.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">{prod.name}</div>
                      {prod.notes && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {prod.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                      {getCategoryName(prod.categoryId)}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="font-semibold">
                        {prod.unitType === 'cm' && prod.widthCm && prod.heightCm
                          ? `${prod.widthCm} × ${prod.heightCm} سم`
                          : prod.defaultSize || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {UNIT_LABELS[prod.unitType]}
                      </div>
                    </td>
                    <td className="kp-tabular py-3 px-3 text-center font-bold text-slate-900 dark:text-white">
                      {formatCurrency(prod.retailPrice)}
                    </td>
                    <td className="kp-tabular py-3 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(prod.wholesalePrice)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          aria-label={`تعديل ${prod.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(prod.id)}
                          aria-label={`حذف ${prod.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ExcelImportExportModal<ParsedProductRow>
        isOpen={showExcelModal}
        onClose={() => setShowExcelModal(false)}
        title="استيراد وتصدير المنتجات (Excel)"
        subtitle="صدّر قائمة المنتجات والأسعار أو استورد منتجات جديدة — تُنشأ الفئات غير الموجودة تلقائياً."
        accentColor={theme.accentColor}
        existingCount={products.length}
        exportFilename="المنتجات-مطبعة-كريم.xlsx"
        exportSheetName="المنتجات"
        exportColumns={[
          { header: 'اسم المنتج', width: 28 },
          { header: 'الفئة', width: 18 },
          { header: 'نوع المقاس', width: 15 },
          { header: 'المقاس الافتراضي', width: 18 },
          { header: 'العرض سم', width: 12 },
          { header: 'الطول سم', width: 12 },
          { header: 'سعر القطاعي', width: 14 },
          { header: 'سعر الجملة', width: 14 },
          { header: 'ملاحظات', width: 28 },
        ]}
        getExportRows={() =>
          products.map((p) => [
            p.name,
            getCategoryName(p.categoryId),
            UNIT_TYPE_ARABIC_LABEL[p.unitType],
            p.defaultSize || '',
            p.widthCm ?? '',
            p.heightCm ?? '',
            p.retailPrice,
            p.wholesalePrice,
            p.notes || '',
          ])
        }
        templateFilename="نموذج-المنتجات.xlsx"
        templateColumns={[
          { header: 'اسم المنتج', width: 28 },
          { header: 'الفئة', width: 18 },
          { header: 'نوع المقاس', width: 15 },
          { header: 'المقاس الافتراضي', width: 18 },
          { header: 'العرض سم', width: 12 },
          { header: 'الطول سم', width: 12 },
          { header: 'سعر القطاعي', width: 14 },
          { header: 'سعر الجملة', width: 14 },
          { header: 'ملاحظات', width: 28 },
        ]}
        templateSampleRows={[
          ['تابلوه خشب مودرن', 'تابلوهات', 'مقاس بالسم', '50×70 سم', 50, 70, 350, 280, 'طباعة عالية الدقة'],
          ['طباعة كوشيه A3', 'مطبوعات ورقية', 'ورق', 'A3', '', '', 25, 18, 'ورق 200 جرام'],
        ]}
        parseRows={parseProductRows}
        buildPreview={(parsed, mode) => {
          const plan = planProductImport(parsed, products, categories, mode);
          return {
            totalValid: parsed.length,
            toCreateCount: plan.toCreate.length,
            toUpdateCount: plan.toUpdate.length,
            skippedCount: plan.skippedCount,
            newCategoryNames: plan.newCategoryNames,
            previewColumns: ['اسم المنتج', 'الفئة', 'نوع المقاس', 'المقاس', 'قطاعي', 'جملة'],
            previewRows: parsed.map((r) => [
              r.name,
              r.categoryName,
              UNIT_TYPE_ARABIC_LABEL[r.unitType],
              r.unitType === 'cm' && r.widthCm && r.heightCm
                ? `${r.widthCm}×${r.heightCm} سم`
                : r.defaultSize || '—',
              r.retailPrice,
              r.wholesalePrice,
            ]),
          };
        }}
        onConfirmImport={(parsed, mode) => importProducts(parsed, mode)}
      />
    </div>
  );
};
