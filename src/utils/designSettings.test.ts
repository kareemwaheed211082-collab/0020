import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDynamicPrintPageCss,
  DEFAULT_APP_LAYOUT,
  DEFAULT_INVOICE_STUDIO,
  getMaxPrintableHeightPx,
  getPaperDimensionsMm,
  normalizeAppLayoutConfig,
  normalizeInvoiceStudioConfig,
  PAPER_SIZES,
} from './designSettings';
import { computeDailyStatusSummary, hasDayChanged } from './calculations';
import type { Transaction } from '../types';

test('getPaperDimensionsMm handles standard international sizes, landscape orientation, and thermal rolls', () => {
  assert.deepEqual(getPaperDimensionsMm('A4', 'portrait'), {
    widthMm: 210,
    heightMm: 297,
    isThermal: false,
  });
  assert.deepEqual(getPaperDimensionsMm('A4', 'landscape'), {
    widthMm: 297,
    heightMm: 210,
    isThermal: false,
  });
  assert.deepEqual(getPaperDimensionsMm('A5', 'portrait'), {
    widthMm: 148,
    heightMm: 210,
    isThermal: false,
  });
  assert.deepEqual(getPaperDimensionsMm('Thermal80', 'landscape'), {
    widthMm: 80,
    heightMm: 297,
    isThermal: true,
  });
  assert.ok(PAPER_SIZES.Letter && PAPER_SIZES.Legal && PAPER_SIZES.B5 && PAPER_SIZES.A3 && PAPER_SIZES.Thermal58);
});

test('buildDynamicPrintPageCss emits matching @page size, orientation, margin, and max-width', () => {
  const a5Landscape = normalizeInvoiceStudioConfig({
    ...DEFAULT_INVOICE_STUDIO,
    paperSize: 'A5',
    orientation: 'landscape',
    marginMm: 5,
  });
  const css = buildDynamicPrintPageCss(a5Landscape);
  assert.match(css, /size:\s*A5 landscape;/);
  assert.match(css, /margin:\s*5mm;/);
  assert.match(css, /max-width:\s*200mm !important;/);

  const thermal = normalizeInvoiceStudioConfig({
    ...DEFAULT_INVOICE_STUDIO,
    paperSize: 'Thermal58',
    marginMm: 2,
  });
  const thermalCss = buildDynamicPrintPageCss(thermal);
  assert.match(thermalCss, /size:\s*58mm 297mm;/);
  assert.match(thermalCss, /max-width:\s*54mm !important;/);
  assert.ok(getMaxPrintableHeightPx(thermal) >= 3000);
});

test('normalizeInvoiceStudioConfig and normalizeAppLayoutConfig clamp bounds and deduplicate orders', () => {
  const studio = normalizeInvoiceStudioConfig({
    marginMm: 99,
    watermarkOpacity: 0.9,
    customLogoDataUrl: 'javascript:alert(1)',
    totalsRowOrder: ['paid', 'paid', 'total'] as never,
    totalsBoxBg: 'not-a-color',
  });
  assert.equal(studio.marginMm, 20);
  assert.equal(studio.watermarkOpacity, 0.45);
  assert.equal(studio.customLogoDataUrl, '');
  assert.equal(studio.totalsRowOrder[0], 'paid');
  assert.equal(studio.totalsRowOrder[1], 'total');
  assert.equal(studio.totalsRowOrder.length, 6);
  assert.equal(studio.totalsBoxBg, DEFAULT_INVOICE_STUDIO.totalsBoxBg);

  const layout = normalizeAppLayoutConfig({
    navPosition: 'bottom',
    navOrder: ['invoice', 'invoice', 'accounts'] as never,
    cardRadiusPx: 100,
    topBarShortcutOrder: ['save', 'newInvoice'] as never,
  });
  assert.equal(layout.navPosition, 'bottom');
  assert.equal(layout.navOrder[0], 'invoice');
  assert.equal(layout.navOrder[1], 'accounts');
  assert.equal(layout.navOrder.length, DEFAULT_APP_LAYOUT.navOrder.length);
  assert.equal(layout.cardRadiusPx, 28);
  assert.equal(layout.topBarShortcutOrder[0], 'save');
  assert.equal(layout.topBarShortcutOrder[1], 'newInvoice');
});

test('computeDailyStatusSummary strictly resets to 0 on a new calendar day', () => {
  const txs: Transaction[] = [
    {
      id: 'tx-old-1',
      type: 'income',
      category: 'مبيعات',
      amount: 1200,
      description: 'أمس',
      dateStr: '2026-12-19',
    },
    {
      id: 'tx-old-2',
      type: 'expense',
      category: 'مصروف',
      amount: 300,
      description: 'أمس',
      dateStr: '2026-12-19',
    },
  ];
  const yesterday = computeDailyStatusSummary(txs, '2026-12-19');
  assert.equal(yesterday.income, 1200);
  assert.equal(yesterday.expense, 300);
  assert.equal(yesterday.net, 900);
  assert.equal(yesterday.isFreshDay, false);

  const newDay = computeDailyStatusSummary(txs, '2026-12-20');
  assert.equal(newDay.income, 0);
  assert.equal(newDay.expense, 0);
  assert.equal(newDay.net, 0);
  assert.equal(newDay.count, 0);
  assert.equal(newDay.isFreshDay, true);

  assert.equal(hasDayChanged('2026-12-19', '2026-12-20'), true);
  assert.equal(hasDayChanged('2026-12-20', '2026-12-20'), false);
});
