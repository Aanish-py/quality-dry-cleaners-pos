import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { PosIcon } from '@/components/PosIcons';
import type { OrderDto } from '@/types/pos';
import { TT, type Translations } from '@/lib/i18n/translations';
import { formatInr } from '@/lib/money';

export type PrintFormat = '58mm' | '80mm' | 'a4' | 'stickers';

interface PrintModalProps {
  order: OrderDto | null;
  t: Translations;
  onClose: () => void;
}

export function PrintModal({ order, t, onClose }: PrintModalProps) {
  const [format, setFormat] = useState<PrintFormat>('80mm');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!order) return;
    let active = true;
    const qrPayload = `QDC|${order.billNumber}|${order.totalPaise}|${order.dueDate}`;
    QRCode.toDataURL(qrPayload, {
      width: 140,
      margin: 1,
      errorCorrectionLevel: 'M'
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [order]);

  const stickers = useMemo(() => {
    if (!order) return [];
    const list: Array<{
      key: string;
      garmentName: string;
      serviceCode: string;
      serviceName: string;
      pieceLabel: string;
    }> = [];
    for (const l of order.lines) {
      const count = Math.min(50, Math.max(1, l.qty));
      for (let i = 1; i <= count; i++) {
        list.push({
          key: `${l.id}-${i}`,
          garmentName: l.garmentName,
          serviceCode: l.serviceCode,
          serviceName: l.serviceName,
          pieceLabel: `${i}/${l.qty}`
        });
      }
    }
    return list;
  }, [order]);

  if (!order) return null;

  const billT = TT.en;
  const isThermal = format === '58mm' || format === '80mm';
  const gstHalfPaise = Math.round(order.gstPaise / 2);
  const gstOtherHalfPaise = order.gstPaise - gstHalfPaise;
  const gstPct = Math.round(order.gstRateBps / 100);

  return (
    <div
      className="modal-backdrop print-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-box print-modal-box"
        style={{ maxWidth: 640 }}
        role="dialog"
        aria-modal="true"
        aria-label={t.printBtn}
      >
        <div className="modal-head no-print">
          <h2>
            {t.printBtn} · {order.billNumber}
          </h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <PosIcon name="x" size={17} strokeWidth={2.2} />
          </button>
        </div>

        <div className="modal-body" style={{ background: '#E2E8F0' }}>
          <div className="seg-toggle no-print" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {(
              [
                ['58mm', t.print58mm],
                ['80mm', t.print80mm],
                ['a4', t.printA4],
                ['stickers', t.printStickers]
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`seg-btn ${format === key ? 'active' : ''}`}
                style={{ height: 38, fontSize: 12.5 }}
                onClick={() => setFormat(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div id="qdc-print-sheet" className={`print-sheet print-${format}`}>
            {isThermal ? (
              <div className="thermal-doc">
                <div className="thermal-center">
                  <strong className="thermal-title">{order.shopSnap.name}</strong>
                  {order.shopSnap.address ? <div>{order.shopSnap.address}</div> : null}
                  {order.shopSnap.phone ? <div>Ph: {order.shopSnap.phone}</div> : null}
                  {order.shopSnap.gstin ? <div>GSTIN: {order.shopSnap.gstin}</div> : null}
                </div>
                <div className="thermal-hr" />
                <div className="thermal-kv">
                  <span>
                    Bill: <b>{order.billNumber}</b>
                  </span>
                  <span>{order.createdNice}</span>
                </div>
                <div>Cust: {order.customerName}</div>
                {order.customerPhone ? <div>Mob: {order.customerPhone}</div> : null}
                <div>
                  <b>
                    {billT.readyBy}: {order.dueNice}
                  </b>
                </div>
                <div className="thermal-hr" />
                {order.lines.map((l) => (
                  <div key={l.id} className="thermal-line">
                    <div className="thermal-kv">
                      <span>
                        {l.garmentName} ({l.serviceCode})
                      </span>
                      <span>{formatInr(l.lineTotalPaise)}</span>
                    </div>
                    <div className="thermal-sub">
                      {l.qty} × {formatInr(l.ratePaise)}
                    </div>
                  </div>
                ))}
                <div className="thermal-hr" />
                <div className="thermal-kv">
                  <span>{billT.subtotal}</span>
                  <span>{formatInr(order.subtotalPaise)}</span>
                </div>
                {order.expressSurchargePaise > 0 ? (
                  <div className="thermal-kv">
                    <span>{billT.express}</span>
                    <span>+{formatInr(order.expressSurchargePaise)}</span>
                  </div>
                ) : null}
                {order.discountPaise > 0 ? (
                  <div className="thermal-kv">
                    <span>{billT.discount}</span>
                    <span>-{formatInr(order.discountPaise)}</span>
                  </div>
                ) : null}
                {order.gstPaise > 0 ? (
                  <div className="thermal-kv">
                    <span>GST ({gstPct}%)</span>
                    <span>+{formatInr(order.gstPaise)}</span>
                  </div>
                ) : null}
                <div className="thermal-kv thermal-grand">
                  <span>{billT.total}</span>
                  <span>{formatInr(order.totalPaise)}</span>
                </div>
                <div className="thermal-kv">
                  <span>{billT.paid}</span>
                  <span>{formatInr(order.paidPaise)}</span>
                </div>
                <div className="thermal-kv">
                  <span>{billT.balanceDue}</span>
                  <span>{formatInr(order.balancePaise)}</span>
                </div>
                {qrDataUrl ? (
                  <div className="thermal-center" style={{ marginTop: 8 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt={`QR ${order.billNumber}`}
                      width={format === '58mm' ? 76 : 92}
                      height={format === '58mm' ? 76 : 92}
                    />
                    <div style={{ fontSize: 10 }}>{order.billNumber}</div>
                  </div>
                ) : null}
                {order.shopSnap.footer ? (
                  <div className="thermal-center" style={{ marginTop: 6, fontSize: 10 }}>
                    {order.shopSnap.footer}
                  </div>
                ) : null}
              </div>
            ) : format === 'a4' ? (
              <div className="a4-doc">
                <div className="a4-header">
                  <div>
                    <h3 style={{ margin: 0, fontSize: 20 }}>{order.shopSnap.name}</h3>
                    {order.shopSnap.address ? <div>{order.shopSnap.address}</div> : null}
                    {order.shopSnap.phone ? <div>Phone: {order.shopSnap.phone}</div> : null}
                    {order.shopSnap.gstin ? <div>GSTIN: {order.shopSnap.gstin}</div> : null}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>TAX INVOICE / RECEIPT</div>
                    <div>
                      Bill No: <b>{order.billNumber}</b>
                    </div>
                    <div>Date: {order.createdNice}</div>
                    <div>
                      {billT.readyBy}: <b>{order.dueNice}</b>
                    </div>
                  </div>
                </div>

                <div className="a4-cust">
                  <div>
                    <strong>Billed To:</strong> {order.customerName}
                    {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                  </div>
                  <div>
                    <strong>Status:</strong> {order.paymentStatus.toUpperCase()}
                  </div>
                </div>

                <table className="a4-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Garment</th>
                      <th>Service</th>
                      <th style={{ textAlign: 'right' }}>Qty</th>
                      <th style={{ textAlign: 'right' }}>Rate</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((l, idx) => (
                      <tr key={l.id}>
                        <td>{idx + 1}</td>
                        <td>{l.garmentName}</td>
                        <td>
                          {l.serviceName} ({l.serviceCode})
                        </td>
                        <td style={{ textAlign: 'right' }}>{l.qty}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(l.ratePaise)}</td>
                        <td style={{ textAlign: 'right' }}>{formatInr(l.lineTotalPaise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="a4-bottom">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {qrDataUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={qrDataUrl} alt={`QR ${order.billNumber}`} width={88} height={88} />
                    ) : null}
                    <div style={{ fontSize: 11.5, color: '#475569' }}>{order.shopSnap.footer}</div>
                  </div>

                  <div className="a4-totals">
                    <div className="thermal-kv">
                      <span>{billT.subtotal}</span>
                      <span>{formatInr(order.subtotalPaise)}</span>
                    </div>
                    {order.expressSurchargePaise > 0 ? (
                      <div className="thermal-kv">
                        <span>{billT.express}</span>
                        <span>+{formatInr(order.expressSurchargePaise)}</span>
                      </div>
                    ) : null}
                    {order.discountPaise > 0 ? (
                      <div className="thermal-kv">
                        <span>{billT.discount}</span>
                        <span>−{formatInr(order.discountPaise)}</span>
                      </div>
                    ) : null}
                    {order.gstPaise > 0 ? (
                      <>
                        <div className="thermal-kv">
                          <span>CGST ({(gstPct / 2).toFixed(1)}%)</span>
                          <span>+{formatInr(gstHalfPaise)}</span>
                        </div>
                        <div className="thermal-kv">
                          <span>SGST ({(gstPct / 2).toFixed(1)}%)</span>
                          <span>+{formatInr(gstOtherHalfPaise)}</span>
                        </div>
                      </>
                    ) : null}
                    <div className="thermal-kv thermal-grand">
                      <span>{billT.total}</span>
                      <span>{formatInr(order.totalPaise)}</span>
                    </div>
                    <div className="thermal-kv">
                      <span>{billT.paid}</span>
                      <span>{formatInr(order.paidPaise)}</span>
                    </div>
                    <div className="thermal-kv">
                      <span>{billT.balanceDue}</span>
                      <span>{formatInr(order.balancePaise)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="sticker-grid">
                {stickers.map((st) => (
                  <div key={st.key} className="sticker-card">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="sticker-bill">{order.billNumber}</div>
                      <div className="sticker-item">
                        {st.garmentName} ({st.pieceLabel})
                      </div>
                      <div className="sticker-meta">
                        {st.serviceCode} · {order.customerName}
                      </div>
                      <div className="sticker-meta">Due: {order.dueNice}</div>
                    </div>
                    {qrDataUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={qrDataUrl} alt={`QR ${order.billNumber}`} width={52} height={52} />
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-foot no-print">
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            onClick={() => window.print()}
          >
            {t.printNow}
          </button>
        </div>
      </div>
    </div>
  );
}
