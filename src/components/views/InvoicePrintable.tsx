import React from 'react';
import {
  FileText,
  MapPin,
  Phone,
  Truck,
  User,
  UserCheck,
} from 'lucide-react';
import type {
  CustomerType,
  InvoiceDesignConfig,
  InvoiceItem,
  InvoiceSectionId,
} from '../../types';
import {
  DEFAULT_INVOICE_STUDIO,
  getPaperDimensionsMm,
  type InvoiceStudioConfig,
  type TotalsRowId,
} from '../../utils/designSettings';
import { formatCurrency } from '../../utils/calculations';

export interface InvoicePrintableProps {
  config: InvoiceDesignConfig;
  studio?: InvoiceStudioConfig;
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

const DEFAULT_LOGO_PATH = '/assets/aistudio/1_-_Copy_062fced5.jpg';

export const InvoicePrintable: React.FC<InvoicePrintableProps> = ({
  config,
  studio = DEFAULT_INVOICE_STUDIO,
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
  const s = studio || DEFAULT_INVOICE_STUDIO;
  const dims = getPaperDimensionsMm(s.paperSize, s.orientation);
  const logoSrc = s.customLogoDataUrl || DEFAULT_LOGO_PATH;
  const fontFamilyCss =
    s.fontFamily === 'system-ui'
      ? "system-ui, -apple-system, 'Cairo', sans-serif"
      : `'${s.fontFamily}', 'Cairo', system-ui, sans-serif`;

  const previewMaxWidthStyle: React.CSSProperties = dims.isThermal
    ? { maxWidth: s.paperSize === 'Thermal58' ? '260px' : '330px' }
    : s.orientation === 'landscape'
    ? { maxWidth: '100%' }
    : s.paperSize === 'A5'
    ? { maxWidth: '490px' }
    : {};

  const logoFlexClass =
    s.metaPosition === 'bottom' || config.logoPosition === 'center'
      ? 'flex-col items-center'
      : config.logoPosition === 'left'
      ? 'flex-row-reverse items-center justify-between'
      : 'flex-row items-center justify-between';

  const headerTextAlignClass =
    s.headerTextAlign === 'center'
      ? 'text-center'
      : s.headerTextAlign === 'left'
      ? 'text-left'
      : 'text-right';

  const custGridColsClass = dims.isThermal
    ? 'grid-cols-1'
    : s.customerColumns === 2
    ? 'grid-cols-2'
    : s.customerColumns === 3
    ? 'grid-cols-2 sm:grid-cols-3'
    : 'grid-cols-2 sm:grid-cols-4';

  const custAlignClass =
    s.customerTextAlign === 'center'
      ? 'text-center'
      : s.customerTextAlign === 'left'
      ? 'text-left'
      : 'text-right';

  const stampAlignClass =
    s.stampPosition === 'right'
      ? 'justify-start'
      : s.stampPosition === 'left'
      ? 'justify-end'
      : 'justify-center';

  const renderTotalsRow = (rowId: TotalsRowId) => {
    const rowPad = s.totalsStyle === 'compact' ? 'py-1 px-2' : 'py-1.5 px-2.5';
    const isTable = s.totalsStyle === 'table';
    const borderBottomStyle: React.CSSProperties = isTable
      ? { borderBottom: `1px solid ${s.totalsBoxBorderColor}` }
      : {};

    switch (rowId) {
      case 'subtotal':
        return (
          <div
            key="subtotal"
            className={`flex items-center justify-between text-xs ${rowPad}`}
            style={borderBottomStyle}
          >
            <span className="opacity-75">المجموع الفرعي</span>
            <span className="kp-tabular whitespace-nowrap font-semibold">
              {formatCurrency(subtotal)}
            </span>
          </div>
        );

      case 'discount':
        if (discount <= 0) return null;
        return (
          <div
            key="discount"
            className={`flex items-center justify-between text-xs ${rowPad}`}
            style={{ color: s.discountTextColor, ...borderBottomStyle }}
          >
            <span>الخصم</span>
            <span className="kp-tabular whitespace-nowrap font-semibold">
              <span dir="ltr">-{discount.toLocaleString('en-US')}</span> ج.م
            </span>
          </div>
        );

      case 'delivery':
        if (!hasDelivery || deliveryFee <= 0) return null;
        return (
          <div
            key="delivery"
            className={`flex items-center justify-between text-xs ${rowPad}`}
            style={borderBottomStyle}
          >
            <span className="opacity-80">
              رسوم التوصيل{deliveryZoneName ? ` (${deliveryZoneName})` : ''}
            </span>
            <span className="kp-tabular whitespace-nowrap font-bold">
              {formatCurrency(deliveryFee)}
            </span>
          </div>
        );

      case 'total':
        return (
          <div
            key="total"
            className={`flex items-center justify-between font-extrabold ${
              s.totalsStyle === 'compact' ? 'px-2.5 py-1.5' : 'px-3 py-2'
            }`}
            style={{
              backgroundColor: config.accentColor,
              color: s.totalTextColor,
              fontSize: `${s.totalFontSizePx}px`,
              borderRadius: isTable ? '0px' : `${Math.max(0, s.borderRadiusPx - 4)}px`,
              ...borderBottomStyle,
            }}
          >
            <span>{s.totalLabel || 'إجمالي الحساب'}</span>
            <span className="kp-tabular whitespace-nowrap">{formatCurrency(total)}</span>
          </div>
        );

      case 'paid':
        return (
          <div
            key="paid"
            className={`flex items-center justify-between text-xs font-bold ${rowPad}`}
            style={{
              backgroundColor: s.paidBgColor !== 'transparent' ? s.paidBgColor : undefined,
              color: s.paidTextColor,
              borderRadius: !isTable && s.paidBgColor !== 'transparent' ? `${Math.max(0, s.borderRadiusPx - 5)}px` : undefined,
              ...borderBottomStyle,
            }}
          >
            <span>{s.paidLabel || 'المدفوع'}</span>
            <span className="kp-tabular whitespace-nowrap">{formatCurrency(paid)}</span>
          </div>
        );

      case 'remaining':
        return (
          <div
            key="remaining"
            className={`flex items-center justify-between border-t text-xs font-bold ${rowPad}`}
            style={{
              borderColor: s.totalsBoxBorderColor,
              backgroundColor: s.remainingBgColor !== 'transparent' ? s.remainingBgColor : undefined,
              color: remaining > 0 ? s.remainingTextColor : s.settledTextColor,
              borderRadius: !isTable && s.remainingBgColor !== 'transparent' ? `${Math.max(0, s.borderRadiusPx - 5)}px` : undefined,
            }}
          >
            <span>{remaining > 0 ? s.remainingLabel || 'المتبقي (مديونية)' : 'الحالة'}</span>
            <span className="kp-tabular whitespace-nowrap">
              {remaining > 0 ? formatCurrency(remaining) : 'مدفوعة بالكامل'}
            </span>
          </div>
        );

      default:
        return null;
    }
  };

  const renderSection = (sectionId: InvoiceSectionId) => {
    switch (sectionId) {
      case 'header':
        return (
          <div key="header" className="space-y-2">
            {s.showBannerImage && s.bannerImageDataUrl && (
              <div
                className="overflow-hidden"
                style={{ borderRadius: `${s.borderRadiusPx}px` }}
              >
                <img
                  src={s.bannerImageDataUrl}
                  alt="صورة ترويسة الفاتورة"
                  referrerPolicy="no-referrer"
                  className="w-full object-cover"
                  style={{ height: `${s.bannerHeightPx}px` }}
                />
              </div>
            )}

            <div
              className="kp-inv-header"
              style={{
                backgroundColor: config.headerBg,
                color: config.headerTextColor,
                borderRadius: `${s.borderRadiusPx}px`,
                padding: dims.isThermal ? '10px' : '18px',
                border:
                  s.headerBorderColor && s.headerBorderColor !== 'transparent'
                    ? `1.5px solid ${s.headerBorderColor}`
                    : undefined,
              }}
            >
              <div
                className={`flex gap-3 ${logoFlexClass} ${
                  s.metaPosition === 'right' ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`flex items-center gap-3 ${
                    config.logoPosition === 'center' || dims.isThermal ? 'flex-col' : ''
                  } ${headerTextAlignClass}`}
                >
                  {config.showLogo && (
                    <img
                      src={logoSrc}
                      alt="شعار المطبعة"
                      referrerPolicy="no-referrer"
                      crossOrigin="anonymous"
                      className="object-cover shadow-sm"
                      style={{
                        width: `${dims.isThermal ? Math.min(config.logoSize, 60) : config.logoSize}px`,
                        height: `${dims.isThermal ? Math.min(config.logoSize, 60) : config.logoSize}px`,
                        borderRadius: `${s.logoRadiusPx}px`,
                      }}
                    />
                  )}
                  <div>
                    <h2
                      className={`font-extrabold leading-tight ${
                        dims.isThermal ? 'text-base' : 'text-2xl'
                      }`}
                    >
                      {config.shopTitle || 'مطبعة كريم'}
                    </h2>
                    {config.shopSubtitle && (
                      <p className="mt-0.5 text-xs opacity-90">{config.shopSubtitle}</p>
                    )}
                    {(config.shopPhone || config.shopAddress) && (
                      <p className="mt-1 text-[11px] opacity-85">
                        {[config.shopAddress, config.shopPhone].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div
                  className={`shrink-0 ${
                    s.metaPosition === 'bottom' || config.logoPosition === 'center' || dims.isThermal
                      ? 'mt-1 text-center'
                      : s.metaPosition === 'right'
                      ? 'text-right'
                      : 'text-left'
                  }`}
                >
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold opacity-90">
                    {s.showInvoiceIcons && (
                      <FileText
                        className="h-3.5 w-3.5"
                        style={{ color: s.headerIconColor }}
                      />
                    )}
                    <span>{s.invoiceTitle || 'فاتورة مبيعات'}</span>
                  </div>
                  <div className="kp-tabular text-lg font-extrabold">{invoiceNumber}</div>
                  <div className="kp-tabular mt-0.5 text-[11px] opacity-90">
                    {dateStr} · {timeStr}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'customer':
        return (
          <div
            key="customer"
            className={`kp-inv-customer grid gap-3 border text-xs ${custGridColsClass} ${custAlignClass}`}
            style={{
              backgroundColor: s.customerBg,
              borderColor: s.customerBorderColor || config.tableBorderColor,
              borderRadius: `${s.borderRadiusPx}px`,
              padding: dims.isThermal ? '8px' : '14px',
              color: s.customerValueColor || config.bodyTextColor,
            }}
          >
            <div>
              <div
                className={`inline-flex items-center gap-1 font-semibold ${
                  s.customerTextAlign === 'center' ? 'justify-center' : ''
                }`}
                style={{ color: s.customerLabelColor }}
              >
                {s.showInvoiceIcons && (
                  <User className="h-3 w-3" style={{ color: s.customerIconColor }} />
                )}
                <span>اسم العميل</span>
              </div>
              <div className="mt-0.5 text-sm font-bold">{customerName || 'عميل نقدي'}</div>
              {s.showCustomerType && (
                <div className="mt-0.5 text-[11px] opacity-75">
                  {customerType === 'wholesale' ? 'عميل جملة' : 'عميل قطاعي'}
                </div>
              )}
            </div>

            {config.showCustomerPhone && (
              <div>
                <div
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: s.customerLabelColor }}
                >
                  {s.showInvoiceIcons && (
                    <Phone className="h-3 w-3" style={{ color: s.customerIconColor }} />
                  )}
                  <span>رقم العميل</span>
                </div>
                <div className="kp-tabular mt-0.5 font-bold" dir="ltr">
                  {customerPhone || '—'}
                </div>
              </div>
            )}

            {config.showCustomerAddress && (
              <div>
                <div
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: s.customerLabelColor }}
                >
                  {s.showInvoiceIcons && (
                    <MapPin className="h-3 w-3" style={{ color: s.customerIconColor }} />
                  )}
                  <span>عنوان العميل</span>
                </div>
                <div className="mt-0.5 font-semibold">{customerAddress || '—'}</div>
              </div>
            )}

            {config.showSeller && (
              <div>
                <div
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: s.customerLabelColor }}
                >
                  {s.showInvoiceIcons && (
                    <UserCheck className="h-3 w-3" style={{ color: s.customerIconColor }} />
                  )}
                  <span>البائع</span>
                </div>
                <div className="mt-0.5 font-bold">{sellerName || 'الإدارة'}</div>
              </div>
            )}

            {s.showDeliveryInfo && hasDelivery && (
              <div
                className="col-span-full flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs"
                style={{ borderColor: s.customerBorderColor || config.tableBorderColor }}
              >
                <div className="inline-flex items-center gap-1">
                  {s.showInvoiceIcons && (
                    <Truck className="h-3.5 w-3.5" style={{ color: s.customerIconColor }} />
                  )}
                  <span style={{ color: s.customerLabelColor }} className="font-semibold">
                    منطقة التوصيل:
                  </span>
                  <span className="font-bold">{deliveryZoneName || 'توصيل خاص'}</span>
                </div>
                {courierName && (
                  <div>
                    <span style={{ color: s.customerLabelColor }} className="font-semibold">
                      المندوب:{' '}
                    </span>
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

      case 'items': {
        const padStyle: React.CSSProperties = {
          padding: `${s.cellPaddingPx}px ${dims.isThermal ? 4 : 9}px`,
        };
        const showIdx = s.showItemIndex && !dims.isThermal;
        const showSize = s.showItemSize && !dims.isThermal;
        const colSpan = 4 + (showIdx ? 1 : 0) + (showSize ? 1 : 0);

        return (
          <div
            key="items"
            className="overflow-hidden border"
            style={{
              borderColor: config.tableBorderColor,
              borderRadius: `${s.borderRadiusPx}px`,
            }}
          >
            <table
              className="w-full border-collapse text-right"
              style={{
                fontSize: `${dims.isThermal ? Math.min(config.fontSizePx, 11) : config.fontSizePx}px`,
                color: config.bodyTextColor,
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: config.tableHeaderBg,
                    color: s.tableHeaderTextColor || config.bodyTextColor,
                  }}
                >
                  {showIdx && (
                    <th
                      className="border-b text-xs font-extrabold"
                      style={{ ...padStyle, borderColor: config.tableBorderColor }}
                    >
                      #
                    </th>
                  )}
                  <th
                    className="border-b text-xs font-extrabold"
                    style={{ ...padStyle, borderColor: config.tableBorderColor }}
                  >
                    الصنف
                  </th>
                  {showSize && (
                    <th
                      className="border-b text-xs font-extrabold"
                      style={{ ...padStyle, borderColor: config.tableBorderColor }}
                    >
                      المقاس
                    </th>
                  )}
                  <th
                    className="border-b text-center text-xs font-extrabold"
                    style={{ ...padStyle, borderColor: config.tableBorderColor }}
                  >
                    السعر
                  </th>
                  <th
                    className="border-b text-center text-xs font-extrabold"
                    style={{ ...padStyle, borderColor: config.tableBorderColor }}
                  >
                    الكمية
                  </th>
                  <th
                    className="border-b text-left text-xs font-extrabold"
                    style={{ ...padStyle, borderColor: config.tableBorderColor }}
                  >
                    الإجمالي
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={colSpan}
                      className="px-3 py-5 text-center text-xs opacity-60"
                    >
                      لم يتم إضافة أصناف بعد
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => (
                    <tr
                      key={item.id}
                      style={{
                        backgroundColor:
                          s.tableStripeEnabled && idx % 2 === 1 ? s.tableStripeBg : undefined,
                        borderBottom:
                          idx < items.length - 1
                            ? `1px solid ${config.tableBorderColor}`
                            : 'none',
                      }}
                    >
                      {showIdx && (
                        <td className="kp-tabular text-xs opacity-70" style={padStyle}>
                          {idx + 1}
                        </td>
                      )}
                      <td className="font-bold" style={padStyle}>
                        <div>{item.name || '—'}</div>
                        {dims.isThermal && s.showItemSize && item.size && (
                          <div className="text-[10px] font-normal opacity-75">{item.size}</div>
                        )}
                      </td>
                      {showSize && (
                        <td className="whitespace-nowrap text-xs opacity-80" style={padStyle}>
                          {item.size || '—'}
                        </td>
                      )}
                      <td
                        className="kp-tabular whitespace-nowrap text-center font-semibold"
                        style={padStyle}
                      >
                        {formatCurrency(Number(item.unitPrice) || 0)}
                      </td>
                      <td
                        className="kp-tabular whitespace-nowrap text-center font-semibold"
                        style={padStyle}
                      >
                        {item.quantity}
                      </td>
                      <td
                        className="kp-tabular whitespace-nowrap text-left font-bold"
                        style={padStyle}
                      >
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
      }

      case 'totals': {
        const isFull = s.totalsPosition === 'full' || dims.isThermal;
        const containerDirClass = isFull
          ? 'flex-col'
          : s.totalsPosition === 'right'
          ? 'sm:flex-row-reverse sm:items-start sm:justify-between'
          : 'sm:flex-row sm:items-start sm:justify-between';

        return (
          <div key="totals" className={`kp-inv-totals flex flex-col gap-3 ${containerDirClass}`}>
            <div className={isFull ? 'w-full' : 'flex-1'}>
              {config.showNotes && notes && (
                <div
                  className="border p-3 text-xs"
                  style={{
                    borderColor: s.totalsBoxBorderColor || config.tableBorderColor,
                    borderRadius: `${s.borderRadiusPx}px`,
                    color: config.bodyTextColor,
                  }}
                >
                  <div className="font-bold opacity-75">ملاحظات:</div>
                  <div className="mt-1 whitespace-pre-wrap">{notes}</div>
                </div>
              )}
            </div>

            <div
              className={`kp-inv-totals-box w-full overflow-hidden border ${
                s.totalsStyle === 'table' ? 'space-y-0 p-0' : 'space-y-1.5 p-3'
              } ${isFull ? '' : 'sm:w-80'}`}
              style={{
                backgroundColor: s.totalsBoxBg,
                borderColor: s.totalsBoxBorderColor || config.tableBorderColor,
                borderRadius: `${s.borderRadiusPx}px`,
                color: config.bodyTextColor,
              }}
            >
              {s.totalsRowOrder.map((rowId) => renderTotalsRow(rowId))}
            </div>
          </div>
        );
      }

      case 'footer':
        return (
          <div
            key="footer"
            className="kp-inv-footer border-t pt-3 text-xs"
            style={{
              backgroundColor: s.footerBg !== 'transparent' ? s.footerBg : undefined,
              borderColor: s.footerBorderColor || config.tableBorderColor,
              color: s.footerTextColor || config.bodyTextColor,
              borderRadius: s.footerBg !== 'transparent' ? `${s.borderRadiusPx}px` : undefined,
              padding: s.footerBg !== 'transparent' ? '12px' : undefined,
            }}
          >
            {s.showStampImage && s.stampImageDataUrl && (
              <div className={`mb-3 flex ${stampAlignClass}`}>
                <img
                  src={s.stampImageDataUrl}
                  alt="ختم وتوقيع المطبعة"
                  referrerPolicy="no-referrer"
                  className="object-contain"
                  style={{
                    maxWidth: `${s.stampSizePx}px`,
                    maxHeight: `${s.stampSizePx}px`,
                  }}
                />
              </div>
            )}

            {config.showSignature && (
              <div className="kp-inv-sig mb-3 grid grid-cols-2 gap-6 text-center">
                <div>
                  <div className="font-semibold opacity-75">توقيع المستلم</div>
                  <div
                    className="kp-inv-sig-line mx-auto mt-6 w-32 border-b border-dashed"
                    style={{ borderColor: s.footerBorderColor || config.tableBorderColor }}
                  />
                </div>
                <div>
                  <div className="font-semibold opacity-75">
                    ختم {config.shopTitle || 'مطبعة كريم'}
                  </div>
                  <div
                    className="kp-inv-sig-line mx-auto mt-6 w-32 border-b border-dashed"
                    style={{ borderColor: s.footerBorderColor || config.tableBorderColor }}
                  />
                </div>
              </div>
            )}

            {s.showFooterNote && config.footerNote && (
              <p
                className={`text-[11px] opacity-80 ${
                  s.footerTextAlign === 'right'
                    ? 'text-right'
                    : s.footerTextAlign === 'left'
                    ? 'text-left'
                    : 'text-center'
                }`}
              >
                {config.footerNote}
              </p>
            )}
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
      className="relative mx-auto w-full overflow-hidden border border-slate-200 shadow-sm print:rounded-none print:border-none print:bg-white print:shadow-none"
      style={{
        ...previewMaxWidthStyle,
        backgroundColor: config.pageBgColor,
        color: config.bodyTextColor,
        borderRadius: `${s.borderRadiusPx}px`,
        padding: `${dims.isThermal ? Math.min(config.paddingMm, 4) : config.paddingMm}mm`,
        fontSize: `${config.fontSizePx}px`,
        fontFamily: fontFamilyCss,
      }}
    >
      {/* Optional Watermark Overlay */}
      {s.showWatermark && s.watermarkDataUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
        >
          <img
            src={s.watermarkDataUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="object-contain"
            style={{
              width: `${s.watermarkSizePct}%`,
              opacity: s.watermarkOpacity,
            }}
          />
        </div>
      )}

      <div className="kp-inv-stack relative z-10 space-y-4">
        {config.sectionOrder.map((sec) => renderSection(sec))}
      </div>
    </div>
  );
};
