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
  UserDto,
  UserRole
} from '@/types/pos';
import { localizedName, type Translations } from '@/lib/i18n/translations';
import { formatInr, paiseToRupeesNumber, rupeesToPaise } from '@/lib/money';
import { todayIstIso } from '@/lib/dates';

type SettingsSection = 'pricing' | 'shop' | 'billing' | 'language' | 'data';

interface SettingsViewProps {
  lang: Lang;
  role: UserRole;
  user: UserDto;
  shop: ShopDto;
  counter: CounterDto;
  config: PosConfigDto;
  services: ServiceDto[];
  categories: CategoryDto[];
  garments: GarmentDto[];
  prices: PriceDto[];
  exportJsonText: string;
  isDesktop: boolean;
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
  onOpenPinSwitch: () => void;
  onSignOut: () => Promise<void>;
  onRestoreBackup: (jsonText: string) => Promise<boolean>;
  onToast: (msg: string) => void;
}

export function SettingsView({
  lang,
  role,
  user,
  shop,
  counter,
  config,
  services,
  categories,
  garments,
  prices,
  exportJsonText,
  isDesktop,
  t,
  onChangeLang,
  onUpdatePrice,
  onResetDefaultPrices,
  onSaveSettings,
  onOpenCatalogManager,
  onOpenAuditLog,
  onOpenPinSwitch,
  onSignOut,
  onRestoreBackup,
  onToast
}: SettingsViewProps) {
  const isManager = role === 'owner' || role === 'manager';

  const visibleServices = useMemo(() => services.filter((s) => !s.isHidden), [services]);
  const visibleCategories = useMemo(() => categories.filter((c) => !c.isHidden), [categories]);

  const [tab, setTab] = useState<SettingsSection>('pricing');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [priceSearch, setPriceSearch] = useState('');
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

  const catGarments = useMemo(() => {
    const q = priceSearch.trim().toLowerCase();
    return garments.filter((g) => {
      if (g.isHidden) return false;
      if (q) {
        return (
          g.nameEn.toLowerCase().includes(q) ||
          g.nameMr.toLowerCase().includes(q) ||
          g.nameHi.toLowerCase().includes(q)
        );
      }
      return g.categoryId === activeCatId;
    });
  }, [garments, activeCatId, priceSearch]);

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

  function openSection(section: SettingsSection) {
    setTab(section);
    if (!isDesktop) {
      setMobileDetailOpen(true);
    }
  }

  const sectionTitles: Record<SettingsSection, string> = {
    pricing: lang === 'en' ? 'Price list' : t.pricingTab,
    shop: lang === 'en' ? 'Shop details' : t.shopTab,
    billing: lang === 'en' ? 'Bill settings' : t.billingTab,
    language: t.languageLbl,
    data: lang === 'en' ? 'Data & backup' : t.dataTab
  };

  const userInitial = user.name.trim().charAt(0).toUpperCase() || 'U';
  const showMaster = isDesktop || !mobileDetailOpen;
  const showDetail = isDesktop || mobileDetailOpen;

  return (
    <div className="view settings-view">
      <div className="settings-shell">
        {showMaster ? (
          <aside className="settings-master" aria-label={t.settings}>
            <h1 className="settings-master-title">{t.settings}</h1>

            <button
              type="button"
              className="settings-profile-card"
              onClick={onOpenPinSwitch}
              title={t.switchPin}
            >
              <span className="settings-avatar" aria-hidden="true">
                {userInitial}
              </span>
              <span className="settings-profile-copy">
                <strong className="settings-profile-name">{user.name}</strong>
                <span className="settings-profile-shop">{shop.name}</span>
              </span>
              <span className="settings-chevron" aria-hidden="true">
                <PosIcon name="chevronRight" size={16} strokeWidth={2.2} />
              </span>
            </button>

            <div className="settings-group">
              <div className="settings-group-lbl">{t.shopTab}</div>
              <div className="settings-group-card" role="tablist" aria-label="Shop settings">
                <button
                  type="button"
                  role="tab"
                  aria-label={t.shopTab}
                  aria-selected={tab === 'shop'}
                  className={`settings-menu-row ${isDesktop && tab === 'shop' ? 'active' : ''}`}
                  onClick={() => openSection('shop')}
                >
                  <span className="settings-menu-copy">
                    <strong>{lang === 'en' ? 'Shop details' : t.shopTab}</strong>
                    <span>{shop.address || shop.phone || 'Name, address, phone'}</span>
                  </span>
                  <span className="settings-chevron" aria-hidden="true">
                    <PosIcon name="chevronRight" size={16} strokeWidth={2.2} />
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-label={t.pricingTab}
                  aria-selected={tab === 'pricing'}
                  className={`settings-menu-row ${isDesktop && tab === 'pricing' ? 'active' : ''}`}
                  onClick={() => openSection('pricing')}
                >
                  <span className="settings-menu-copy">
                    <strong>{lang === 'en' ? 'Price list' : t.pricingTab}</strong>
                    <span>Rates for each service</span>
                  </span>
                  <span className="settings-chevron" aria-hidden="true">
                    <PosIcon name="chevronRight" size={16} strokeWidth={2.2} />
                  </span>
                </button>

                <button
                  type="button"
                  aria-label={t.manageCatalogBtn}
                  className="settings-menu-row"
                  disabled={!isManager}
                  onClick={onOpenCatalogManager}
                >
                  <span className="settings-menu-copy">
                    <strong>Garments &amp; services</strong>
                    <span>Add, rename, hide</span>
                  </span>
                  <span className="settings-chevron" aria-hidden="true">
                    <PosIcon name="chevronRight" size={16} strokeWidth={2.2} />
                  </span>
                </button>
              </div>
            </div>

            <div className="settings-group">
              <div className="settings-group-lbl">{t.billingTab}</div>
              <div className="settings-group-card">
                <button
                  type="button"
                  role="tab"
                  aria-label={t.billingTab}
                  aria-selected={tab === 'billing'}
                  className={`settings-menu-row ${isDesktop && tab === 'billing' ? 'active' : ''}`}
                  onClick={() => openSection('billing')}
                >
                  <span className="settings-menu-copy">
                    <strong>{lang === 'en' ? 'Bill settings' : t.billingTab}</strong>
                    <span>Tax, express, bill format</span>
                  </span>
                  <span className="settings-chevron" aria-hidden="true">
                    <PosIcon name="chevronRight" size={16} strokeWidth={2.2} />
                  </span>
                </button>
              </div>
            </div>

            <div className="settings-group">
              <div className="settings-group-lbl">App</div>
              <div className="settings-group-card">
                <button
                  type="button"
                  role="tab"
                  aria-label={t.languageLbl}
                  aria-selected={tab === 'language'}
                  className={`settings-menu-row ${isDesktop && tab === 'language' ? 'active' : ''}`}
                  onClick={() => openSection('language')}
                >
                  <span className="settings-menu-copy">
                    <strong>{t.languageLbl}</strong>
                    <span>English / मराठी / हिंदी</span>
                  </span>
                  <span className="settings-chevron" aria-hidden="true">
                    <PosIcon name="chevronRight" size={16} strokeWidth={2.2} />
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-label={t.dataTab}
                  aria-selected={tab === 'data'}
                  className={`settings-menu-row ${isDesktop && tab === 'data' ? 'active' : ''}`}
                  onClick={() => openSection('data')}
                >
                  <span className="settings-menu-copy">
                    <strong>{lang === 'en' ? 'Data & backup' : t.dataTab}</strong>
                    <span>Export, restore, audit</span>
                  </span>
                  <span className="settings-chevron" aria-hidden="true">
                    <PosIcon name="chevronRight" size={16} strokeWidth={2.2} />
                  </span>
                </button>
              </div>
            </div>

            <button
              type="button"
              className="settings-signout-btn"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onSignOut();
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t.signOut}
            </button>
          </aside>
        ) : null}

        {showDetail ? (
          <section className="settings-detail" aria-label={sectionTitles[tab]}>
            <div className="settings-detail-head">
              <div className="settings-detail-title-row">
                {!isDesktop ? (
                  <button
                    type="button"
                    className="settings-back-btn"
                    aria-label="Back to settings"
                    onClick={() => setMobileDetailOpen(false)}
                  >
                    <PosIcon name="arrowLeft" size={18} strokeWidth={2.3} />
                  </button>
                ) : null}
                <h2 className="settings-detail-title">{sectionTitles[tab]}</h2>
              </div>

              {tab === 'pricing' && isManager ? (
                <div className="settings-detail-actions">
                  {isDesktop ? (
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ height: 40, fontSize: 13, padding: '0 12px' }}
                      onClick={onResetDefaultPrices}
                    >
                      {t.resetPrices}
                    </button>
                  ) : null}
                  {isDesktop ? (
                    <button
                      type="button"
                      className="btn-primary settings-add-garment-btn"
                      onClick={onOpenCatalogManager}
                    >
                      <PosIcon name="plus" size={16} strokeWidth={2.4} />
                      <span>{t.addGarment.replace(/^\+\s*/, '')}</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {tab === 'pricing' ? (
              <div className="settings-detail-body">
                <div className="search-wrap" style={{ flex: 'none' }}>
                  <span className="search-icon" aria-hidden="true">
                    <PosIcon name="search" size={16} />
                  </span>
                  <input
                    className="search-inp settings-search-inp"
                    type="search"
                    placeholder="Search garments"
                    aria-label="Search garments"
                    value={priceSearch}
                    onChange={(e) => setPriceSearch(e.target.value)}
                  />
                </div>

                <div className="svc-row" role="tablist" aria-label="Services">
                  {visibleServices.map((s) => {
                    const active = s.id === activeSvcId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`svc-chip settings-svc-pill ${active ? 'active' : ''}`}
                        onClick={() => setSvcId(s.id)}
                      >
                        <span>{localizedName(s, lang)}</span>
                      </button>
                    );
                  })}
                </div>

                {!priceSearch.trim() ? (
                  <div className="settings-cat-bar" role="tablist" aria-label="Categories">
                    {visibleCategories.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`settings-cat-pill ${c.id === activeCatId ? 'active' : ''}`}
                        onClick={() => setCatId(c.id)}
                      >
                        {localizedName(c, lang)}
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="settings-price-scroll">
                  <div className="settings-price-card">
                    {catGarments.length > 0 ? (
                      <div className="settings-price-grid">
                        {catGarments.map((g) => {
                          const paise = priceLookup.get(`${g.id}:${activeSvcId}`) ?? 0;
                          return (
                            <div key={g.id} className="settings-price-row">
                              <span className="settings-price-name">{localizedName(g, lang)}</span>
                              <div className="settings-price-pill">
                                <span className="settings-price-curr">₹</span>
                                <input
                                  className="settings-price-inp"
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
                    ) : (
                      <div className="empty-box" style={{ minHeight: 110, border: 'none' }}>
                        {t.noOrders}
                      </div>
                    )}
                  </div>
                </div>

                {!isDesktop && isManager ? (
                  <div className="settings-mobile-price-foot">
                    <button
                      type="button"
                      className="btn-primary settings-add-garment-btn"
                      style={{ width: '100%' }}
                      onClick={onOpenCatalogManager}
                    >
                      <PosIcon name="plus" size={16} strokeWidth={2.4} />
                      <span>{t.addGarment.replace(/^\+\s*/, '')}</span>
                    </button>
                  </div>
                ) : !isManager ? (
                  <div className="hint" style={{ textAlign: 'center' }}>
                    {t.staffRoleRestricted}
                  </div>
                ) : null}
              </div>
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
                ) : (
                  <div className="hint" style={{ textAlign: 'center' }}>
                    {t.staffRoleRestricted}
                  </div>
                )}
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
                        gstOn
                          ? {
                              background: 'var(--green)',
                              borderColor: 'var(--green)',
                              color: '#fff'
                            }
                          : undefined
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
                                prev.includes(s.id)
                                  ? prev.filter((id) => id !== s.id)
                                  : [...prev, s.id]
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
            ) : tab === 'language' ? (
              <div className="settings-scroll">
                <div className="settings-group-card">
                  {(
                    [
                      ['en', 'English', 'Default counter & invoice language'],
                      ['mr', 'मराठी (Marathi)', 'महाराष्ट्र दुकान व पावती भाषा'],
                      ['hi', 'हिंदी (Hindi)', 'हिंदी बिल और मेनू भाषा']
                    ] as const
                  ).map(([code, title, desc]) => (
                    <button
                      key={code}
                      type="button"
                      className={`settings-menu-row ${lang === code ? 'active' : ''}`}
                      onClick={() => onChangeLang(code)}
                    >
                      <span className="settings-menu-copy">
                        <strong>{title}</strong>
                        <span>{desc}</span>
                      </span>
                      {lang === code ? (
                        <span className="settings-lang-check" aria-hidden="true">
                          <PosIcon name="check" size={16} strokeWidth={2.5} />
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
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
          </section>
        ) : null}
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
                aria-label="Close"
                onClick={() => setDataModal({ open: false, mode: 'export', text: '' })}
              >
                <PosIcon name="x" size={17} strokeWidth={2.2} />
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
