import QRCode from 'qrcode';
import type { OrderDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr } from '@/lib/money';
import { buildBillShareText, buildWaMeUrl } from '@/lib/whatsapp/adapter';

export type SharePhotoOutcome =
  | 'shared'
  | 'copied_and_opened'
  | 'copied_only'
  | 'downloaded_and_opened'
  | 'downloaded_only'
  | 'cancelled';

function getCanvasFontFamily(): string {
  if (typeof window !== 'undefined' && document.body) {
    const bodyFont = window.getComputedStyle(document.body).fontFamily;
    if (bodyFont && bodyFont.trim().length > 0) {
      return bodyFont;
    }
  }
  return 'Inter, "Noto Sans Devanagari", system-ui, sans-serif';
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const rawParagraph of String(text || '').split('\n')) {
    const trimmed = rawParagraph.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          // Break unusually long single tokens (e.g. long URLs or IDs)
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Renders a crisp high-DPI PNG image of a customer bill receipt directly in the browser.
 */
export async function renderReceiptPngBlob(order: OrderDto, t: Translations): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Receipt image generation is only supported in the browser');
  }

  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 400))]);
  }

  const qrPayload = `QDC|${order.billNumber}|${order.totalPaise}|${order.dueDate}`;
  let qrImg: HTMLImageElement | null = null;
  try {
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 144,
      margin: 1,
      errorCorrectionLevel: 'M'
    });
    qrImg = await loadImage(qrDataUrl);
  } catch {
    qrImg = null;
  }

  const W = 440;
  const PAD = 22;
  const INNER_W = W - PAD * 2;
  const fontFamily = getCanvasFontFamily();

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = W;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Canvas 2D context unavailable');

  // Pre-compute wrapped text blocks to determine exact card height
  mctx.font = `700 20px ${fontFamily}`;
  const shopNameLines = wrapText(mctx, order.shopSnap.name, INNER_W);

  mctx.font = `400 12.5px ${fontFamily}`;
  const addressLines = order.shopSnap.address
    ? wrapText(mctx, order.shopSnap.address, INNER_W)
    : [];
  const phoneLine = order.shopSnap.phone ? `Ph: ${order.shopSnap.phone}` : '';
  const gstinLine = order.shopSnap.gstin ? `GSTIN: ${order.shopSnap.gstin}` : '';

  const headerTextH =
    18 +
    shopNameLines.length * 25 +
    (addressLines.length > 0 ? 4 + addressLines.length * 17 : 0) +
    (phoneLine ? 17 : 0) +
    (gstinLine ? 17 : 0) +
    16;

  mctx.font = `600 14px ${fontFamily}`;
  const itemLayouts = order.lines.map((l) => {
    const amountText = formatInr(l.lineTotalPaise);
    const amtW = mctx.measureText(amountText).width + 14;
    const nameLines = wrapText(mctx, l.garmentName, INNER_W - amtW);
    const subText = `${l.serviceName} · ${l.qty} × ${formatInr(l.ratePaise)}`;
    return {
      line: l,
      amountText,
      nameLines: nameLines.length > 0 ? nameLines : [l.garmentName],
      subText,
      height: Math.max(1, nameLines.length) * 19 + 18 + 12
    };
  });

  const summaryRows: Array<{ label: string; value: string; muted?: boolean }> = [];
  const hasBreak = order.expressSurchargePaise > 0 || order.discountPaise > 0 || order.gstPaise > 0;
  if (hasBreak) {
    summaryRows.push({ label: t.subtotal, value: formatInr(order.subtotalPaise), muted: true });
    if (order.expressSurchargePaise > 0) {
      summaryRows.push({
        label: t.express,
        value: `+${formatInr(order.expressSurchargePaise)}`,
        muted: true
      });
    }
    if (order.discountPaise > 0) {
      summaryRows.push({
        label: t.discount,
        value: `−${formatInr(order.discountPaise)}`,
        muted: true
      });
    }
    if (order.gstPaise > 0) {
      summaryRows.push({
        label: `GST ${Math.round(order.gstRateBps / 100)}%`,
        value: `+${formatInr(order.gstPaise)}`,
        muted: true
      });
    }
  }

  mctx.font = `500 12px ${fontFamily}`;
  const footerMaxW = qrImg ? INNER_W - 88 : INNER_W;
  const footerLines = order.shopSnap.footer
    ? wrapText(mctx, order.shopSnap.footer, footerMaxW)
    : [];

  const metaH = 76;
  const itemsH = itemLayouts.reduce((sum, item) => sum + item.height, 0);
  const summaryH = summaryRows.length > 0 ? 10 + summaryRows.length * 22 : 0;
  const totalH = 44;
  const payBadgeH = 38;
  const footerH = Math.max(qrImg ? 78 : 0, footerLines.length * 16 + 16);
  const totalHeight = headerTextH + metaH + itemsH + summaryH + totalH + payBadgeH + footerH + 28;

  const SCALE = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = totalHeight * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.scale(SCALE, SCALE);

  // Background card
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, totalHeight);

  // Header band (#0A0C0E)
  ctx.fillStyle = '#0A0C0E';
  ctx.fillRect(0, 0, W, headerTextH);

  let y = 20;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 20px ${fontFamily}`;
  for (const line of shopNameLines) {
    ctx.fillText(line, W / 2, y);
    y += 25;
  }

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `400 12.5px ${fontFamily}`;
  if (addressLines.length > 0) {
    y += 4;
    for (const line of addressLines) {
      ctx.fillText(line, W / 2, y);
      y += 17;
    }
  }
  if (phoneLine) {
    ctx.fillText(phoneLine, W / 2, y);
    y += 17;
  }
  if (gstinLine) {
    ctx.fillText(gstinLine, W / 2, y);
    y += 17;
  }

  // Bill meta block
  y = headerTextH + 14;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F232E';
  ctx.font = `700 15px ${fontFamily}`;
  ctx.fillText(`Bill ${order.billNumber}`, PAD, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = `500 12.5px ${fontFamily}`;
  ctx.fillText(order.createdNice, W - PAD, y + 2);

  y += 24;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F232E';
  ctx.font = `600 13.5px ${fontFamily}`;
  const custText = `${order.customerName}${order.customerPhone ? ` · ${order.customerPhone}` : ''}`;
  ctx.fillText(custText, PAD, y, INNER_W);

  y += 22;
  ctx.fillStyle = '#DCFCE7';
  const readyLabel = `${t.readyBy}: ${order.dueNice}`;
  ctx.font = `600 12.5px ${fontFamily}`;
  const readyW = Math.min(INNER_W, ctx.measureText(readyLabel).width + 20);
  drawRoundedRect(ctx, PAD, y, readyW, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#15803D';
  ctx.fillText(readyLabel, PAD + 10, y + 5);

  y = headerTextH + metaH;

  // Dashed divider
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(W - PAD, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 12;

  // Line items
  for (const item of itemLayouts) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F232E';
    ctx.font = `600 14px ${fontFamily}`;
    ctx.fillText(item.amountText, W - PAD, y);

    ctx.textAlign = 'left';
    let ly = y;
    for (const nl of item.nameLines) {
      ctx.fillText(nl, PAD, ly);
      ly += 19;
    }

    ctx.fillStyle = '#64748B';
    ctx.font = `400 12px ${fontFamily}`;
    ctx.fillText(item.subText, PAD, ly, INNER_W);

    y += item.height - 6;
    ctx.strokeStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(W - PAD, y);
    ctx.stroke();
    y += 6;
  }

  // Breakdown rows
  if (summaryRows.length > 0) {
    y += 6;
    ctx.font = `500 13px ${fontFamily}`;
    for (const row of summaryRows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.fillText(row.label, PAD, y);
      ctx.textAlign = 'right';
      ctx.fillText(row.value, W - PAD, y);
      y += 22;
    }
  }

  // Grand total strip
  y += 6;
  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, PAD, y, INNER_W, 38, 8);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F232E';
  ctx.font = `700 16px ${fontFamily}`;
  ctx.fillText(t.total, PAD + 12, y + 10);

  ctx.textAlign = 'right';
  ctx.fillText(formatInr(order.totalPaise), W - PAD - 12, y + 10);
  y += 46;

  // Payment status
  const paymentSummary = (() => {
    if (order.paymentStatus === 'paid') {
      const modeKey = (order.lastPaymentMode || 'Cash').toLowerCase() as 'cash' | 'upi' | 'card';
      return `${t.paid} · ${t[modeKey] || order.lastPaymentMode || ''}`;
    }
    if (order.paymentStatus === 'partial') {
      return `${t.partial} · ${formatInr(order.paidPaise)} / ${formatInr(order.totalPaise)}`;
    }
    return t.postpaidNote;
  })();

  ctx.textAlign = 'center';
  ctx.fillStyle = order.paymentStatus === 'paid' ? '#15803D' : '#B45309';
  ctx.font = `600 12.5px ${fontFamily}`;
  ctx.fillText(paymentSummary, W / 2, y + 4);
  y += 30;

  // Footer + QR
  if (qrImg || footerLines.length > 0) {
    ctx.strokeStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(W - PAD, y);
    ctx.stroke();
    y += 12;

    if (qrImg) {
      ctx.drawImage(qrImg, W - PAD - 72, y, 72, 72);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = `400 11.5px ${fontFamily}`;
    let fy = y + 4;
    for (const fl of footerLines) {
      ctx.fillText(fl, PAD, fy);
      fy += 16;
    }
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export receipt PNG'));
      },
      'image/png',
      1
    );
  });
}

function getReceiptFilename(order: OrderDto): string {
  const safeBill = order.billNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `Bill-${safeBill}.png`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadReceiptPng(order: OrderDto, t: Translations): Promise<void> {
  const blob = await renderReceiptPngBlob(order, t);
  triggerBlobDownload(blob, getReceiptFilename(order));
}

function buildDirectWaChatUrl(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    return `https://wa.me/91${digits.slice(-10)}`;
  }
  return 'https://wa.me/';
}

