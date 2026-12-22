import React, { useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { CategoryDto, GarmentDto, Lang, PriceDto, ServiceDto } from '@/types/pos';
import { localizedName, type Translations } from '@/lib/i18n/translations';
import { rupeesToPaise } from '@/lib/money';

interface CatalogManagerModalProps {
  open: boolean;
  lang: Lang;
  csrfToken: string;
  services: ServiceDto[];
  categories: CategoryDto[];
  garments: GarmentDto[];
  t: Translations;
  onClose: () => void;
  onCatalogUpdated: (next: {
    services?: ServiceDto[];
    categories?: CategoryDto[];
    garments?: GarmentDto[];
    prices?: PriceDto[];
  }) => void;
  onToast: (msg: string) => void;
}

export function CatalogManagerModal({
  open,
  lang,
  csrfToken,
  services,
  categories,
  garments,
  t,
  onClose,
  onCatalogUpdated,
  onToast
}: CatalogManagerModalProps) {
  const [section, setSection] = useState<'garments' | 'categories' | 'services'>('garments');
  const [nameEn, setNameEn] = useState('');
  const [nameMr, setNameMr] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [code, setCode] = useState('');
  const [catId, setCatId] = useState(categories[0]?.id ?? '');
  const [defaultPriceRupees, setDefaultPriceRupees] = useState('100');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!nameEn.trim() || busy) return;
    setBusy(true);
    try {
      if (section === 'services') {
        const res = await fetch('/api/v1/catalog/services', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify({
            code: code.trim().toUpperCase(),
            nameEn: nameEn.trim(),
            nameMr: nameMr.trim() || nameEn.trim(),
            nameHi: nameHi.trim() || nameEn.trim()
          })
        });
        const json = await res.json();
        if (!res.ok) return onToast(json.error || 'Failed');
        onCatalogUpdated({ services: [...services, json.service] });
      } else if (section === 'categories') {
        const res = await fetch('/api/v1/catalog/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify({
            nameEn: nameEn.trim(),
            nameMr: nameMr.trim() || nameEn.trim(),
            nameHi: nameHi.trim() || nameEn.trim()
          })
        });
        const json = await res.json();
        if (!res.ok) return onToast(json.error || 'Failed');
        onCatalogUpdated({ categories: [...categories, json.category] });
      } else {
        const res = await fetch('/api/v1/catalog/garments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify({
            categoryId: catId || categories[0]?.id,
            nameEn: nameEn.trim(),
            nameMr: nameMr.trim() || nameEn.trim(),
            nameHi: nameHi.trim() || nameEn.trim(),
            defaultPricePaise: rupeesToPaise(Number(defaultPriceRupees || 0))
          })
        });
        const json = await res.json();
        if (!res.ok) return onToast(json.error || 'Failed');
        onCatalogUpdated({
          garments: [...garments, json.garment],
          prices: json.prices
        });
      }
      setNameEn('');
      setNameMr('');
      setNameHi('');
      setCode('');
      onToast(t.settingsSaved);
    } finally {
      setBusy(false);
    }
  }

  async function toggleHide(
    kind: 'services' | 'categories' | 'garments',
    id: string,
    isHidden: boolean
  ) {
    const res = await fetch(`/api/v1/catalog/${kind}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify({ isHidden: !isHidden })
    });
    const json = await res.json();
    if (!res.ok) return onToast(json.error || 'Update failed');
    if (kind === 'services') {
      onCatalogUpdated({
        services: services.map((s) => (s.id === id ? json.service : s))
      });
    } else if (kind === 'categories') {
      onCatalogUpdated({
        categories: categories.map((c) => (c.id === id ? json.category : c))
      });
    } else {
      onCatalogUpdated({
        garments: garments.map((g) => (g.id === id ? json.garment : g))
      });
    }
  }

  async function moveOrder(
    kind: 'services' | 'categories' | 'garments',
    list: Array<{ id: string; sortOrder: number }>,
    idx: number,
    dir: -1 | 1
  ) {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const a = list[idx]!;
    const b = list[swapIdx]!;

    await Promise.all([
      fetch(`/api/v1/catalog/${kind}/${a.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ sortOrder: b.sortOrder })
      }),
      fetch(`/api/v1/catalog/${kind}/${b.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ sortOrder: a.sortOrder })
      })
    ]);

    const updated = list.slice();
    updated[idx] = { ...b, sortOrder: a.sortOrder };
    updated[swapIdx] = { ...a, sortOrder: b.sortOrder };
    if (kind === 'services') onCatalogUpdated({ services: updated as ServiceDto[] });
    else if (kind === 'categories') onCatalogUpdated({ categories: updated as CategoryDto[] });
    else onCatalogUpdated({ garments: updated as GarmentDto[] });
  }

  const activeList =
    section === 'services' ? services : section === 'categories' ? categories : garments;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box" style={{ maxWidth: 540 }} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{t.manageCatalogBtn}</h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <PosIcon name="x" size={17} strokeWidth={2.2} />
          </button>
        </div>

        <div className="modal-body">
          <div className="seg-toggle" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {(['garments', 'categories', 'services'] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`seg-btn ${section === k ? 'active' : ''}`}
                style={{ height: 38, fontSize: 13 }}
                onClick={() => setSection(k)}
              >
                {k.charAt(0).toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>

          <form
            onSubmit={addItem}
            style={{
              border: '1.5px dashed var(--border-input)',
              borderRadius: 12,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            <div className="row-2">
              <input
                className="inp"
                style={{ height: 40, fontSize: 13.5 }}
                placeholder="English name"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
              />
              <input
                className="inp"
                style={{ height: 40, fontSize: 13.5 }}
                placeholder="Marathi name"
                value={nameMr}
                onChange={(e) => setNameMr(e.target.value)}
              />
            </div>
            <div className="row-2">
              <input
                className="inp"
                style={{ height: 40, fontSize: 13.5 }}
                placeholder="Hindi name"
                value={nameHi}
                onChange={(e) => setNameHi(e.target.value)}
              />
              {section === 'services' ? (
                <input
                  className="inp"
                  style={{ height: 40, fontSize: 13.5 }}
                  placeholder="Code (e.g. IR)"
                  maxLength={4}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
              ) : section === 'garments' ? (
                <div className="catalog-extra-row">
                  <select
                    className="inp"
                    style={{ height: 40, fontSize: 13, padding: '0 6px' }}
                    value={catId}
                    onChange={(e) => setCatId(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {localizedName(c, lang)}
                      </option>
                    ))}
                  </select>
                  <input
                    className="inp"
                    style={{ height: 40, width: 76, fontSize: 13.5 }}
                    type="number"
                    inputMode="numeric"
                    placeholder="₹"
                    value={defaultPriceRupees}
                    onChange={(e) => setDefaultPriceRupees(e.target.value)}
                  />
                </div>
              ) : (
                <span />
              )}
            </div>
            <button
              type="submit"
              className="btn-primary"
              style={{ height: 42, fontSize: 14 }}
              disabled={busy}
            >
              {section === 'services'
                ? t.addService
                : section === 'categories'
                  ? t.addCategory
                  : t.addGarment}
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {activeList.map((item, idx) => (
              <div key={item.id} className={`catalog-row ${item.isHidden ? 'is-hidden' : ''}`}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--navy)' }}>
                    {localizedName(item, lang)}{' '}
                    {'code' in item ? (
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>({item.code})</span>
                    ) : null}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    {item.nameEn} / {item.nameMr} / {item.nameHi}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="pager-btn"
                    style={{ height: 34, padding: '0 8px' }}
                    disabled={idx === 0}
                    onClick={() => moveOrder(section, activeList, idx, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="pager-btn"
                    style={{ height: 34, padding: '0 8px' }}
                    disabled={idx === activeList.length - 1}
                    onClick={() => moveOrder(section, activeList, idx, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="pager-btn"
                    style={{ height: 34, padding: '0 10px' }}
                    onClick={() => toggleHide(section, item.id, item.isHidden)}
                  >
                    {item.isHidden ? t.showItem : t.hideItem}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
