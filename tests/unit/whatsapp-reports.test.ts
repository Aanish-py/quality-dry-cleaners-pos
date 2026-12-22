import { describe, expect, it } from 'vitest';
import {
  buildWaMeUrl,
  formatReadyTemplate,
  formatUnclaimedReminderText,
  getWhatsAppAdapter,
  WaMeDeepLinkAdapter
} from '@/lib/whatsapp/adapter';
import { getReportDateRange } from '@/lib/reports';
import type { OrderDto } from '@/types/pos';

const sampleOrder: OrderDto = {
  id: 'ord-1',
  clientUuid: null,
  billNumber: '1047',
  billSeq: 1047,
  customerId: 'cust-1',
  customerName: 'Meera Patil',
  customerPhone: '9822011223',
  shopSnap: {
    name: 'Quality Dry Cleaners',
    phone: '9822000000',
    address: 'Sangli',
    gstin: '',
    footer: ''
  },
  status: 'received',
  dueDate: '2026-12-21',
  dueNice: '21 Dec',
  businessDate: '2026-12-20',
  createdNice: '20 Dec',
  subtotalPaise: 85000,
  express: false,
  expressPct: 0,
  expressSurchargePaise: 0,
  discountPaise: 0,
  gstEnabled: false,
  gstRateBps: 0,
  gstPaise: 0,
  totalPaise: 85000,
  paidPaise: 0,
  balancePaise: 85000,
  paymentStatus: 'unpaid',
  lastPaymentMode: null,
  cancelReason: null,
  cancelledAt: null,
  deliveredAt: null,
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
  lines: [],
  payments: []
};

describe('WhatsApp adapter & report ranges', () => {
  it('formats ready template and unclaimed reminder cleanly', () => {
    const ready = formatReadyTemplate(
      'Hello {name}, {shop} order {token} (₹{amt}) is ready.',
      sampleOrder,
      'Quality Dry Cleaners'
    );
    expect(ready).toBe('Hello Meera Patil, Quality Dry Cleaners order 1047 (₹850) is ready.');

    const reminder = formatUnclaimedReminderText(sampleOrder, 'Quality Dry Cleaners');
    expect(reminder).toContain('1047');
    expect(reminder).toContain('₹850');
  });

  it('uses WaMeDeepLinkAdapter by default and formats Indian 91 links', async () => {
    const adapter = getWhatsAppAdapter();
    expect(adapter).toBeInstanceOf(WaMeDeepLinkAdapter);
    const res = await adapter.sendMessage({ phone: '9822011223', text: 'Ready!' });
    expect(res.channel).toBe('wa_me');
    expect(res.deepLinkUrl).toBe(buildWaMeUrl('9822011223', 'Ready!'));
    expect(res.deepLinkUrl).toContain('https://wa.me/919822011223?text=');
  });

  it('computes daily, weekly, and monthly report IST ranges', () => {
    const now = new Date('2026-12-20T18:45:00.000Z'); // 2026-12-21 00:15 IST
    expect(getReportDateRange('daily', now)).toEqual({
      startIst: '2026-12-21',
      endIst: '2026-12-21'
    });
    expect(getReportDateRange('weekly', now)).toEqual({
      startIst: '2026-12-15',
      endIst: '2026-12-21'
    });
    expect(getReportDateRange('monthly', now)).toEqual({
      startIst: '2026-12-01',
      endIst: '2026-12-21'
    });
  });
});