/**
 * Renders an offscreen/visible DOM node (such as CustomerBill) cleanly onto a 2x PNG Blob
 * using its live computed layout, borders, backgrounds, and loaded webfonts without canvas taint.
 */
export async function renderElementToPngBlob(rootEl: HTMLElement): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Image generation is only supported in the browser');
  }

  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 500))]);
  }

  const rootRect = rootEl.getBoundingClientRect();
  const W = Math.max(1, Math.round(rootRect.width));
  const H = Math.max(1, Math.round(rootRect.height));
  const SCALE = 2;

  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const elements: HTMLElement[] = [rootEl];
  const elWalker = document.createTreeWalker(rootEl, NodeFilter.SHOW_ELEMENT);
  let cur = elWalker.nextNode();
  while (cur) {
    elements.push(cur as HTMLElement);
    cur = elWalker.nextNode();
  }

  for (const el of elements) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const x = r.left - rootRect.left;
    const y = r.top - rootRect.top;
    const cs = window.getComputedStyle(el);

    if (
      cs.backgroundColor &&
      cs.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
      cs.backgroundColor !== 'transparent'
    ) {
      ctx.fillStyle = cs.backgroundColor;
      ctx.fillRect(x, y, r.width, r.height);
    }

    const drawSide = (
      wPx: string,
      style: string,
      color: string,
      x1: number,
      y1: number,
      x2: number,
      y2: number
    ) => {
      const bw = parseFloat(wPx);
      if (bw > 0 && style !== 'none') {
        ctx.strokeStyle = color;
        ctx.lineWidth = bw;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    };

    drawSide(
      cs.borderTopWidth,
      cs.borderTopStyle,
      cs.borderTopColor,
      x,
      y + parseFloat(cs.borderTopWidth) / 2,
      x + r.width,
      y + parseFloat(cs.borderTopWidth) / 2
    );
    drawSide(
      cs.borderBottomWidth,
      cs.borderBottomStyle,
      cs.borderBottomColor,
      x,
      y + r.height - parseFloat(cs.borderBottomWidth) / 2,
      x + r.width,
      y + r.height - parseFloat(cs.borderBottomWidth) / 2
    );
    drawSide(
      cs.borderLeftWidth,
      cs.borderLeftStyle,
      cs.borderLeftColor,
      x + parseFloat(cs.borderLeftWidth) / 2,
      y,
      x + parseFloat(cs.borderLeftWidth) / 2,
      y + r.height
    );
    drawSide(
      cs.borderRightWidth,
      cs.borderRightStyle,
      cs.borderRightColor,
      x + r.width - parseFloat(cs.borderRightWidth) / 2,
      y,
      x + r.width - parseFloat(cs.borderRightWidth) / 2,
      y + r.height
    );
  }

  // Draw ordered-list markers ("1.", "2.", ...) explicitly since ::marker is not a DOM Text node
  const olItems = rootEl.querySelectorAll('ol > li');
  olItems.forEach((li, idx) => {
    const r = li.getBoundingClientRect();
    const cs = window.getComputedStyle(li);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = cs.color;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'right';
    ctx.fillText(`${idx + 1}.`, r.left - rootRect.left - 5, r.top - rootRect.top + 1);
  });

  // Draw every rendered line of text using Range geometry so styling & alignment match 1:1
  const textWalker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  let tNode = textWalker.nextNode() as Text | null;
  const range = document.createRange();

  while (tNode) {
    const raw = tNode.textContent || '';
    const parent = tNode.parentElement;
    if (raw.trim() && parent) {
      const cs = window.getComputedStyle(parent);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.fillStyle = cs.color;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';

      let lineStart = 0;
      let prevTop: number | null = null;
      let prevLeft = 0;

      const flushSlice = (start: number, end: number, xPos: number, yPos: number) => {
        const segment = raw.slice(start, end).replace(/\s+/g, ' ');
        if (!segment.trim()) return;
        ctx.fillText(segment, xPos, yPos);
      };

      for (let i = 0; i < raw.length; i++) {
        range.setStart(tNode, i);
        range.setEnd(tNode, i + 1);
        const charRect = range.getBoundingClientRect();
        if (charRect.width === 0 && charRect.height === 0) continue;

        if (prevTop === null) {
          prevTop = charRect.top;
          prevLeft = charRect.left;
          lineStart = i;
        } else if (Math.abs(charRect.top - prevTop) > 4) {
          flushSlice(lineStart, i, prevLeft - rootRect.left, prevTop - rootRect.top);
          prevTop = charRect.top;
          prevLeft = charRect.left;
          lineStart = i;
        }
      }
      if (prevTop !== null && lineStart < raw.length) {
        flushSlice(lineStart, raw.length, prevLeft - rootRect.left, prevTop - rootRect.top);
      }
    }
    tNode = textWalker.nextNode() as Text | null;
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode customer bill PNG'));
    }, 'image/png');
  });
}

