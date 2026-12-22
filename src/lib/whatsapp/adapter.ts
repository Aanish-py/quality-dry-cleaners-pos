import type { OrderDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr } from '@/lib/money';

export interface WhatsAppMessagePayload {
  phone: string;
  text: string;
}

export interface WhatsAppDispatchResult {
  channel: 'wa_me' | 'cloud_api';
  deepLinkUrl?: string;
  messageId?: string;
}

export interface WhatsAppAdapter {
  readonly kind: 'wa_me' | 'cloud_api';
  prepareMessage(payload: WhatsAppMessagePayload): WhatsAppDispatchResult;
  sendMessage(payload: WhatsAppMessagePayload): Promise<WhatsAppDispatchResult>;
}

export function buildWaMeUrl(phone: string, text: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  const normalized = digits.length >= 10 ? `91${digits.slice(-10)}` : '';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export class WaMeDeepLinkAdapter implements WhatsAppAdapter {
  readonly kind = 'wa_me' as const;

  prepareMessage(payload: WhatsAppMessagePayload): WhatsAppDispatchResult {
    return {
      channel: 'wa_me',
      deepLinkUrl: buildWaMeUrl(payload.phone, payload.text)
    };
  }

  async sendMessage(payload: WhatsAppMessagePayload): Promise<WhatsAppDispatchResult> {
    return this.prepareMessage(payload);
  }
}

/**
 * Pluggable Meta WhatsApp Business Cloud API adapter.
 * Activated when WHATSAPP_CLOUD_TOKEN and WHATSAPP_PHONE_NUMBER_ID are set.
 */
export class WhatsAppCloudApiAdapter implements WhatsAppAdapter {
  readonly kind = 'cloud_api' as const;

  constructor(
    private readonly token: string,
    private readonly phoneNumberId: string
  ) {}

  prepareMessage(payload: WhatsAppMessagePayload): WhatsAppDispatchResult {
    return {
      channel: 'wa_me',
      deepLinkUrl: buildWaMeUrl(payload.phone, payload.text)
    };
  }

  async sendMessage(payload: WhatsAppMessagePayload): Promise<WhatsAppDispatchResult> {
    const digits = String(payload.phone || '').replace(/\D/g, '');
    if (digits.length < 10) {
      throw new Error('Customer phone number is required for WhatsApp Cloud API');
    }
    const to = `91${digits.slice(-10)}`;

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(this.phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'text',
          text: { body: payload.text }
        })
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`WhatsApp Cloud API error (${res.status}): ${errText}`);
    }

    const json = (await res.json()) as { messages?: Array<{ id?: string }> };
    return {
      channel: 'cloud_api',
      messageId: json.messages?.[0]?.id
    };
  }
}

export function getWhatsAppAdapter(): WhatsAppAdapter {
  const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (token && phoneNumberId) {
    return new WhatsAppCloudApiAdapter(token, phoneNumberId);
  }
  return new WaMeDeepLinkAdapter();
}

export function formatReadyTemplate(tpl: string, order: OrderDto, shopName: string): string {
  const amtNum =
    order.totalPaise % 100 === 0
      ? String(Math.trunc(order.totalPaise / 100))
      : (order.totalPaise / 100).toFixed(2);
  return String(tpl || '')
    .replace(/\{name\}/g, () => order.customerName)
    .replace(/\{token\}/g, () => order.billNumber)
    .replace(/\{amt\}/g, () => amtNum)
    .replace(/\{shop\}/g, () => shopName);
}

export function formatUnclaimedReminderText(order: OrderDto, shopName: string): string {
  const balance = formatInr(order.balancePaise);
  return `Reminder from ${shopName}: Your order ${order.billNumber} (due ${order.dueNice}) is awaiting pickup. Balance: ${balance}. Please collect at your convenience.`;
}

export function buildBillShareText(order: OrderDto, t: Translations): string {
  const out: string[] = [];
  out.push(order.shopSnap.name);
  if (order.shopSnap.address) out.push(order.shopSnap.address);
  if (order.shopSnap.gstin) out.push(`GSTIN: ${order.shopSnap.gstin}`);
  out.push(`Bill ${order.billNumber} · ${order.createdNice}`);
  out.push(
    `Customer: ${order.customerName}${order.customerPhone ? ` (${order.customerPhone})` : ''}`
  );
  out.push(`${t.readyBy}: ${order.dueNice}`);
  out.push('');
  for (const l of order.lines) {
    out.push(`${l.garmentName} (${l.serviceName}) x${l.qty} = ${formatInr(l.lineTotalPaise)}`);
  }
  out.push('');
  if (order.expressSurchargePaise > 0 || order.discountPaise > 0 || order.gstPaise > 0) {
    out.push(`${t.subtotal}: ${formatInr(order.subtotalPaise)}`);
    if (order.expressSurchargePaise > 0) {
      out.push(`${t.express}: +${formatInr(order.expressSurchargePaise)}`);
    }
    if (order.discountPaise > 0) {
      out.push(`${t.discount}: -${formatInr(order.discountPaise)}`);
    }
    if (order.gstPaise > 0) {
      out.push(`GST ${Math.round(order.gstRateBps / 100)}%: +${formatInr(order.gstPaise)}`);
    }
  }
  out.push(`Total: ${formatInr(order.totalPaise)}`);
  if (order.paymentStatus === 'paid' && order.lastPaymentMode) {
    const modeKey = order.lastPaymentMode.toLowerCase() as 'cash' | 'upi' | 'card';
    out.push(`${t.paid} (${t[modeKey] || order.lastPaymentMode})`);
  } else if (order.paymentStatus === 'partial') {
    out.push(`${t.partial}: ${formatInr(order.paidPaise)} / ${formatInr(order.totalPaise)}`);
  } else {
    out.push(t.postpaidNote);
  }
  if (order.shopSnap.footer) {
    out.push('');
    out.push(order.shopSnap.footer);
  }
  return out.join('\n');
}
