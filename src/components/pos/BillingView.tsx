import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type {
  CategoryDto,
  CounterDto,
  CustomerDto,
  DraftLine,
  GarmentDto,
  Lang,
  OrderDto,
  PaymentMode,
  PosConfigDto,
  PriceDto,
  ServiceDto,
  ShopDto
} from '@/types/pos';
import { localizedName, TT, type Translations } from '@/lib/i18n/translations';
import { calculateBillTotals, formatInr, paiseToRupeesNumber, rupeesToPaise } from '@/lib/money';
import { addDaysIst, formatNiceIstDate } from '@/lib/dates';
import { isValidIndianPhone, normalizeIndianPhone } from '@/lib/validation/common';
import { ReceiptBox } from './ReceiptBox';
import { buildBillShareText, buildWaMeUrl } from '@/lib/whatsapp/adapter';
import { handleReceiptPhotoAction } from '@/lib/receipt-image';

interface BillingViewProps {
  lang: Lang;
  isDesktop: boolean;
  shop: ShopDto;
  counter: CounterDto;
  config: PosConfigDto;
  services: ServiceDto[];
  categories: CategoryDto[];
  garments: GarmentDto[];
  prices: PriceDto[];
  customers: CustomerDto[];
  t: Translations;
  onGenerateBill: (payload: {
    custName: string;
    custPhone: string;
    dueDays: number;
    dueDate: string;
    express: boolean;
    discountPaise: number;
    advancePayment?: { mode: PaymentMode; amountPaise: number };
    lines: DraftLine[];
  }) => Promise<OrderDto | null>;
  onPrintOrder: (order: OrderDto) => void;
  onToast: (msg: string) => void;
}