async function dispatchWhatsAppPhotoBlob(
  blob: Blob,
  order: OrderDto,
  t: Translations
): Promise<SharePhotoOutcome> {
  const filename = getReceiptFilename(order);
  const file = new File([blob], filename, { type: 'image/png' });
  const isTouchMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // Mobile Android/iOS: open native Share Sheet with the PNG attached so user picks WhatsApp -> customer
  if (
    isTouchMobile &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: `${order.shopSnap.name} · Bill ${order.billNumber}`,
        text: buildBillShareText(order, t)
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard/download + wa.me fallback
    }
  }

  // Desktop (or mobile browsers without file share): copy image to clipboard & open customer's chat
  let copied = false;
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
  ) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    triggerBlobDownload(blob, filename);
  }

  const chatUrl = order.customerPhone
    ? buildDirectWaChatUrl(order.customerPhone)
    : buildWaMeUrl('', buildBillShareText(order, t));
  const openedWin = window.open(chatUrl, '_blank', 'noopener,noreferrer');

  if (copied) {
    return openedWin ? 'copied_and_opened' : 'copied_only';
  }
  return openedWin ? 'downloaded_and_opened' : 'downloaded_only';
}

/**
 * Shares the PNG bill photo directly via the mobile Share Sheet when available,
 * or copies the PNG to clipboard (falling back to PNG download) and opens the customer's
 * WhatsApp chat on desktop/laptop.
 */
