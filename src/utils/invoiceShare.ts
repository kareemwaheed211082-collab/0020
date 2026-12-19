import { toBlob } from 'html-to-image';
import {
  buildWhatsAppInvoiceMessage,
  formatPhoneForWhatsApp,
} from './calculations';

export interface ShareInvoiceOptions {
  element: HTMLElement;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  dateStr?: string;
  deliveryFee?: number;
  total: number;
  paid: number;
  remaining: number;
  customMessage?: string;
}

export interface ShareInvoiceResult {
  status: 'shared_native' | 'copied_and_opened' | 'downloaded_and_opened' | 'error';
  message: string;
}

export async function shareInvoiceOnWhatsApp(
  opts: ShareInvoiceOptions
): Promise<ShareInvoiceResult> {
  const {
    element,
    invoiceNumber,
    customerName,
    customerPhone,
    customerAddress,
    dateStr,
    deliveryFee,
    total,
    paid,
    remaining,
    customMessage,
  } = opts;

  const text =
    typeof customMessage === 'string' && customMessage.trim().length > 0
      ? customMessage.trim()
      : buildWhatsAppInvoiceMessage(undefined, {
          invoiceNumber,
          customerName,
          customerPhone,
          customerAddress,
          dateStr,
          deliveryFee,
          total,
          paid,
          remaining,
        });
  const waPhone = formatPhoneForWhatsApp(customerPhone);
  const waUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  let blob: Blob | null = null;
  try {
    blob = await toBlob(element, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      skipFonts: false,
    });
  } catch {
    // Retry without skipFonts disabled if external font CORS interferes
    try {
      blob = await toBlob(element, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: true,
      });
    } catch {
      blob = null;
    }
  }

  if (!blob) {
    // Still open WhatsApp with full text summary
    const anchor = document.createElement('a');
    anchor.href = waUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
    return {
      status: 'error',
      message: 'تم فتح واتساب بنص الفاتورة، تعذر التقاط صورة الفاتورة تلقائياً.',
    };
  }

  const fileName = `invoice-${invoiceNumber}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  // 1) Try native Web Share API with image file (best experience on phones!)
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        files: [file],
        title: `فاتورة مطبعة كريم ${invoiceNumber}`,
        text,
      });
      return {
        status: 'shared_native',
        message: 'تم مشاركة صورة الفاتورة بنجاح عبر التطبيق المختار.',
      };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { status: 'error', message: 'تم إلغاء المشاركة.' };
    }
  }

  // 2) Copy image directly to clipboard so user can press Ctrl+V / Paste in WhatsApp immediately
  let copied = false;
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof ClipboardItem !== 'undefined'
    ) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copied = true;
    }
  } catch {
    copied = false;
  }

  // 3) If clipboard image copy wasn't allowed, download PNG automatically
  if (!copied) {
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
  }

  // 4) Open WhatsApp chat link directly to the registered customer phone
  const waAnchor = document.createElement('a');
  waAnchor.href = waUrl;
  waAnchor.target = '_blank';
  waAnchor.rel = 'noopener noreferrer';
  document.body.appendChild(waAnchor);
  waAnchor.click();
  waAnchor.remove();

  return copied
    ? {
        status: 'copied_and_opened',
        message: 'تم نسخ صورة الفاتورة وفتح واتساب العميل — اضغط لصق (Ctrl+V) ثم إرسال.',
      }
    : {
        status: 'downloaded_and_opened',
        message: 'تم تحميل صورة الفاتورة وفتح واتساب العميل — أرفق الصورة واضغط إرسال.',
      };
}

export async function downloadInvoiceAsPng(
  element: HTMLElement,
  invoiceNumber: string
): Promise<boolean> {
  try {
    const blob = await toBlob(element, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      skipFonts: true,
    });
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kareem-print-${invoiceNumber}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    return true;
  } catch {
    return false;
  }
}
