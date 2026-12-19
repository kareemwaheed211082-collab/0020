import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePhone,
  parseCustomerRows,
  parseProductRows,
  parseZoneRows,
  planCustomerImport,
  planProductImport,
  planZoneImport,
} from './excelParsers';
import type { Category, Customer, DeliveryZone, Product } from '../types';

test('parseZoneRows handles Arabic headers, Arabic-Indic digits, and invalid rows', () => {
  const { rows, errors } = parseZoneRows([
    { 'اسم المنطقة': 'مدينة نصر', 'سعر التوصيل': '٥٥', 'ملاحظات': 'نفس اليوم' },
    { 'اسم المنطقه': 'التجمع الخامس', 'سعر التوصيل (ج.م)': 80 },
    { 'اسم المنطقة': '', 'سعر التوصيل': 40 },
    { 'اسم المنطقة': 'مصر الجديدة', 'سعر التوصيل': -10 },
    { 'اسم المنطقة': '', 'سعر التوصيل': '' }, // empty row ignored silently
  ]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'مدينة نصر');
  assert.equal(rows[0].price, 55);
  assert.equal(rows[0].notes, 'نفس اليوم');
  assert.equal(rows[1].name, 'التجمع الخامس');
  assert.equal(rows[1].price, 80);

  assert.equal(errors.length, 2);
  assert.equal(errors[0].rowNumber, 4);
  assert.equal(errors[1].rowNumber, 5);
});

test('planZoneImport distinguishes upsert vs skip and matches Arabic spelling variants', () => {
  const existing: DeliveryZone[] = [
    { id: 'z1', name: 'مدينة نصر', price: 40, notes: 'قديم' },
  ];
  const parsed = [
    { rowNumber: 2, name: 'مدينه نصر', price: 60, notes: '' },
    { rowNumber: 3, name: 'المعادي', price: 50, notes: 'سريع' },
    { rowNumber: 4, name: 'المعادي', price: 70, notes: 'مكرر بالملف' },
  ];

  const upsert = planZoneImport(parsed, existing, 'upsert');
  assert.equal(upsert.toCreate.length, 1);
  assert.equal(upsert.toCreate[0].name, 'المعادي');
  assert.equal(upsert.toUpdate.length, 1);
  assert.equal(upsert.toUpdate[0].id, 'z1');
  assert.equal(upsert.toUpdate[0].patch.price, 60);
  assert.equal(upsert.toUpdate[0].patch.notes, 'قديم'); // preserved when blank
  assert.equal(upsert.skippedCount, 1);

  const skip = planZoneImport(parsed, existing, 'skip');
  assert.equal(skip.toCreate.length, 1);
  assert.equal(skip.toUpdate.length, 0);
  assert.equal(skip.skippedCount, 2);
});

test('normalizePhone restores stripped Egyptian mobile leading zero', () => {
  assert.equal(normalizePhone(1012345678), '01012345678');
  assert.equal(normalizePhone('٠١١٩٨٧٦٥٤٣٢'), '01198765432');
  assert.equal(normalizePhone('01234567890.0'), '01234567890');
});

test('parseCustomerRows and planCustomerImport preserve invoiceCount and totalSpent on update', () => {
  const { rows, errors } = parseCustomerRows([
    { 'اسم العميل': 'أحمد علي', 'رقم الهاتف': 1012345678, 'العنوان': 'المعادي', 'النوع': 'جملة', 'المديونية': 250 },
    { 'اسم العميل': 'سارة محمد', 'رقم الهاتف': '01111111111', 'النوع': 'قطاعي', 'المديونية': '٠' },
    { 'اسم العميل': '', 'رقم الهاتف': '01000000000' },
  ]);

  assert.equal(errors.length, 1);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].phone, '01012345678');
  assert.equal(rows[0].type, 'wholesale');
  assert.equal(rows[1].type, 'retail');
  assert.equal(rows[1].debt, 0);

  const existing: Customer[] = [
    {
      id: 'c1',
      name: 'احمد علي',
      phone: '01012345678',
      address: 'قديم',
      type: 'retail',
      invoiceCount: 7,
      debt: 100,
      totalSpent: 5400,
    },
  ];
  const plan = planCustomerImport(rows, existing, 'upsert');
  assert.equal(plan.toUpdate.length, 1);
  assert.equal(plan.toUpdate[0].id, 'c1');
  assert.equal(plan.toUpdate[0].patch.type, 'wholesale');
  assert.equal('invoiceCount' in plan.toUpdate[0].patch, false);
  assert.equal('totalSpent' in plan.toUpdate[0].patch, false);
  assert.equal(plan.toCreate.length, 1);
  assert.equal(plan.toCreate[0].name, 'سارة محمد');
});

test('parseProductRows parses cm dimensions, paper sizes, unit aliases, and detects new categories', () => {
  const { rows, errors } = parseProductRows([
    {
      'اسم المنتج': 'تابلوه كانفاس',
      'الفئة': 'تابلوهات',
      'نوع المقاس': 'مقاس بالسم',
      'المقاس الافتراضي': '60×90 سم',
      'سعر القطاعي': 450,
      'سعر الجملة': 380,
    },
    {
      'اسم المنتج': 'كارت شخصي',
      'الفئة': 'مطبوعات ورقية',
      'نوع المقاس': 'قطعة',
      'سعر القطاعي': 120,
      // wholesale omitted -> defaults to retail
    },
    {
      'اسم المنتج': 'بوستر A3',
      'الفئة': 'مطبوعات ورقية',
      'نوع المقاس': 'ورق',
      'المقاس الافتراضي': 'A3',
      'سعر القطاعي': 35,
      'سعر الجملة': 25,
    },
  ]);

  assert.equal(errors.length, 0);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].unitType, 'cm');
  assert.equal(rows[0].widthCm, 60);
  assert.equal(rows[0].heightCm, 90);
  assert.equal(rows[1].wholesalePrice, 120);
  assert.equal(rows[2].unitType, 'paper');

  const existingCats: Category[] = [{ id: 'cat-1', name: 'تابلوهات' }];
  const existingProds: Product[] = [
    {
      id: 'p-1',
      name: 'بوستر A3',
      categoryId: 'cat-1',
      unitType: 'paper',
      defaultSize: 'A3',
      retailPrice: 30,
      wholesalePrice: 20,
    },
  ];
  const plan = planProductImport(rows, existingProds, existingCats, 'upsert');
  assert.deepEqual(plan.newCategoryNames, ['مطبوعات ورقية']);
  assert.equal(plan.toCreate.length, 2);
  assert.equal(plan.toUpdate.length, 1);
  assert.equal(plan.toUpdate[0].id, 'p-1');
  assert.equal(plan.toUpdate[0].patch.retailPrice, 35);
});