export async function shareReceiptPhotoToWhatsApp(
  order: OrderDto,
  t: Translations
): Promise<SharePhotoOutcome> {
  const blob = await renderReceiptPngBlob(order, t);
  return dispatchWhatsAppPhotoBlob(blob, order, t);
}

/**
 * Captures the CustomerBill DOM node (bill + terms) into a PNG and shares it via WhatsApp.
 */
export async function shareCustomerBillToWhatsApp(
  el: HTMLElement,
  order: OrderDto,
  t: Translations,
  onToast?: (msg: string) => void
): Promise<void> {
  try {
    const blob = await renderElementToPngBlob(el);
    const outcome = await dispatchWhatsAppPhotoBlob(blob, order, t);
    const msg = getShareOutcomeMessage(outcome, t);
    if (msg) onToast?.(msg);
  } catch {
    onToast?.('Could not generate bill photo');
  }
}

export function getShareOutcomeMessage(outcome: SharePhotoOutcome, t: Translations): string | null {
  if (outcome === 'copied_and_opened' || outcome === 'copied_only') {
    return t.photoCopiedPaste;
  }
  if (outcome === 'downloaded_and_opened' || outcome === 'downloaded_only') {
    return t.photoSavedAttach;
  }
  return null;
}

export async function handleReceiptPhotoAction(
  action: 'share' | 'download',
  order: OrderDto,
  t: Translations,
  onToast?: (msg: string) => void
): Promise<void> {
  try {
    if (action === 'download') {
      await downloadReceiptPng(order, t);
      onToast?.(t.photoSaved);
      return;
    }
    const outcome = await shareReceiptPhotoToWhatsApp(order, t);
    const msg = getShareOutcomeMessage(outcome, t);
    if (msg) onToast?.(msg);
  } catch {
    onToast?.(
      action === 'download' ? 'Could not save bill photo' : 'Could not generate bill photo'
    );
  }
}
