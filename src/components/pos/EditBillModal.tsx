import React, { useMemo, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { GarmentDto, Lang, OrderDto, PosConfigDto, ServiceDto } from '@/types/pos';
import { localizedName, type Translations } from '@/lib/i18n/translations';
import { calculateBillTotals, formatInr, paiseToRupeesNumber, rupeesToPaise } from '@/lib/money';

interface EditLineState {
  key: string;
  garmentId: string | null;
  serviceId: string;
  customName: string;
  isCustom: boolean;
  qty: number;
  ratePaise: number;
}

interface EditBillModalProps {
  order: OrderDto;
  lang: Lang;
  config: PosConfigDto;
  services: ServiceDto[];
  garments: GarmentDto[];
  t: Translations;
  onClose: () => void;
  onSave: (payload: {
    customerName: string;
    customerPhone: string;
    dueDate: string;
    express: boolean;
    discountPaise: number;
    reason: string;
    lines: Array<{
      garmentId: string | null;
      serviceId: string;
      customName?: string;
      isCustom: boolean;
      qty: number;
      ratePaise: number;
    }>;
  }) => Promise<void>;
}

export function EditBillModal({
  order,
  lang,
  config,
  services,
  garments,
  t,
  onClose,
  onSave
}: EditBillModalProps) {
  const defaultSvcId = services[0]?.id ?? '';
  const [customerName, setCustomerName] = useState(order.customerName);
  const [customerPhone, setCustomerPhone] = useState(order.customerPhone);
  const [dueDate, setDueDate] = useState(order.dueDate);
  const [express, setExpress] = useState(order.express);
  const [discountStr, setDiscountStr] = useState(
    order.discountPaise ? String(paiseToRupeesNumber(order.discountPaise)) : ''
  );
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const [lines, setLines] = useState<EditLineState[]>(() =>
    order.lines.map((l, idx) => ({
      key: l.id || `line-${idx}`,
      garmentId: l.garmentId,
      serviceId: l.serviceId || defaultSvcId,
      customName: l.garmentName,
      isCustom: l.isCustom || !l.garmentId,
      qty: l.qty,
      ratePaise: l.ratePaise
    }))
  );

  const [addName, setAddName] = useState('');
  const [addRate, setAddRate] = useState('');
  const [addSvcId, setAddSvcId] = useState(defaultSvcId);

  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);
  const garmentById = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);

  const activeExpressPct = order.expressPct > 0 ? order.expressPct : config.expressPct;
  const discountPaise = rupeesToPaise(Number(discountStr || 0));

  const totals = useMemo(
    () =>
      calculateBillTotals({
        lines: lines.map((l) => ({ qty: l.qty, ratePaise: l.ratePaise })),
        express,
        expressPct: activeExpressPct,
        discountPaise,
        gstEnabled: order.gstEnabled,
        gstRateBps: order.gstRateBps
      }),
    [lines, express, activeExpressPct, discountPaise, order.gstEnabled, order.gstRateBps]
  );

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box" style={{ maxWidth: 480 }} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>
            {t.editBill} · {order.billNumber}
          </h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <PosIcon name="x" size={17} strokeWidth={2.2} />
          </button>
        </div>

        <div className="modal-body">
          <div className="row-2">
            <div>
              <label className="lbl">{t.custNamePh}</label>
              <input
                className="inp"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div>
              <label className="lbl">{t.custPhonePh}</label>
              <input
                className="inp"
                type="tel"
                inputMode="numeric"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 12))}
              />
            </div>
          </div>

          <div className="row-2">
            <div>
              <label className="lbl">{t.readyBy}</label>
              <input
                className="inp"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div>
              <label className="lbl">{t.discount}</label>
              <input
                className="inp"
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={discountStr}
                onChange={(e) => setDiscountStr(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {activeExpressPct > 0 ? (
              <button
                type="button"
                className={`chip-toggle express-toggle ${express ? 'on' : ''}`}
                onClick={() => setExpress((v) => !v)}
              >
                <PosIcon name="bolt" size={14} strokeWidth={2.2} />
                <span>
                  {t.express} +{activeExpressPct}%
                </span>
              </button>
            ) : (
              <span />
            )}
            <span
              style={{
                fontWeight: 700,
                fontSize: 16,
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              {t.total}: {formatInr(totals.totalPaise)}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {lines.map((l, idx) => {
              const g = l.garmentId ? garmentById.get(l.garmentId) : null;
              const svc = serviceById.get(l.serviceId);
              const title = !l.isCustom && g ? localizedName(g, lang) : l.customName;
              const svcLabel = svc ? localizedName(svc, lang) : '';
              return (
                <div key={l.key} className="line-row">
                  <div className="stepper">
                    <button
                      type="button"
                      className="step-minus"
                      onClick={() =>
                        setLines((prev) =>
                          prev
                            .map((item, i) => (i === idx ? { ...item, qty: item.qty - 1 } : item))
                            .filter((item) => item.qty > 0)
                        )
                      }
                    >
                      −
                    </button>
                    <span className="step-val">{l.qty}</span>
                    <button
                      type="button"
                      className="step-plus"
                      onClick={() =>
                        setLines((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, qty: item.qty + 1 } : item))
                        )
                      }
                    >
                      +
                    </button>
                  </div>
                  <div className="line-meta">
                    <div className="line-title">{title}</div>
                    <div className="line-sub">{svcLabel}</div>
                  </div>
                  <input
                    className="rate-inp"
                    type="number"
                    inputMode="numeric"
                    value={paiseToRupeesNumber(l.ratePaise)}
                    onChange={(e) => {
                      const rp = rupeesToPaise(Number(e.target.value || 0));
                      setLines((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, ratePaise: rp } : item))
                      );
                    }}
                  />
                  <span className="line-amt">{formatInr(l.qty * l.ratePaise)}</span>
                </div>
              );
            })}
          </div>

          <div className="edit-add-row">
            <input
              className="inp"
              style={{ height: 40, fontSize: 13.5 }}
              type="text"
              placeholder={t.itemName}
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
            />
            <select
              className="inp"
              style={{ height: 40, fontSize: 12.5, padding: '0 6px' }}
              value={addSvcId}
              onChange={(e) => setAddSvcId(e.target.value)}
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code}
                </option>
              ))}
            </select>
            <input
              className="inp"
              style={{ height: 40, fontSize: 13.5 }}
              type="number"
              inputMode="numeric"
              placeholder="₹"
              value={addRate}
              onChange={(e) => setAddRate(e.target.value)}
            />
            <button
              type="button"
              className="btn-outline"
              style={{ height: 40, padding: '0 10px' }}
              onClick={() => {
                if (!addName.trim()) return;
                setLines((prev) => [
                  ...prev,
                  {
                    key: `new-${Date.now()}`,
                    garmentId: null,
                    serviceId: addSvcId || defaultSvcId,
                    customName: addName.trim(),
                    isCustom: true,
                    qty: 1,
                    ratePaise: rupeesToPaise(Number(addRate || 0))
                  }
                ]);
                setAddName('');
                setAddRate('');
              }}
            >
              {t.add}
            </button>
          </div>

          <div>
            <label className="lbl">{t.editReasonPh}</label>
            <input
              className="inp"
              type="text"
              placeholder={t.editReasonPh}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-foot">
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={busy || lines.length === 0}
            onClick={async () => {
              setBusy(true);
              try {
                await onSave({
                  customerName,
                  customerPhone,
                  dueDate,
                  express,
                  discountPaise,
                  reason: reason.trim() || 'Edited at counter',
                  lines: lines.map((l) => ({
                    garmentId: l.garmentId,
                    serviceId: l.serviceId,
                    customName: l.customName,
                    isCustom: l.isCustom,
                    qty: l.qty,
                    ratePaise: l.ratePaise
                  }))
                });
                onClose();
              } finally {
                setBusy(false);
              }
            }}
          >
            {t.save}
          </button>
        </div>
      </div>
    </div>
  );
}
