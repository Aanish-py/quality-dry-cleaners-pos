import React, { useMemo, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type {
  CategoryDto,
  CounterDto,
  GarmentDto,
  Lang,
  PosConfigDto,
  PriceDto,
  ServiceDto,
  ShopDto,
  UserRole
} from '@/types/pos';
import { localizedName, type Translations } from '@/lib/i18n/translations';
import { formatInr, paiseToRupeesNumber, rupeesToPaise } from '@/lib/money';
import { todayIstIso } from '@/lib/dates';

interface SettingsViewProps {
  lang: Lang;
  role: UserRole;
  shop: ShopDto;
  counter: CounterDto;
  config: PosConfigDto;
  services: ServiceDto[];
  categories: CategoryDto[];
  garments: GarmentDto[];
  prices: PriceDto[];
  exportJsonText: string;
  t: Translations;
  onChangeLang: (lang: Lang) => Promise<void>;
  onUpdatePrice: (garmentId: string, serviceId: string, pricePaise: number) => Promise<void>;
  onResetDefaultPrices: () => Promise<void>;
  onSaveSettings: (payload: {
    shopName: string;
    shopPhone: string;
    shopAddress: string;
    gstin: string;
    footer: string;
    nextToken: number;
    billPrefix: string;
    defaultDueDays: number;
    expressPct: number;
    gstOn: boolean;
    gstRatePct: number;
    labelServiceIds: string[];
    waTpl: string;
    unclaimedReminderDays: number;
  }) => Promise<void>;
  onOpenCatalogManager: () => void;
  onOpenAuditLog: () => void;
  onRestoreBackup: (jsonText: string) => Promise<boolean>;
  onToast: (msg: string) => void;
}

export function SettingsView({
  lang,
  role,
  shop,
  counter,
  config,
  services,
  categories,
  garments,
  prices,
  exportJsonText,
  t,
  onChangeLang,
  onUpdatePrice,
  onResetDefaultPrices,
  onSaveSettings,
  onOpenCatalogManager,
  onOpenAuditLog,
  onRestoreBackup,
  onToast
}: SettingsViewProps) {
  const isManager = role === 'owner' || role === 'manager';

  const visibleServices = useMemo(() => services.filter((s) => !s.isHidden), [services]);
  const visibleCategories = useMemo(() => categories.filter((c) => !c.isHidden), [categories]);

  const [tab, setTab] = useState<'pricing' | 'shop' | 'billing' | 'data'>('pricing');
  const [svcId, setSvcId] = useState(visibleServices[0]?.id ?? '');
  const [catId, setCatId] = useState(visibleCategories[0]?.id ?? '');

  const activeSvcId = visibleServices.some((s) => s.id === svcId)
    ? svcId
    : (visibleServices[0]?.id ?? '');
  const activeCatId = visibleCategories.some((c) => c.id === catId)
    ? catId
    : (visibleCategories[0]?.id ?? '');

  const [shopName, setShopName] = useState(shop.name);
  const [shopPhone, setShopPhone] = useState(shop.phone);
  const [shopAddress, setShopAddress] = useState(shop.address);
  const [gstin, setGstin] = useState(shop.gstin);
  const [footer, setFooter] = useState(config.footer);

  const [nextToken, setNextToken] = useState(String(counter.nextValue));
  const [billPrefix, setBillPrefix] = useState(counter.prefix);
  const [defaultDueDays, setDefaultDueDays] = useState(config.defaultDueDays);
  const [expressPct, setExpressPct] = useState(String(config.expressPct));
  const [gstOn, setGstOn] = useState(config.gstOn);
  const [gstRatePct, setGstRatePct] = useState(String(config.gstRatePct));
  const [labelServiceIds, setLabelServiceIds] = useState<string[]>(config.labelServiceIds);
  const [waTpl, setWaTpl] = useState(config.waTpl);
  const [unclaimedDays, setUnclaimedDays] = useState(String(config.unclaimedReminderDays));

  const [dataModal, setDataModal] = useState<{
    open: boolean;
    mode: 'export' | 'import';
    text: string;
  }>({ open: false, mode: 'export', text: '' });
  const [busy, setBusy] = useState(false);

  const priceLookup = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of prices) map.set(`${p.garmentId}:${p.serviceId}`, p.pricePaise);
    return map;
  }, [prices]);

  const catGarments = useMemo(
    () => garments.filter((g) => !g.isHidden && g.categoryId === activeCatId),
    [garments, activeCatId]
  );

  async function saveAllSettings() {
    if (!isManager) {
      onToast(t.staffRoleRestricted);
      return;
    }
    setBusy(true);
    try {
      await onSaveSettings({
        shopName: shopName.trim() || 'Quality Dry Cleaners',
        shopPhone: shopPhone.trim(),
        shopAddress: shopAddress.trim(),
        gstin: gstin.trim().toUpperCase(),
        footer,
        nextToken: Math.max(1, Math.trunc(Number(nextToken || 1))),
        billPrefix: billPrefix.trim().toUpperCase(),
        defaultDueDays,
        expressPct: Math.min(100, Math.max(0, Math.trunc(Number(expressPct || 0)))),
        gstOn,
        gstRatePct: Math.min(100, Math.max(0, Math.trunc(Number(gstRatePct || 0)))),
        labelServiceIds,
        waTpl,
        unclaimedReminderDays: Math.min(90, Math.max(1, Math.trunc(Number(unclaimedDays || 7))))
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="view settings-view">
      <div className="view-pad">
        <div className="seg-toggle seg-4" role="tablist">
          {(
            [
              ['pricing', t.pricingTab],
              ['shop', t.shopTab],
              ['billing', t.billingTab],
              ['data', t.dataTab]
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`seg-btn ${tab === key ? 'active' : ''}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'pricing' ? (
          <>
            <div className="svc-row" role="tablist">
              {visibleServices.map((s) => {
                const active = s.id === activeSvcId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`svc-chip ${active ? 'active' : ''}`}
                    style={{ height: 40, fontSize: 13.5, padding: '0 12px' }}
                    onClick={() => setSvcId(s.id)}
                  >
                    <PosIcon
                      name={s.iconKey}
                      size={17}
                      color={active ? '#fff' : s.colorHex}
                      strokeWidth={2}
                    />
                    <span>{localizedName(s, lang)}</span>
                  </button>
                );
              })}
            </div>

            <div className="cat-row" role="tablist">
              {visibleCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cat-tab ${c.id === activeCatId ? 'active' : ''}`}
                  style={{ height: 38, fontSize: 13 }}
                  onClick={() => setCatId(c.id)}
                >
                  {localizedName(c, lang)}
                </button>
              ))}
            </div>

            <div className="settings-scroll price-grid">
              {catGarments.map((g) => {
                const paise = priceLookup.get(`${g.id}:${activeSvcId}`) ?? 0;
                return (
                  <div key={g.id} className="price-row">
                    <div className="price-row-left">
                      <PosIcon name={g.iconKey} size={24} color="#0A7B83" strokeWidth={2} />
                      <span className="price-row-name">{localizedName(g, lang)}</span>
                    </div>
                    <div className="price-inp-wrap">
                      <span style={{ fontWeight: 600, color: 'var(--muted)' }}>₹</span>
                      <input
                        className="price-inp"
                        type="number"
                        inputMode="numeric"
                        aria-label={`${localizedName(g, lang)} ${t.rate}`}
                        disabled={!isManager}
                        defaultValue={paiseToRupeesNumber(paise)}
                        key={`${g.id}:${activeSvcId}:${paise}`}
                        onBlur={async (e) => {
                          const nextPaise = rupeesToPaise(Number(e.target.value || 0));
                          if (nextPaise !== paise) {
                            await onUpdatePrice(g.id, activeSvcId, nextPaise);
                            onToast(`${localizedName(g, lang)}: ${formatInr(nextPaise)}`);
                          }
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {isManager ? (
              <div className="row-2" style={{ flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ width: '100%' }}
                  onClick={onOpenCatalogManager}
                >
                  {t.manageCatalogBtn}
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ width: '100%' }}
                  onClick={onResetDefaultPrices}
                >
                  {t.resetPrices}
                </button>
              </div>
            ) : (
              <div className="hint" style={{ textAlign: 'center' }}>
                {t.staffRoleRestricted}
              </div>
            )}
          </>
        ) : tab === 'shop' ? (
          <div className="settings-scroll">
            <div className="settings-card">
              <div>
                <label className="lbl">{t.shopNameLbl}</label>
                <input
                  className="inp"
                  type="text"
                  disabled={!isManager}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                />
              </div>
              <div>
                <label className="lbl">{t.shopPhoneLbl}</label>
                <input
                  className="inp"
                  type="tel"
                  inputMode="numeric"
                  disabled={!isManager}
                  placeholder="98XXXXXXXX"
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value.replace(/\D/g, '').slice(0, 12))}
                />
              </div>
              <div>
                <label className="lbl">{t.shopAddrLbl}</label>
                <input
                  className="inp"
                  type="text"
                  disabled={!isManager}
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                />
              </div>
              <div>
                <label className="lbl">{t.gstinLbl}</label>
                <input
                  className="inp"
                  type="text"
                  disabled={!isManager}
                  placeholder="27XXXXXXXXXXXXX"
                  value={gstin}
                  onChange={(e) =>
                    setGstin(e.target.value.replace(/\s/g, '').toUpperCase().slice(0, 15))
                  }
                />
              </div>
              <div>
                <label className="lbl">{t.footerLbl}</label>
                <textarea
                  className="inp"
                  rows={3}
                  disabled={!isManager}
                  value={footer}
                  onChange={(e) => setFooter(e.target.value)}
                />
              </div>
              <div>
                <label className="lbl">{t.languageLbl}</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {(['en', 'mr', 'hi'] as Lang[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      className="btn-outline"
                      style={
                        lang === l
                          ? {
                              background: 'var(--navy)',
                              color: '#fff',
                              borderColor: 'var(--navy)'
                            }
                          : undefined
                      }
                      onClick={() => onChangeLang(l)}
                    >
                      {l === 'en' ? 'EN' : l === 'mr' ? 'मराठी' : 'हिंदी'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {isManager ? (
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%' }}
                disabled={busy}
                onClick={saveAllSettings}
              >
                {t.saveSettings}
              </button>
            ) : null}
          </div>
        ) : tab === 'billing' ? (
          <div className="settings-scroll">
            <div className="settings-card">
              <div className="row-2">
                <div>
                  <label className="lbl">{t.nextBillNoLbl}</label>
                  <input
                    className="inp"
                    type="number"
                    inputMode="numeric"
                    disabled={!isManager}
                    value={nextToken}
                    onChange={(e) => setNextToken(e.target.value)}
                  />
                </div>
                <div>
                  <label className="lbl">{t.billPrefixLbl}</label>
                  <input
                    className="inp"
                    type="text"
                    maxLength={8}
                    disabled={!isManager}
                    placeholder="QDC"
                    value={billPrefix}
                    onChange={(e) =>
                      setBillPrefix(e.target.value.replace(/\s/g, '').toUpperCase().slice(0, 8))
                    }
                  />
                </div>
              </div>
              <div>
                <label className="lbl">
                  {t.defaultDaysLbl} ({defaultDueDays}d)
                </label>
                <div className="day-chips">
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={!isManager}
                      className={`day-chip ${defaultDueDays === d ? 'active' : ''}`}
                      onClick={() => setDefaultDueDays(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row-2">
                <div>
                  <label className="lbl">{t.expressPctLbl}</label>
                  <input
                    className="inp"
                    type="number"
                    inputMode="numeric"
                    disabled={!isManager}
                    value={expressPct}
                    onChange={(e) => setExpressPct(e.target.value)}
                  />
                </div>
                <div>
                  <label className="lbl">{t.gstRateLbl}</label>
                  <input
                    className="inp"
                    type="number"
                    inputMode="numeric"
                    disabled={!isManager}
                    value={gstRatePct}
                    onChange={(e) => setGstRatePct(e.target.value)}
                  />
                </div>
              </div>
              <div className="switch-row">
                <span className="lbl" style={{ margin: 0 }}>
                  {t.gstOnLbl}
                </span>
                <button
                  type="button"
                  disabled={!isManager}
                  className={`chip-toggle ${gstOn ? 'on' : ''}`}
                  style={
                    gstOn ? { background: 'var(--green)', borderColor: 'var(--green)' } : undefined
                  }
                  onClick={() => setGstOn((v) => !v)}
                >
                  {gstOn ? t.on : t.off}
                </button>
              </div>
              <div>
                <label className="lbl">{t.labelSvcsLbl}</label>
                <div className="opt-row">
                  {visibleServices.map((s) => {
                    const on = labelServiceIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={!isManager}
                        className={`opt-chip ${on ? 'on' : ''}`}
                        onClick={() =>
                          setLabelServiceIds((prev) =>
                            prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                          )
                        }
                      >
                        {localizedName(s, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="lbl">{t.unclaimedDaysLbl}</label>
                <input
                  className="inp"
                  type="number"
                  inputMode="numeric"
                  disabled={!isManager}
                  value={unclaimedDays}
                  onChange={(e) => setUnclaimedDays(e.target.value)}
                />
              </div>
              <div>
                <label className="lbl">{t.waTplLbl}</label>
                <textarea
                  className="inp"
                  rows={3}
                  disabled={!isManager}
                  value={waTpl}
                  onChange={(e) => setWaTpl(e.target.value)}
                />
                <div className="hint">{t.waTplHint}</div>
              </div>
            </div>
            {isManager ? (
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%' }}
                disabled={busy}
                onClick={saveAllSettings}
              >
                {t.saveSettings}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="settings-scroll">
            <div className="settings-card">
              <div className="hint" style={{ margin: 0, fontSize: 13 }}>
                {t.dataNote}
              </div>
              {isManager ? (
                <>
                  <div className="row-2">
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ height: 50 }}
                      onClick={async () => {
                        const res = await fetch('/api/v1/backup/export?format=json', {
                          cache: 'no-store'
                        });
                        const text = res.ok ? await res.text() : exportJsonText;
                        setDataModal({ open: true, mode: 'export', text });
                      }}
                    >
                      {t.exportBackup}
                    </button>
                    <a
                      className="btn-outline"
                      style={{ height: 50, textDecoration: 'none' }}
                      href="/api/v1/backup/export?format=csv"
                      download
                    >
                      {t.exportCsvBackup}
                    </a>
                  </div>
                  <div className="row-2">
                    {role === 'owner' ? (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ height: 50 }}
                        onClick={() => setDataModal({ open: true, mode: 'import', text: '' })}
                      >
                        {t.importBackup}
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ height: 50 }}
                      onClick={onOpenAuditLog}
                    >
                      {t.auditLogBtn}
                    </button>
                  </div>
                </>
              ) : (
                <div className="hint">{t.staffRoleRestricted}</div>
              )}
            </div>
          </div>
        )}
      </div>

      {dataModal.open ? (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDataModal({ open: false, mode: 'export', text: '' });
            }
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2>{dataModal.mode === 'export' ? t.exportBackup : t.importBackup}</h2>
              <button
                type="button"
                className="close-btn"
                onClick={() => setDataModal({ open: false, mode: 'export', text: '' })}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <textarea
                className="data-area"
                readOnly={dataModal.mode === 'export'}
                placeholder={t.pasteBackup}
                value={dataModal.text}
                onChange={(e) => setDataModal((prev) => ({ ...prev, text: e.target.value }))}
              />
            </div>
            <div className="modal-foot">
              {dataModal.mode === 'export' ? (
                <div className="row-2">
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ height: 50 }}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(dataModal.text);
                        onToast(t.copied);
                      } catch {
                        onToast(t.copied);
                      }
                    }}
                  >
                    {t.copy}
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      const blob = new Blob([dataModal.text], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `qdc-backup-${todayIstIso()}.json`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                  >
                    {t.download}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%' }}
                  disabled={busy || !dataModal.text.trim()}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const ok = await onRestoreBackup(dataModal.text);
                      if (ok) {
                        setDataModal({ open: false, mode: 'export', text: '' });
                      }
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {t.loadData}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