export function BillingView({
  lang,
  isDesktop,
  shop,
  counter,
  config,
  services,
  categories,
  garments,
  prices,
  customers,
  t,
  onGenerateBill,
  onPrintOrder,
  onToast
}: BillingViewProps) {
  const visibleServices = useMemo(() => services.filter((s) => !s.isHidden), [services]);
  const visibleCategories = useMemo(() => categories.filter((c) => !c.isHidden), [categories]);

  const [selectedSvcId, setSelectedSvcId] = useState<string>(visibleServices[0]?.id ?? '');
  const [selectedCatId, setSelectedCatId] = useState<string>(visibleCategories[0]?.id ?? '');

  const activeSvcId = visibleServices.some((s) => s.id === selectedSvcId)
    ? selectedSvcId
    : (visibleServices[0]?.id ?? '');
  const activeCatId = visibleCategories.some((c) => c.id === selectedCatId)
    ? selectedCatId
    : (visibleCategories[0]?.id ?? '');

  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [phoneError, setPhoneError] = useState(false);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [dueDays, setDueDays] = useState(config.defaultDueDays || 2);
  const [dueDate, setDueDate] = useState(() => addDaysIst(config.defaultDueDays || 2));
  const [discountRupeesStr, setDiscountRupeesStr] = useState('');
  const [advanceRupeesStr, setAdvanceRupeesStr] = useState('');
  const [advanceMode, setAdvanceMode] = useState<PaymentMode>('Cash');
  const [showCustAc, setShowCustAc] = useState(false);
  const [express, setExpress] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderDto | null>(null);
  const [generating, setGenerating] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  // Long-press Qty+Rate modal
  const [qtyModal, setQtyModal] = useState<{
    open: boolean;
    garment: GarmentDto | null;
    serviceId: string;
    qty: number;
    rateRupees: number;
    origRatePaise: number | null;
  }>({ open: false, garment: null, serviceId: '', qty: 1, rateRupees: 0, origRatePaise: null });

  // Custom item modal
  const [customModal, setCustomModal] = useState({
    open: false,
    name: '',
    rate: '',
    qty: '1'
  });

  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressedRef = useRef(false);
  const sheetDragStartY = useRef<number | null>(null);
  const barSwipeStartY = useRef<number | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  const priceLookup = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of prices) {
      map.set(`${p.garmentId}:${p.serviceId}`, p.pricePaise);
    }
    return map;
  }, [prices]);

  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);
  const garmentById = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);

  const catGarments = useMemo(
    () => garments.filter((g) => !g.isHidden && g.categoryId === activeCatId),
    [garments, activeCatId]
  );

  const discountPaise = rupeesToPaise(Number(discountRupeesStr || 0));
  const totals = useMemo(
    () =>
      calculateBillTotals({
        lines: lines.map((l) => ({ qty: l.qty, ratePaise: l.ratePaise })),
        express,
        expressPct: config.expressPct,
        discountPaise,
        gstEnabled: config.gstOn,
        gstRateBps: config.gstRatePct * 100
      }),
    [lines, express, config.expressPct, discountPaise, config.gstOn, config.gstRatePct]
  );

  function getBadgeCount(garmentId: string, serviceId: string) {
    return lines
      .filter((l) => !l.isCustom && l.garmentId === garmentId && l.serviceId === serviceId)
      .reduce((sum, l) => sum + l.qty, 0);
  }

  function addStandardGarment(garment: GarmentDto, delta = 1) {
    const ratePaise = priceLookup.get(`${garment.id}:${activeSvcId}`) ?? 0;
    setLines((prev) => {
      const idx = prev.findIndex(
        (l) =>
          !l.isCustom &&
          l.garmentId === garment.id &&
          l.serviceId === activeSvcId &&
          l.ratePaise === ratePaise
      );
      if (idx >= 0) {
        const nextQty = prev[idx]!.qty + delta;
        if (nextQty <= 0) {
          return prev.filter((_, i) => i !== idx);
        }
        return prev.map((l, i) => (i === idx ? { ...l, qty: nextQty } : l));
      }
      if (delta <= 0) return prev;
      return [
        ...prev,
        {
          localKey: `${garment.id}:${activeSvcId}:${ratePaise}:${Date.now()}`,
          garmentId: garment.id,
          serviceId: activeSvcId,
          isCustom: false,
          qty: delta,
          ratePaise
        }
      ];
    });
  }

  const matchedCustomers = useMemo(() => {
    const p = custPhone.trim();
    const n = custName.trim().toLowerCase();
    if (!p && !n) return [];
    return customers
      .filter(
        (c) => (p && c.phone.includes(p)) || (n.length >= 2 && c.name.toLowerCase().includes(n))
      )
      .slice(0, 6);
  }, [customers, custPhone, custName]);

  function handlePhoneInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = normalizeIndianPhone(e.target.value).replace(/\D/g, '').slice(0, 10);
    const prevLen = custPhone.length;
    setCustPhone(digits);
    setPhoneError(false);
    if (digits.length === 10 && prevLen < 10) {
      setShowCustAc(false);
      e.currentTarget.blur();
    } else {
      setShowCustAc(true);
    }
  }

  function resetDraft() {
    setCustName('');
    setCustPhone('');
    setPhoneError(false);
    setLines([]);
    setDiscountRupeesStr('');
    setAdvanceRupeesStr('');
    setAdvanceMode('Cash');
    setShowCustAc(false);
    setExpress(false);
    const d = config.defaultDueDays || 2;
    setDueDays(d);
    setDueDate(addDaysIst(d));
    setSheetOpen(false);
    setSheetExpanded(false);
  }

  const submitBill = useCallback(async () => {
    if (!lines.length || generating) return;
    const normalizedPhone = normalizeIndianPhone(custPhone);
    if (!isValidIndianPhone(normalizedPhone)) {
      setPhoneError(true);
      setSheetOpen(false);
      setSheetExpanded(false);
      onToast(t.phoneRequired);
      setTimeout(() => phoneInputRef.current?.focus(), 40);
      return;
    }
    setGenerating(true);
    try {
      const advPaise = rupeesToPaise(Number(advanceRupeesStr || 0));
      const created = await onGenerateBill({
        custName,
        custPhone: normalizedPhone,
        dueDays,
        dueDate,
        express,
        discountPaise,
        ...(advPaise > 0 ? { advancePayment: { mode: advanceMode, amountPaise: advPaise } } : {}),
        lines
      });
      if (created) {
        setSheetOpen(false);
        setSheetExpanded(false);
        setReceiptOrder(created);
      }
    } finally {
      setGenerating(false);
    }
  }, [
    lines,
    generating,
    onGenerateBill,
    custName,
    custPhone,
    dueDays,
    dueDate,
    express,
    discountPaise,
    advanceRupeesStr,
    advanceMode,
    onToast,
    t.phoneRequired
  ]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Enter') return;
      if (qtyModal.open || customModal.open || receiptOrder) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (e.ctrlKey || e.metaKey || (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON')) {
        if (lines.length > 0) {
          e.preventDefault();
          void submitBill();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qtyModal.open, customModal.open, receiptOrder, lines.length, submitBill]);

  function renderPicker() {
    return (
      <>
        <div className="svc-row" role="tablist" aria-label="Services">
          {visibleServices.map((svc) => {
            const active = svc.id === activeSvcId;
            return (
              <button
                key={svc.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`svc-chip ${active ? 'active' : ''}`}
                onClick={() => setSelectedSvcId(svc.id)}
              >
                <PosIcon
                  name={svc.iconKey}
                  size={19}
                  color={active ? '#fff' : svc.colorHex}
                  strokeWidth={2}
                />
                <span>{localizedName(svc, lang)}</span>
              </button>
            );
          })}
        </div>

        <div className="cat-row" role="tablist" aria-label="Categories">
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={cat.id === activeCatId}
              className={`cat-tab ${cat.id === activeCatId ? 'active' : ''}`}
              onClick={() => setSelectedCatId(cat.id)}
            >
              {localizedName(cat, lang)}
            </button>
          ))}
        </div>

        <div className="garment-area">
          <div className="garment-grid">
            {catGarments.map((g) => {
              const cnt = getBadgeCount(g.id, activeSvcId);
              const pricePaise = priceLookup.get(`${g.id}:${activeSvcId}`) ?? 0;

              return (
                <button
                  key={g.id}
                  type="button"
                  className={`garment-tile ${cnt > 0 ? 'has-qty' : ''}`}
                  onPointerDown={() => {
                    longPressedRef.current = false;
                    pressTimerRef.current = setTimeout(() => {
                      longPressedRef.current = true;
                      const existing = lines.find(
                        (l) => !l.isCustom && l.garmentId === g.id && l.serviceId === activeSvcId
                      );
                      setQtyModal({
                        open: true,
                        garment: g,
                        serviceId: activeSvcId,
                        qty: existing ? existing.qty : 1,
                        rateRupees: paiseToRupeesNumber(existing ? existing.ratePaise : pricePaise),
                        origRatePaise: existing ? existing.ratePaise : null
                      });
                    }, 420);
                  }}
                  onPointerUp={() => {
                    if (pressTimerRef.current) {
                      clearTimeout(pressTimerRef.current);
                      pressTimerRef.current = null;
                    }
                    if (!longPressedRef.current) addStandardGarment(g, 1);
                  }}
                  onPointerLeave={() => {
                    if (pressTimerRef.current) {
                      clearTimeout(pressTimerRef.current);
                      pressTimerRef.current = null;
                    }
                  }}
                  onPointerCancel={() => {
                    if (pressTimerRef.current) {
                      clearTimeout(pressTimerRef.current);
                      pressTimerRef.current = null;
                    }
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {cnt > 0 ? <span className="garment-badge">{cnt}</span> : null}
                  <span className="garment-name">{localizedName(g, lang)}</span>
                  <span className="garment-price">{formatInr(pricePaise)}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="custom-bar-btn"
            aria-label={t.customItem}
            onClick={() => setCustomModal({ open: true, name: '', rate: '', qty: '1' })}
          >
            <PosIcon name="plus" size={16} strokeWidth={2.2} />
            <span>{t.customItem.replace(/^\+\s*/, '')}</span>
          </button>
        </div>
      </>
    );
  }

  function renderLines() {
    if (!lines.length) {
      return (
        <div className="empty-box" style={{ minHeight: 90 }}>
          {t.emptyBill}
        </div>
      );
    }

    return lines.map((l, idx) => {
      const g = l.garmentId ? garmentById.get(l.garmentId) : null;
      const svc = serviceById.get(l.serviceId);
      const title = l.isCustom ? l.customName || 'Custom item' : g ? localizedName(g, lang) : '';
      const sub = svc ? localizedName(svc, lang) : '';

      return (
        <div key={l.localKey} className="line-row">
          <div className="stepper">
            <button
              type="button"
              className="step-minus"
              aria-label="Decrease quantity"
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
              aria-label="Increase quantity"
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
            <div className="line-sub">{sub}</div>
          </div>
          <input
            className="rate-inp"
            type="number"
            inputMode="numeric"
            aria-label={t.rate}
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
    });
  }

  function renderAdjustments(compact: boolean) {
    if (!lines.length) return null;
    if (compact) {
      return (
        <div className="adj-compact">
          <div className="adj-row">
            {config.expressPct > 0 ? (
              <button
                type="button"
                className={`chip-toggle express-toggle ${express ? 'on' : ''}`}
                onClick={() => setExpress((v) => !v)}
              >
                <PosIcon name="bolt" size={14} strokeWidth={2.2} />
                <span>
                  {t.express} +{config.expressPct}%
                </span>
              </button>
            ) : (
              <span />
            )}
            <label className="adj-disc">
              <span>{t.discount}</span>
              <input
                className="rate-inp"
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={discountRupeesStr}
                onChange={(e) => setDiscountRupeesStr(e.target.value)}
              />
            </label>
          </div>
          <div className="adj-sum">
            <span>
              {t.subtotal} <b>{formatInr(totals.subtotalPaise)}</b>
            </span>
            {config.expressPct > 0 ? (
              <span>
                {t.express} <b>{formatInr(totals.expressSurchargePaise)}</b>
              </span>
            ) : null}
            {config.gstOn ? (
              <span>
                GST {config.gstRatePct}% <b>{formatInr(totals.gstPaise)}</b>
              </span>
            ) : null}
          </div>
          <div className="adj-row">
            <label className="adj-disc">
              <span>{t.advancePay}</span>
              <input
                className="rate-inp"
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={advanceRupeesStr}
                onChange={(e) => setAdvanceRupeesStr(e.target.value)}
              />
            </label>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['Cash', 'UPI', 'Card'] as PaymentMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`opt-chip ${advanceMode === m ? 'on' : ''}`}
                  style={{ height: 32, padding: '0 8px', fontSize: 11.5 }}
                  onClick={() => setAdvanceMode(m)}
                >
                  {t[m.toLowerCase() as 'cash' | 'upi' | 'card']}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="tot-rows">
        <div className="tot-row">
          <span>{t.subtotal}</span>
          <span className="tv">{formatInr(totals.subtotalPaise)}</span>
        </div>
        {config.expressPct > 0 ? (
          <div className="tot-row">
            <button
              type="button"
              className={`chip-toggle express-toggle ${express ? 'on' : ''}`}
              onClick={() => setExpress((v) => !v)}
            >
              <PosIcon name="bolt" size={14} strokeWidth={2.2} />
              <span>
                {t.express} +{config.expressPct}%
              </span>
            </button>
            <span className="tv">{formatInr(totals.expressSurchargePaise)}</span>
          </div>
        ) : null}
        <div className="tot-row">
          <span>{t.discount}</span>
          <input
            className="rate-inp"
            type="number"
            inputMode="numeric"
            placeholder="0"
            value={discountRupeesStr}
            onChange={(e) => setDiscountRupeesStr(e.target.value)}
          />
        </div>
        {config.gstOn ? (
          <div className="tot-row">
            <span>GST {config.gstRatePct}%</span>
            <span className="tv">{formatInr(totals.gstPaise)}</span>
          </div>
        ) : null}
        <div className="tot-row">
          <span>{t.advancePay}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <input
              className="rate-inp"
              type="number"
              inputMode="numeric"
              placeholder="0"
              value={advanceRupeesStr}
              onChange={(e) => setAdvanceRupeesStr(e.target.value)}
            />
            {(['Cash', 'UPI', 'Card'] as PaymentMode[]).map((m) => (
              <button
                key={m}
                type="button"
                className={`opt-chip ${advanceMode === m ? 'on' : ''}`}
                style={{ height: 34, padding: '0 8px', fontSize: 11.5 }}
                onClick={() => setAdvanceMode(m)}
              >
                {t[m.toLowerCase() as 'cash' | 'upi' | 'card']}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  function renderFooter(compact: boolean) {
    const clearDisabled = totals.totalQty === 0 && !custName && !custPhone;
    const advPaisePreview = rupeesToPaise(Number(advanceRupeesStr || 0));
    const balPreview = Math.max(0, totals.totalPaise - advPaisePreview);
    return (
      <>
        {compact ? renderAdjustments(true) : null}
        <div className="bill-total-banner">
          <div>
            <span className="bill-total-label">
              {t.total} ({totals.totalQty} {t.items})
            </span>
            {advPaisePreview > 0 && totals.totalPaise > 0 ? (
              <div className="bill-balance-sub">
                {t.balanceDue}: {formatInr(balPreview)}
              </div>
            ) : null}
          </div>
          <span className="bill-total-value">{formatInr(totals.totalPaise)}</span>
        </div>
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--muted)',
              marginBottom: 5
            }}
          >
            <span>{t.readyBy}</span>
            <span style={{ color: 'var(--navy)' }}>
              {formatNiceIstDate(dueDate)} ({dueDays}d)
            </span>
          </div>
          <div className={`day-chips ${compact ? 'sm' : ''}`}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <button
                key={d}
                type="button"
                className={`day-chip ${dueDays === d ? 'active' : ''}`}
                onClick={() => {
                  setDueDays(d);
                  setDueDate(addDaysIst(d));
                }}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        {compact ? (
          <div className="gen-row">
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1 }}
              disabled={totals.totalQty === 0 || generating}
              onClick={submitBill}
            >
              {t.generateBill}
            </button>
            <button
              type="button"
              className="btn-clear-lg"
              style={{ height: 50, padding: '0 18px' }}
              disabled={clearDisabled}
              onClick={resetDraft}
            >
              {t.clear}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={totals.totalQty === 0 || generating}
            onClick={submitBill}
          >
            {t.generateBill}
          </button>
        )}
      </>
    );
  }

  const nextBillNo = `${counter.prefix || ''}${counter.nextValue}`;

  return (
    <>
      {isDesktop ? (
        <div className="view desk-split">
          <div className="view-pad">{renderPicker()}</div>
          <aside className="desk-bill" aria-label="Current bill">
            <div className="desk-bill-head">
              <div className="desk-bill-title-row">
                <div className="desk-bill-title">
                  {t.billNo} {nextBillNo}
                </div>
                <span className="bill-count-pill">
                  {totals.totalQty} {t.items}
                </span>
              </div>
              <div className="cust-ac-wrap">
                <div className="row-2">
                  <input
                    className="cust-inline-inp"
                    type="text"
                    placeholder={t.custNamePh}
                    aria-label={t.custNamePh}
                    value={custName}
                    onFocus={() => setShowCustAc(true)}
                    onBlur={() => setTimeout(() => setShowCustAc(false), 160)}
                    onChange={(e) => {
                      setCustName(e.target.value);
                      setShowCustAc(true);
                    }}
                  />
                  <input
                    ref={phoneInputRef}
                    className={`cust-inline-inp ${phoneError ? 'input-error' : ''}`}
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    aria-required="true"
                    placeholder={t.custPhonePh}
                    aria-label={t.custPhonePh}
                    value={custPhone}
                    onFocus={() => setShowCustAc(true)}
                    onBlur={() => setTimeout(() => setShowCustAc(false), 160)}
                    onChange={handlePhoneInputChange}
                  />
                </div>
                {showCustAc && matchedCustomers.length > 0 ? (
                  <div className="cust-ac-list" role="listbox">
                    {matchedCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="cust-ac-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setCustName(c.name);
                          setCustPhone(c.phone);
                          setShowCustAc(false);
                        }}
                      >
                        <span className="cust-ac-main">
                          <span className="cust-ac-avatar">
                            {c.name.trim().charAt(0).toUpperCase() || '?'}
                          </span>
                          <strong>{c.name}</strong>
                        </span>
                        <span style={{ color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>
                          {c.phone}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="desk-lines">{renderLines()}</div>
            <div className="desk-bill-foot">{renderFooter(true)}</div>
          </aside>
        </div>
      ) : (
        <div className="view">
          <div className="view-pad">
            <div className="cust-ac-wrap">
              <div className="pos-top-row">
                <input
                  className="cust-inline-inp"
                  type="text"
                  placeholder={t.custNamePh}
                  aria-label={t.custNamePh}
                  value={custName}
                  onFocus={() => setShowCustAc(true)}
                  onBlur={() => setTimeout(() => setShowCustAc(false), 160)}
                  onChange={(e) => {
                    setCustName(e.target.value);
                    setShowCustAc(true);
                  }}
                />
                <input
                  ref={phoneInputRef}
                  className={`cust-inline-inp ${phoneError ? 'input-error' : ''}`}
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  aria-required="true"
                  placeholder={t.custPhonePh}
                  aria-label={t.custPhonePh}
                  value={custPhone}
                  onFocus={() => setShowCustAc(true)}
                  onBlur={() => setTimeout(() => setShowCustAc(false), 160)}
                  onChange={handlePhoneInputChange}
                />
              </div>
              {showCustAc && matchedCustomers.length > 0 ? (
                <div className="cust-ac-list" role="listbox">
                  {matchedCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="cust-ac-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setCustName(c.name);
                        setCustPhone(c.phone);
                        setShowCustAc(false);
                      }}
                    >
                      <span className="cust-ac-main">
                        <span className="cust-ac-avatar">
                          {c.name.trim().charAt(0).toUpperCase() || '?'}
                        </span>
                        <strong>{c.name}</strong>
                      </span>
                      <span style={{ color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {c.phone}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            {renderPicker()}
          </div>

          <div
            className="summary-bar"
            role="button"
            tabIndex={0}
            aria-label={t.viewBill}
            onClick={() => {
              setSheetOpen(true);
              setSheetExpanded(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSheetOpen(true);
                setSheetExpanded(false);
              }
            }}
            onPointerDown={(e) => {
              barSwipeStartY.current = e.clientY;
            }}
            onPointerUp={(e) => {
              if (barSwipeStartY.current === null) return;
              const dy = e.clientY - barSwipeStartY.current;
              barSwipeStartY.current = null;
              if (dy < -20) {
                setSheetOpen(true);
                setSheetExpanded(true);
              }
            }}
            onTouchStart={(e) => {
              if (e.touches[0]) barSwipeStartY.current = e.touches[0].clientY;
            }}
            onTouchEnd={(e) => {
              if (barSwipeStartY.current === null || !e.changedTouches[0]) return;
              const dy = e.changedTouches[0].clientY - barSwipeStartY.current;
              barSwipeStartY.current = null;
              if (dy < -20) {
                setSheetOpen(true);
                setSheetExpanded(true);
              }
            }}
          >
            <div className="summary-left">
              <span className="summary-count">
                {totals.totalQty ? `${totals.totalQty} ${t.items}` : t.tapHint}
              </span>
              <span className="summary-total">{formatInr(totals.totalPaise)}</span>
            </div>
            <div className="summary-actions">
              <button
                type="button"
                className="btn-clear-lg"
                disabled={totals.totalQty === 0 && !custName && !custPhone}
                onClick={(e) => {
                  e.stopPropagation();
                  resetDraft();
                }}
              >
                {t.clear}
              </button>
              <button
                type="button"
                className="btn-view-lg"
                onClick={(e) => {
                  e.stopPropagation();
                  setSheetOpen(true);
                  setSheetExpanded(false);
                }}
              >
                {t.viewBill}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile slide-up bill drawer */}
      {sheetOpen && !isDesktop ? (
        <div
          className="overlay-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSheetOpen(false);
              setSheetExpanded(false);
            }
          }}
        >
          <div className={`sheet ${sheetExpanded ? 'expanded' : ''}`}>
            <div
              className="sheet-handle-wrap"
              onClick={() => setSheetExpanded((v) => !v)}
              onPointerDown={(e) => {
                sheetDragStartY.current = e.clientY;
              }}
              onPointerUp={(e) => {
                if (sheetDragStartY.current === null) return;
                const dy = e.clientY - sheetDragStartY.current;
                sheetDragStartY.current = null;
                if (dy < -25) setSheetExpanded(true);
                else if (dy > 40) {
                  if (sheetExpanded) setSheetExpanded(false);
                  else setSheetOpen(false);
                }
              }}
              onTouchStart={(e) => {
                if (e.touches[0]) sheetDragStartY.current = e.touches[0].clientY;
              }}
              onTouchEnd={(e) => {
                if (sheetDragStartY.current === null || !e.changedTouches[0]) return;
                const dy = e.changedTouches[0].clientY - sheetDragStartY.current;
                sheetDragStartY.current = null;
                if (dy < -25) setSheetExpanded(true);
                else if (dy > 40) {
                  if (sheetExpanded) setSheetExpanded(false);
                  else setSheetOpen(false);
                }
              }}
            >
              <div className="sheet-handle" />
            </div>
            <div
              className="sheet-header"
              onTouchStart={(e) => {
                if (e.touches[0]) sheetDragStartY.current = e.touches[0].clientY;
              }}
              onTouchEnd={(e) => {
                if (sheetDragStartY.current === null || !e.changedTouches[0]) return;
                const dy = e.changedTouches[0].clientY - sheetDragStartY.current;
                sheetDragStartY.current = null;
                if (dy < -25) setSheetExpanded(true);
                else if (dy > 45) {
                  if (sheetExpanded) setSheetExpanded(false);
                  else setSheetOpen(false);
                }
              }}
            >
              <div>
                <h2>
                  {shop.name} · {nextBillNo}
                </h2>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>
                  {custName.trim() || t.walkIn}
                  {custPhone.trim() ? ` · ${custPhone.trim()}` : ''}
                </div>
              </div>
              <button
                type="button"
                id="close-bill-sheet"
                className="close-btn"
                aria-label="Close"
                onClick={() => {
                  setSheetOpen(false);
                  setSheetExpanded(false);
                }}
              >
                <PosIcon name="x" size={17} strokeWidth={2.2} />
              </button>
            </div>
            <div className="sheet-body">
              {renderLines()}
              {renderAdjustments(false)}
            </div>
            <div className="sheet-footer">{renderFooter(false)}</div>
          </div>
        </div>
      ) : null}

      {/* Long-press Qty & Rate modal */}
      {qtyModal.open && qtyModal.garment ? (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQtyModal((s) => ({ ...s, open: false }));
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2>
                {localizedName(qtyModal.garment, lang)} ·{' '}
                {serviceById.get(qtyModal.serviceId)
                  ? localizedName(serviceById.get(qtyModal.serviceId)!, lang)
                  : ''}
              </h2>
              <button
                type="button"
                className="close-btn"
                aria-label="Close"
                onClick={() => setQtyModal((s) => ({ ...s, open: false }))}
              >
                <PosIcon name="x" size={17} strokeWidth={2.2} />
              </button>
            </div>
            <div className="modal-body">
              <div>
                <label className="lbl">{t.qty}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className="step-minus"
                    style={{ width: 46, height: 46 }}
                    onClick={() => setQtyModal((s) => ({ ...s, qty: Math.max(1, s.qty - 1) }))}
                  >
                    −
                  </button>
                  <input
                    className="inp"
                    type="number"
                    inputMode="numeric"
                    style={{ textAlign: 'center', fontSize: 20 }}
                    value={qtyModal.qty}
                    onChange={(e) =>
                      setQtyModal((s) => ({ ...s, qty: Math.max(1, Number(e.target.value || 1)) }))
                    }
                  />
                  <button
                    type="button"
                    className="step-plus"
                    style={{ width: 46, height: 46 }}
                    onClick={() => setQtyModal((s) => ({ ...s, qty: Math.max(1, s.qty + 1) }))}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="quick-qty-row">
                {[2, 5, 10, 15, 20].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="quick-qty-btn"
                    onClick={() => setQtyModal((s) => ({ ...s, qty: n }))}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div>
                <label className="lbl">{t.rate}</label>
                <input
                  className="inp"
                  type="number"
                  inputMode="numeric"
                  value={qtyModal.rateRupees}
                  onChange={(e) =>
                    setQtyModal((s) => ({
                      ...s,
                      rateRupees: Math.max(0, Number(e.target.value || 0))
                    }))
                  }
                />
              </div>
            </div>
            <div className="modal-foot">
              <div className="row-2">
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => {
                    const gId = qtyModal.garment!.id;
                    const svcId = qtyModal.serviceId;
                    const targetRate = qtyModal.origRatePaise ?? rupeesToPaise(qtyModal.rateRupees);
                    setLines((prev) =>
                      prev.filter(
                        (l) =>
                          !(
                            !l.isCustom &&
                            l.garmentId === gId &&
                            l.serviceId === svcId &&
                            l.ratePaise === targetRate
                          )
                      )
                    );
                    setQtyModal((s) => ({ ...s, open: false }));
                  }}
                >
                  {t.remove}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    const gId = qtyModal.garment!.id;
                    const svcId = qtyModal.serviceId;
                    const newRatePaise = rupeesToPaise(qtyModal.rateRupees);
                    const lookupRate = qtyModal.origRatePaise ?? newRatePaise;
                    setLines((prev) => {
                      const idx = prev.findIndex(
                        (l) =>
                          !l.isCustom &&
                          l.garmentId === gId &&
                          l.serviceId === svcId &&
                          l.ratePaise === lookupRate
                      );
                      if (idx >= 0) {
                        return prev.map((l, i) =>
                          i === idx ? { ...l, qty: qtyModal.qty, ratePaise: newRatePaise } : l
                        );
                      }
                      return [
                        ...prev,
                        {
                          localKey: `${gId}:${svcId}:${newRatePaise}:${Date.now()}`,
                          garmentId: gId,
                          serviceId: svcId,
                          isCustom: false,
                          qty: qtyModal.qty,
                          ratePaise: newRatePaise
                        }
                      ];
                    });
                    setQtyModal((s) => ({ ...s, open: false }));
                  }}
                >
                  {t.save}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Custom item modal */}
      {customModal.open ? (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCustomModal((s) => ({ ...s, open: false }));
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2>{t.addCustom}</h2>
              <button
                type="button"
                className="close-btn"
                aria-label="Close"
                onClick={() => setCustomModal((s) => ({ ...s, open: false }))}
              >
                <PosIcon name="x" size={17} strokeWidth={2.2} />
              </button>
            </div>
            <div className="modal-body">
              <div>
                <label className="lbl">{t.itemName}</label>
                <input
                  className="inp"
                  type="text"
                  placeholder="e.g. Heavy Saree"
                  value={customModal.name}
                  onChange={(e) => setCustomModal((s) => ({ ...s, name: e.target.value }))}
                />
              </div>
              <div className="row-2">
                <div>
                  <label className="lbl">{t.rate}</label>
                  <input
                    className="inp"
                    type="number"
                    inputMode="numeric"
                    placeholder="150"
                    value={customModal.rate}
                    onChange={(e) => setCustomModal((s) => ({ ...s, rate: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="lbl">{t.qty}</label>
                  <input
                    className="inp"
                    type="number"
                    inputMode="numeric"
                    value={customModal.qty}
                    onChange={(e) => setCustomModal((s) => ({ ...s, qty: e.target.value }))}
                  />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%' }}
                onClick={() => {
                  const name = customModal.name.trim() || 'Custom item';
                  const ratePaise = rupeesToPaise(Number(customModal.rate || 0));
                  const qty = Math.max(1, Math.trunc(Number(customModal.qty || 1)));
                  setLines((prev) => [
                    ...prev,
                    {
                      localKey: `custom:${Date.now()}:${Math.random()}`,
                      garmentId: null,
                      serviceId: activeSvcId,
                      customName: name,
                      isCustom: true,
                      qty,
                      ratePaise
                    }
                  ]);
                  setCustomModal({ open: false, name: '', rate: '', qty: '1' });
                  onToast(t.customAdded);
                }}
              >
                {t.add}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Generated bill receipt modal */}
      {receiptOrder ? (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setReceiptOrder(null);
              resetDraft();
            }
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2>{t.billCreated}</h2>
              <button
                type="button"
                className="close-btn"
                aria-label="Close"
                onClick={() => {
                  setReceiptOrder(null);
                  resetDraft();
                }}
              >
                <PosIcon name="x" size={17} strokeWidth={2.2} />
              </button>
            </div>
            <div className="modal-body">
              <ReceiptBox order={receiptOrder} t={TT.en} />
            </div>
            <div className="modal-foot">
              {(() => {
                const shareText = buildBillShareText(receiptOrder, TT.en);
                const waUrl = buildWaMeUrl(receiptOrder.customerPhone, shareText);
                const mailUrl = `mailto:?subject=${encodeURIComponent(
                  `${receiptOrder.shopSnap.name} Bill ${receiptOrder.billNumber}`
                )}&body=${encodeURIComponent(shareText)}`;
                return (
                  <>
                    <div className="row-2">
                      <button
                        type="button"
                        className="btn-wa"
                        disabled={photoBusy}
                        onClick={async () => {
                          setPhotoBusy(true);
                          await handleReceiptPhotoAction('share', receiptOrder, TT.en, onToast);
                          setPhotoBusy(false);
                        }}
                      >
                        {t.sendBillPhoto}
                      </button>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ height: 48 }}
                        onClick={() => onPrintOrder(receiptOrder)}
                      >
                        {t.printBtn}
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      <a
                        className="btn-outline"
                        style={{ height: 42, fontSize: 13 }}
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t.waText}
                      </a>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ height: 42, fontSize: 13 }}
                        disabled={photoBusy}
                        onClick={async () => {
                          setPhotoBusy(true);
                          await handleReceiptPhotoAction('download', receiptOrder, TT.en, onToast);
                          setPhotoBusy(false);
                        }}
                      >
                        {t.savePhoto}
                      </button>
                      <a className="btn-email" style={{ height: 42, fontSize: 13 }} href={mailUrl}>
                        {t.email}
                      </a>
                    </div>
                  </>
                );
              })()}
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%' }}
                onClick={() => {
                  setReceiptOrder(null);
                  resetDraft();
                }}
              >
                {t.startNew}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
