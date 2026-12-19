import React from 'react';
import type {
  CustomerType,
  InvoiceDesignConfig,
  InvoiceItem,
  InvoiceSectionId,
} from '../../types';
import { formatCurrency } from '../../utils/calculations';

export interface InvoicePrintableProps {
  config: InvoiceDesignConfig;
  invoiceNumber: string;
  dateStr: string;
  timeStr: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerType: CustomerType;
  sellerName: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  remaining: number;
  notes: string;
  hasDelivery?: boolean;
  deliveryZoneName?: string;
  deliveryFee?: number;
  courierName?: string;
  courierPhone?: string;
  containerRef?: React.Ref<HTMLDivElement>;
}

export const InvoicePrintable: React.FC<InvoicePrintableProps> = ({
  config,
  invoiceNumber,
  dateStr,
  timeStr,
  customerName,
  customerPhone,
  customerAddress,
  customerType,
  sellerName,
  items,
  subtotal,
  discount,
  total,
  paid,
  remaining,
  notes,
  hasDelivery,
  deliveryZoneName,
  deliveryFee = 0,
  courierName,
  courierPhone,
  containerRef,
}) => {
  const logoAlignClass =
    config.logoPosition === 'center'
      ? 'flex-col items-center text-center'
      : config.logoPosition === 'left'
      ? 'flex-row-reverse items-center justify-between text-right'
      : 'flex-row items-center justify-between text-right';

  const renderSection = (sectionId: InvoiceSectionId) => {
    switch (sectionId) {
      case 'header':
        return (
          <div
            key="header"
            className="kp-inv-header rounded-xl p-5"
            style={{
              backgroundColor: config.headerBg,
              color: config.headerTextColor,
            }}
          >
            <div className={`flex gap-4 ${logoAlignClass}`}>
              <div
                className={`flex items-center gap-3.5 ${
                  config.logoPosition === 'center' ? 'flex-col' : ''
                }`}
              >
                {config.showLogo && (
                  <img
                    src="/assets/aistudio/1_-_Copy_062fced5.jpg"
                    alt="شعار مطبعة كريم"
                    referrerPolicy="no-referrer"
                    crossOrigin="anonymous"
                    className="rounded-xl object-cover shadow-sm"
                    style={{
                      width: `${config.logoSize}px`,
                      height: `${config.logoSize}px`,
                    }}
                  />
                )}
                <div>
                  <h2 className="text-2xl font-extrabold leading-tight">
                    {config.shopTitle || 'مطبعة كريم'}
                  </h2>
                  <p className="mt-0.5 text-xs opacity-90">
                    {config.shopSubtitle}
                  </p>
                  {(config.shopPhone || config.shopAddress) && (
                    <p className="mt-1 text-[11px] opacity-85">
                      {[config.shopAddress, config.shopPhone].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <div
                className={`shrink-0 ${
                  config.logoPosition === 'center' ? 'mt-2 text-center' : 'text-left'
                }`}
              >
                <div className="text-[11px] font-semibold opacity-85">فاتورة مبيعات</div>
                <div className="kp-tabular text-lg font-extrabold">{invoiceNumber}</div>
                <div className="kp-tabular mt-0.5 text-[11px] opacity-90">
                  {dateStr} · {timeStr}
                </div>
              </div>
            </div>
          </div>
        );

      case 'customer':
        return (
          <div
            key="customer"
            className="kp-inv-customer grid grid-cols-2 gap-3 rounded-xl border p-4 text-xs sm:grid-cols-4"
            style={{
              borderColor: config.tableBorderColor,
              color: config.bodyTextColor,
            }}
          >
            <div>
              <div className="opacity-65 font-semibold">اسم العميل</div>
              <div className="mt-0.5 font-bold text-sm">
                {customerName || 'عميل نقدي'}
              </div>
              <div className="mt-0.5 text-[11px] opacity-75">
                {customerType === 'wholesale' ? 'عميل جملة' : 'عميل قطاعي'}
              </div>
            </div>

            {config.showCustomerPhone && (
              <div>
                <div className="opacity-65 font-semibold">رقم العميل</div>
                <div className="kp-tabular mt-0.5 font-bold" dir="ltr">
                  {customerPhone || '—'}
                </div>
              </div>
            )}

            {config.showCustomerAddress && (
              <div>
                <div className="opacity-65 font-semibold">عنوان العميل</div>
                <div className="mt-0.5 font-semibold">{customerAddress || '—'}</div>
              </div>
            )}

            {config.showSeller && (
              <div>
                <div className="opacity-65 font-semibold">البائع</div>
                <div className="mt-0.5 font-bold">{sellerName || 'الإدارة'}</div>
              </div>
            )}

            {hasDelivery && (
              <div
                className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs sm:col-span-4"
                style={{ borderColor: config.tableBorderColor }}
              >
                <div>
                  <span className="opacity-65 font-semibold">منطقة التوصيل: </span>
                  <span className="font-bold">{deliveryZoneName || 'توصيل خاص'}</span>
                </div>
                {courierName && (
                  <div>
                    <span className="opacity-65 font-semibold">المندوب: </span>
                    <span className="font-bold">{courierName}</span>
                    {courierPhone && (
                      <span className="kp-tabular mr-1.5 opacity-80" dir="ltr">
                        ({courierPhone})
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );

      case 'items':
        return (
          <div key="items" className="overflow-hidden rounded-xl border" style={{ borderColor: config.tableBorderColor }}>
            <table className="w-full border-collapse text-right" style={{ fontSize: `${config.fontSizePx}px`, color: config.bodyTextColor }}>
              <thead>
                <tr style={{ backgroundColor: config.tableHeaderBg }}>
                  <th className="border-b px-2.5 py-2.5 text-xs font-extrabold" style={{ borderColor: config.tableBorderColor }}>#</th>
                  <th className="border-b px-2.5 py-2.5 text-xs font-extrabold" style={{ borderColor: config.tableBorderColor }}>اسم المنتج / الصنف</th>
                  <th className="border-b px-2.5 py-2.5 text-xs font-extrabold" style={{ borderColor: config.tableBorderColor }}>المقاس</th>
                  <th className="border-b px-2.5 py-2.5 text-xs font-extrabold text-center" style={{ borderColor: config.tableBorderColor }}>سعر القطعة</th>
                  <th className="border-b px-2.5 py-2.5 text-xs font-extrabold text-center" style={{ borderColor: config.tableBorderColor }}>الكمية</th>
                  <th className="border-b px-2.5 py-2.5 text-xs font-extrabold text-left" style={{ borderColor: config.tableBorderColor }}>السعر</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-xs opacity-60">
                      لم يتم إضافة أصناف بعد
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom:
                          idx < items.length - 1
                            ? `1px solid ${config.tableBorderColor}`
                            : 'none',
                      }}
                    >
                      <td className="kp-tabular px-2.5 py-2.5 text-xs opacity-70">{idx + 1}</td>
                      <td className="px-2.5 py-2.5 font-bold">{item.name || '—'}</td>
                      <td className="px-2.5 py-2.5 text-xs opacity-80 whitespace-nowrap">{item.size || '—'}</td>
                      <td className="kp-tabular px-2.5 py-2.5 text-center font-semibold whitespace-nowrap">
                        {formatCurrency(Number(item.unitPrice) || 0)}
                      </td>
                      <td className="kp-tabular px-2.5 py-2.5 text-center font-semibold whitespace-nowrap">
                        {item.quantity}
                      </td>
                      <td className="kp-tabular px-2.5 py-2.5 text-left font-bold whitespace-nowrap">
                        {formatCurrency(
                          (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0)
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );

      case 'totals':
        return (
          <div key="totals" className="kp-inv-totals flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex-1">
              {config.showNotes && notes && (
                <div
                  className="rounded-xl border p-3 text-xs"
                  style={{ borderColor: config.tableBorderColor, color: config.bodyTextColor }}
                >
                  <div className="font-bold opacity-75">ملاحظات:</div>
                  <div className="mt-1 whitespace-pre-wrap">{notes}</div>
                </div>
              )}
            </div>

            <div
              className="kp-inv-totals-box w-full space-y-2 rounded-xl border p-4 sm:w-72"
              style={{ borderColor: config.tableBorderColor, color: config.bodyTextColor }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-75">المجموع الفرعي</span>
                <span className="kp-tabular font-semibold whitespace-nowrap">{formatCurrency(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex items-center justify-between text-xs text-rose-700">
                  <span>الخصم</span>
                  <span className="kp-tabular font-semibold whitespace-nowrap">
                    <span dir="ltr">-{discount.toLocaleString('en-US')}</span> ج.م
                  </span>
                </div>
              )}
              {hasDelivery && deliveryFee > 0 && (
                <div className="flex items-center justify-between text-xs">
                  <span className="opacity-80">
                    رسوم التوصيل{deliveryZoneName ? ` (${deliveryZoneName})` : ''}
                  </span>
                  <span className="kp-tabular font-bold whitespace-nowrap">
                    {formatCurrency(deliveryFee)}
                  </span>
                </div>
              )}
              <div
                className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-extrabold text-white"
                style={{ backgroundColor: config.accentColor }}
              >
                <span>إجمالي الحساب</span>
                <span className="kp-tabular whitespace-nowrap">{formatCurrency(total)}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-75">المدفوع</span>
                <span className="kp-tabular font-bold text-emerald-700 whitespace-nowrap">
                  {formatCurrency(paid)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t pt-2 text-xs font-bold" style={{ borderColor: config.tableBorderColor }}>
                <span>{remaining > 0 ? 'المتبقي (مديونية)' : 'الحالة'}</span>
                <span className={`kp-tabular whitespace-nowrap ${remaining > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {remaining > 0 ? formatCurrency(remaining) : 'مدفوعة بالكامل'}
                </span>
              </div>
            </div>
          </div>
        );

      case 'footer':
        return (
          <div
            key="footer"
            className="kp-inv-footer border-t pt-4 text-xs"
            style={{ borderColor: config.tableBorderColor, color: config.bodyTextColor }}
          >
            {config.showSignature && (
              <div className="kp-inv-sig mb-4 grid grid-cols-2 gap-8 text-center">
                <div>
                  <div className="font-semibold opacity-70">توقيع المستلم</div>
                  <div className="kp-inv-sig-line mx-auto mt-6 w-36 border-b border-dashed" style={{ borderColor: config.tableBorderColor }} />
                </div>
                <div>
                  <div className="font-semibold opacity-70">ختم {config.shopTitle || 'مطبعة كريم'}</div>
                  <div className="kp-inv-sig-line mx-auto mt-6 w-36 border-b border-dashed" style={{ borderColor: config.tableBorderColor }} />
                </div>
              </div>
            )}
            <p className="text-center text-[11px] opacity-75">{config.footerNote}</p>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div
      id="printable-invoice"
      ref={containerRef}
      dir="rtl"
      className="mx-auto w-full rounded-2xl border border-slate-200 shadow-sm print:rounded-none print:border-none print:bg-white print:shadow-none"
      style={{
        backgroundColor: config.pageBgColor,
        color: config.bodyTextColor,
        padding: `${config.paddingMm}mm`,
        fontSize: `${config.fontSizePx}px`,
      }}
    >
      <div className="kp-inv-stack space-y-4">
        {config.sectionOrder.map((sec) => renderSection(sec))}
      </div>
    </div>
  );
};
