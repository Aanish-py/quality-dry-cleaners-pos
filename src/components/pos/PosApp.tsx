'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BootstrapPayload,
  DraftLine,
  Lang,
  NavView,
  OrderDto,
  PaymentMode
} from '@/types/pos';
import { TT } from '@/lib/i18n/translations';
import { Topbar } from './Topbar';
import { BottomNav } from './BottomNav';
import { DashboardView } from './DashboardView';
import { BillingView } from './BillingView';
import { LabelsView } from './LabelsView';
import { OrdersView, OrderDetailModal } from './OrdersView';
import { SettingsView } from './SettingsView';
import { PinSwitchModal } from './PinSwitchModal';
import { LoginView } from './LoginView';
import { CustomersModal } from './CustomersModal';
import { EditBillModal } from './EditBillModal';
import { CatalogManagerModal } from './CatalogManagerModal';
import { AuditLogModal } from './AuditLogModal';
import { ReportsModal } from './ReportsModal';
import { CommandPaletteModal } from './CommandPaletteModal';
import {
  enqueueOutboxOp,
  getPendingOutboxOps,
  loadCachedSnapshot,
  saveCachedSnapshot
} from '@/lib/offline/db';
import { buildLocalOfflineOrder, flushOutbox, newClientUuid } from '@/lib/offline/sync';
import { computePaymentStatus } from '@/lib/money';

interface PosAppProps {
  initialBootstrap: BootstrapPayload | null;
}

export function PosApp({ initialBootstrap }: PosAppProps) {
  const [data, setData] = useState<BootstrapPayload | null>(initialBootstrap);
  const [view, setView] = useState<NavView>('billing');
  const [lang, setLang] = useState<Lang>(initialBootstrap?.config.lang ?? 'en');
  const [isDesktop, setIsDesktop] = useState(false);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [toastMsg, setToastMsg] = useState('');
  const [dashSearch, setDashSearch] = useState('');
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const [orderModalBusy, setOrderModalBusy] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [customersModalOpen, setCustomersModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderDto | null>(null);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [reportsModalOpen, setReportsModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [hydrating, setHydrating] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const langSyncPromiseRef = useRef<Promise<void>>(Promise.resolve());

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2200);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    setHydrating(true);
    try {
      const res = await fetch('/api/v1/bootstrap', { cache: 'no-store' });
      if (res.status === 401) {
        setData(null);
        return;
      }
      if (res.ok) {
        const payload = (await res.json()) as BootstrapPayload;
        setData(payload);
        setLang(payload.config.lang);
        await saveCachedSnapshot(payload);
      }
    } catch {
      // Offline: hydrate from IndexedDB snapshot if available
      const cached = await loadCachedSnapshot();
      if (cached) {
        setData(cached);
        setLang(cached.config.lang);
      }
    } finally {
      setHydrating(false);
    }
  }, []);

  const syncPendingOps = useCallback(async () => {
    if (!data || !navigator.onLine || syncing) return;
    const pending = await getPendingOutboxOps(data.shop.id);
    setPendingSyncCount(pending.length);
    if (pending.length === 0) return;

    setSyncing(true);
    try {
      const res = await flushOutbox(data.shop.id, data.csrfToken);
      setPendingSyncCount(res.remainingCount);
      if (res.syncedCount > 0) {
        await refreshBootstrap();
        showToast(`Synced ${res.syncedCount} offline update(s)`);
      }
    } catch {
      // keep queued in IndexedDB for next retry
    } finally {
      setSyncing(false);
    }
  }, [data, syncing, refreshBootstrap, showToast]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (data) {
      void saveCachedSnapshot(data);
      void getPendingOutboxOps(data.shop.id).then((ops) => setPendingSyncCount(ops.length));
    } else {
      void loadCachedSnapshot().then((cached) => {
        if (cached && !navigator.onLine) {
          setData(cached);
          setLang(cached.config.lang);
        }
      });
    }
  }, [data]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    setOnline(navigator.onLine);
    const onOnline = () => {
      setOnline(true);
      void syncPendingOps();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [syncPendingOps]);

  // Keyboard shortcuts on laptop: Ctrl/Cmd+K -> Command palette, F2 -> New bill, / -> Search
  useEffect(() => {
    if (!data) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape' && commandOpen) {
        e.preventDefault();
        setCommandOpen(false);
        return;
      }

      if (e.key === 'F2') {
        e.preventDefault();
        setView('billing');
        return;
      }

      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        setView('dashboard');
        setTimeout(() => searchInputRef.current?.focus(), 40);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, commandOpen]);

  const t = TT[lang];

  const exportJsonText = useMemo(() => {
    if (!data) return '';
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        shop: data.shop,
        counter: data.counter,
        config: data.config,
        orders: data.orders,
        labelTasks: data.labelTasks
      },
      null,
      2
    );
  }, [data]);

  const activeLabelTasks = useMemo(() => {
    if (!data) return [];
    const cancelledIds = new Set(
      data.orders.filter((o) => o.status === 'cancelled').map((o) => o.id)
    );
    return data.labelTasks.filter((b) => !cancelledIds.has(b.orderId));
  }, [data]);

  if (!data) {
    if (hydrating) {
      return (
        <div className="app-shell">
          <div className="topbar-wrap">
            <div className="topbar-island skeleton-topbar">
              <div className="skeleton-circle" style={{ width: 44, height: 44 }} />
              <div className="skeleton-col" style={{ flex: 1 }}>
                <div className="skeleton-line" style={{ width: '32%', height: 11 }} />
                <div className="skeleton-line" style={{ width: '54%', height: 15 }} />
              </div>
              <div className="skeleton-pill" style={{ width: 116, height: 38 }} />
            </div>
          </div>
          <div className="workspace-shell">
            <main className="main-area">
              <div className="view-pad skeleton-grid">
                <div className="skeleton-row">
                  <div className="skeleton-pill" style={{ flex: 1, height: 42 }} />
                  <div className="skeleton-pill" style={{ flex: 1, height: 42 }} />
                </div>
                <div className="garment-grid">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="skeleton-card" />
                  ))}
                </div>
              </div>
            </main>
          </div>
        </div>
      );
    }
    return <LoginView onLoggedIn={refreshBootstrap} />;
  }

  const pendingTags = activeLabelTasks.filter((b) => !b.tagged).length;

  async function handleChangeLang(nextLang: Lang) {
    setLang(nextLang);
    setData((prev) => (prev ? { ...prev, config: { ...prev.config, lang: nextLang } } : prev));
    const csrf = data!.csrfToken;
    langSyncPromiseRef.current = langSyncPromiseRef.current.then(async () => {
      try {
        await fetch('/api/v1/settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': csrf
          },
          body: JSON.stringify({ lang: nextLang })
        });
      } catch {
        // keep local language active
      }
    });
    await langSyncPromiseRef.current;
  }

  async function handleGenerateBill(payload: {
    custName: string;
    custPhone: string;
    dueDays: number;
    dueDate: string;
    express: boolean;
    discountPaise: number;
    advancePayment?: { mode: PaymentMode; amountPaise: number };
    lines: DraftLine[];
  }): Promise<OrderDto | null> {
    const clientUuid = newClientUuid();
    const requestPayload = {
      clientUuid,
      customerName: payload.custName,
      customerPhone: payload.custPhone,
      dueDays: payload.dueDays,
      dueDate: payload.dueDate,
      express: payload.express,
      discountPaise: payload.discountPaise,
      advancePayment: payload.advancePayment,
      lang,
      lines: payload.lines.map((l) => ({
        garmentId: l.garmentId,
        serviceId: l.serviceId,
        customName: l.customName,
        isCustom: l.isCustom,
        qty: l.qty,
        ratePaise: l.ratePaise
      }))
    };

    const queueOfflineBill = async () => {
      const local = buildLocalOfflineOrder({
        data: data!,
        lang,
        clientUuid,
        custName: payload.custName,
        custPhone: payload.custPhone,
        dueDate: payload.dueDate,
        express: payload.express,
        discountPaise: payload.discountPaise,
        advancePayment: payload.advancePayment,
        lines: payload.lines
      });
      await enqueueOutboxOp({
        shopId: data!.shop.id,
        clientOpId: newClientUuid(),
        opType: 'create_order',
        payload: requestPayload
      });
      setPendingSyncCount((c) => c + 1);
      setData((prev) =>
        prev
          ? {
              ...prev,
              orders: [local.order, ...prev.orders],
              labelTasks: local.labelTask ? [local.labelTask, ...prev.labelTasks] : prev.labelTasks
            }
          : prev
      );
      showToast(`Saved offline (${local.order.billNumber})`);
      return local.order;
    };

    if (!navigator.onLine) {
      return queueOfflineBill();
    }

    try {
      const res = await fetch('/api/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': data!.csrfToken
        },
        body: JSON.stringify(requestPayload)
      });

      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Failed to generate bill');
        return null;
      }

      const createdOrder = json.order as OrderDto;
      const createdLabel = json.labelTask ?? null;

      setData((prev) => {
        if (!prev) return prev;
        const nextCustomers =
          createdOrder.customerId && createdOrder.customerPhone
            ? [
                {
                  id: createdOrder.customerId,
                  name: createdOrder.customerName,
                  phone: createdOrder.customerPhone,
                  notes: ''
                },
                ...prev.customers.filter((c) => c.id !== createdOrder.customerId)
              ]
            : prev.customers;
        return {
          ...prev,
          counter: {
            ...prev.counter,
            nextValue: Math.max(prev.counter.nextValue + 1, createdOrder.billSeq + 1)
          },
          orders: [createdOrder, ...prev.orders.filter((o) => o.id !== createdOrder.id)],
          labelTasks: createdLabel
            ? [createdLabel, ...prev.labelTasks.filter((lt) => lt.id !== createdLabel.id)]
            : prev.labelTasks,
          customers: nextCustomers
        };
      });

      return createdOrder;
    } catch {
      return queueOfflineBill();
    }
  }

  async function handleRecordPayment(orderId: string, mode: PaymentMode, amountPaise: number) {
    const queueOfflinePayment = async () => {
      const target = data!.orders.find((o) => o.id === orderId);
      if (!target) return;
      const clientOpId = newClientUuid();
      await enqueueOutboxOp({
        shopId: data!.shop.id,
        clientOpId,
        opType: 'add_payment',
        payload: {
          ...(target.id.startsWith('temp-') && target.clientUuid
            ? { orderClientUuid: target.clientUuid }
            : { orderId: target.id }),
          mode,
          amountPaise
        }
      });
      setPendingSyncCount((c) => c + 1);
      const newPaid = target.paidPaise + amountPaise;
      const optimistic: OrderDto = {
        ...target,
        paidPaise: newPaid,
        balancePaise: Math.max(0, target.totalPaise - newPaid),
        paymentStatus: computePaymentStatus(target.totalPaise, newPaid),
        lastPaymentMode: mode,
        payments: [
          {
            id: `off-pay-${clientOpId}`,
            mode,
            amountPaise,
            isRefund: false,
            note: 'Queued offline',
            receivedAt: new Date().toISOString()
          },
          ...target.payments
        ]
      };
      setData((prev) =>
        prev
          ? { ...prev, orders: prev.orders.map((o) => (o.id === orderId ? optimistic : o)) }
          : prev
      );
      showToast('Payment queued offline');
    };

    if (!navigator.onLine || orderId.startsWith('temp-')) {
      await queueOfflinePayment();
      return;
    }

    try {
      const res = await fetch(`/api/v1/orders/${orderId}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': data!.csrfToken
        },
        body: JSON.stringify({ action: 'pay', mode, amountPaise })
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Payment failed');
        return;
      }
      const updated = json.order as OrderDto;
      setData((prev) =>
        prev
          ? { ...prev, orders: prev.orders.map((o) => (o.id === updated.id ? updated : o)) }
          : prev
      );
    } catch {
      await queueOfflinePayment();
    }
  }

  async function handleEditOrder(
    orderId: string,
    payload: {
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
    }
  ) {
    const res = await fetch(`/api/v1/orders/${orderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': data!.csrfToken
      },
      body: JSON.stringify({ action: 'edit_bill', lang, ...payload })
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Failed to update bill');
      return;
    }
    const updatedOrder = json.order as OrderDto;
    const updatedLabel = json.labelTask ?? null;
    const removedLabelOrderId = json.removedLabelOrderId as string | null;
    setData((prev) => {
      if (!prev) return prev;
      let nextLabels = prev.labelTasks;
      if (removedLabelOrderId) {
        nextLabels = nextLabels.filter((lt) => lt.orderId !== removedLabelOrderId);
      } else if (updatedLabel) {
        const exists = nextLabels.some((lt) => lt.id === updatedLabel.id);
        nextLabels = exists
          ? nextLabels.map((lt) => (lt.id === updatedLabel.id ? updatedLabel : lt))
          : [updatedLabel, ...nextLabels];
      }
      return {
        ...prev,
        orders: prev.orders.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)),
        labelTasks: nextLabels
      };
    });
    showToast(`Bill ${updatedOrder.billNumber} updated`);
  }

  async function handleCancelOrder(orderId: string, reason: string) {
    const res = await fetch(`/api/v1/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': data!.csrfToken
      },
      body: JSON.stringify({ reason })
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Cancel failed');
      return;
    }
    const cancelled = json.order as OrderDto;
    setData((prev) =>
      prev
        ? {
            ...prev,
            orders: prev.orders.map((o) => (o.id === cancelled.id ? cancelled : o)),
            labelTasks: prev.labelTasks.filter((lt) => lt.orderId !== cancelled.id)
          }
        : prev
    );
    showToast(`Bill ${cancelled.billNumber} cancelled`);
  }

  async function handleMarkUnpaid(orderId: string) {
    const res = await fetch(`/api/v1/orders/${orderId}/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': data!.csrfToken
      },
      body: JSON.stringify({ action: 'mark_unpaid' })
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Failed to mark unpaid');
      return;
    }
    const updated = json.order as OrderDto;
    setData((prev) =>
      prev ? { ...prev, orders: prev.orders.map((o) => (o.id === updated.id ? updated : o)) } : prev
    );
  }

  async function handleToggleDelivered(orderId: string, nextStatus: 'received' | 'delivered') {
    const queueOfflineStatus = async () => {
      const target = data!.orders.find((o) => o.id === orderId);
      if (!target) return;
      await enqueueOutboxOp({
        shopId: data!.shop.id,
        clientOpId: newClientUuid(),
        opType: 'update_order_status',
        payload: {
          ...(target.id.startsWith('temp-') && target.clientUuid
            ? { orderClientUuid: target.clientUuid }
            : { orderId: target.id }),
          status: nextStatus
        }
      });
      setPendingSyncCount((c) => c + 1);
      setData((prev) =>
        prev
          ? {
              ...prev,
              orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
            }
          : prev
      );
      showToast('Status queued offline');
    };

    if (!navigator.onLine || orderId.startsWith('temp-')) {
      await queueOfflineStatus();
      return;
    }

    try {
      const res = await fetch(`/api/v1/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': data!.csrfToken
        },
        body: JSON.stringify({ status: nextStatus })
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Failed to update status');
        return;
      }
      const updated = json.order as OrderDto;
      setData((prev) =>
        prev
          ? { ...prev, orders: prev.orders.map((o) => (o.id === updated.id ? updated : o)) }
          : prev
      );
    } catch {
      await queueOfflineStatus();
    }
  }

  async function handleToggleLabelItem(taskId: string, labelItemId: string) {
    const queueOfflineToggle = async () => {
      if (!taskId.startsWith('temp-')) {
        await enqueueOutboxOp({
          shopId: data!.shop.id,
          clientOpId: newClientUuid(),
          opType: 'toggle_label_item',
          payload: { labelTaskId: taskId, labelItemId }
        });
        setPendingSyncCount((c) => c + 1);
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              labelTasks: prev.labelTasks.map((lt) =>
                lt.id === taskId
                  ? {
                      ...lt,
                      items: lt.items.map((it) =>
                        it.id === labelItemId ? { ...it, checked: !it.checked } : it
                      )
                    }
                  : lt
              )
            }
          : prev
      );
    };

    if (!navigator.onLine || taskId.startsWith('temp-')) {
      await queueOfflineToggle();
      return;
    }

    try {
      const res = await fetch(`/api/v1/labels/${taskId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': data!.csrfToken
        },
        body: JSON.stringify({ action: 'toggle_item', labelItemId })
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Update failed');
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              labelTasks: prev.labelTasks.map((lt) => (lt.id === taskId ? json.labelTask : lt))
            }
          : prev
      );
    } catch {
      await queueOfflineToggle();
    }
  }

  async function handleSetTaskTagged(taskId: string, tagged: boolean) {
    const queueOfflineTag = async () => {
      if (!taskId.startsWith('temp-')) {
        await enqueueOutboxOp({
          shopId: data!.shop.id,
          clientOpId: newClientUuid(),
          opType: 'set_label_tagged',
          payload: { labelTaskId: taskId, tagged }
        });
        setPendingSyncCount((c) => c + 1);
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              labelTasks: prev.labelTasks.map((lt) =>
                lt.id === taskId
                  ? {
                      ...lt,
                      tagged,
                      items: lt.items.map((it) => ({ ...it, checked: tagged }))
                    }
                  : lt
              )
            }
          : prev
      );
    };

    if (!navigator.onLine || taskId.startsWith('temp-')) {
      await queueOfflineTag();
      return;
    }

    try {
      const res = await fetch(`/api/v1/labels/${taskId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': data!.csrfToken
        },
        body: JSON.stringify({ action: 'set_tagged', tagged })
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Update failed');
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              labelTasks: prev.labelTasks.map((lt) => (lt.id === taskId ? json.labelTask : lt))
            }
          : prev
      );
    } catch {
      await queueOfflineTag();
    }
  }

  async function handleUpdatePrice(garmentId: string, serviceId: string, pricePaise: number) {
    const res = await fetch('/api/v1/prices', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': data!.csrfToken
      },
      body: JSON.stringify({
        action: 'update',
        updates: [{ garmentId, serviceId, pricePaise }]
      })
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Price update failed');
      return;
    }
    setData((prev) =>
      prev ? { ...prev, catalog: { ...prev.catalog, prices: json.prices } } : prev
    );
  }

  async function handleResetDefaultPrices() {
    const res = await fetch('/api/v1/prices', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': data!.csrfToken
      },
      body: JSON.stringify({ action: 'reset_defaults' })
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Reset failed');
      return;
    }
    setData((prev) =>
      prev ? { ...prev, catalog: { ...prev.catalog, prices: json.prices } } : prev
    );
    showToast(t.pricesReset);
  }

  async function handleSaveSettings(payload: {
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
  }) {
    const res = await fetch('/api/v1/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': data!.csrfToken
      },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Failed to save settings');
      return;
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            shop: json.shop,
            config: json.config,
            counter: json.counter
          }
        : prev
    );
    showToast(t.settingsSaved);
  }

  async function handleNotifyOrder(order: OrderDto, type: 'ready' | 'unclaimed_reminder') {
    const res = await fetch(`/api/v1/orders/${order.id}/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': data!.csrfToken
      },
      body: JSON.stringify({ type })
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Failed to prepare WhatsApp message');
      return;
    }
    if (json.channel === 'wa_me' && json.deepLinkUrl) {
      window.open(json.deepLinkUrl, '_blank', 'noopener,noreferrer');
    } else {
      showToast('WhatsApp message sent');
    }
  }

  async function handleRestoreBackup(jsonText: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(jsonText);
      const res = await fetch('/api/v1/backup/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': data!.csrfToken
        },
        body: JSON.stringify(parsed)
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Backup restore failed');
        return false;
      }
      await refreshBootstrap();
      showToast(t.restoreSuccess);
      return true;
    } catch {
      showToast('Invalid JSON backup');
      return false;
    }
  }

  const sharedOpenOrder =
    view === 'dashboard' && openOrderId
      ? (data.orders.find((o) => o.id === openOrderId) ?? null)
      : null;

  return (
    <div className="app-shell">
      {view !== 'settings' ? (
        <Topbar
          shopName={data.shop.name}
          lang={lang}
          user={data.user}
          online={online}
          syncing={syncing}
          pendingSyncCount={pendingSyncCount}
          t={t}
          onChangeLang={handleChangeLang}
          onOpenPinSwitch={() => setPinModalOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
          onSyncNow={() => void syncPendingOps()}
        />
      ) : null}

      <div className="workspace-shell">
        <main className="main-area">
          {hydrating ? (
            <div className="skeleton-overlay" aria-hidden="true">
              <div className="skeleton-bar" />
            </div>
          ) : null}
          <div key={view} className="view-stage">
            {view === 'dashboard' ? (
              <DashboardView
                orders={data.orders}
                labelTasks={activeLabelTasks}
                todayIst={data.todayIst}
                isDesktop={isDesktop}
                canViewReports={data.user.role === 'owner' || data.user.role === 'manager'}
                search={dashSearch}
                searchInputRef={searchInputRef}
                t={t}
                onSearchChange={setDashSearch}
                onOpenOrder={setOpenOrderId}
                onOpenCustomers={() => setCustomersModalOpen(true)}
                onOpenReports={() => setReportsModalOpen(true)}
              />
            ) : view === 'orders' ? (
              <OrdersView
                orders={data.orders}
                todayIst={data.todayIst}
                unclaimedReminderDays={data.config.unclaimedReminderDays}
                isDesktop={isDesktop}
                openOrderId={openOrderId}
                shop={data.shop}
                shopName={data.shop.name}
                waTpl={data.config.waTpl}
                role={data.user.role}
                t={t}
                onOpenOrder={setOpenOrderId}
                onRecordPayment={handleRecordPayment}
                onMarkUnpaid={handleMarkUnpaid}
                onToggleDelivered={handleToggleDelivered}
                onEditOrder={(order) => setEditingOrder(order)}
                onCancelOrder={handleCancelOrder}
                onPrintOrder={() => {}}
                onNotifyOrder={handleNotifyOrder}
                onToast={showToast}
              />
            ) : view === 'labels' ? (
              <LabelsView
                labelTasks={activeLabelTasks}
                orders={data.orders}
                todayIst={data.todayIst}
                services={data.catalog.services}
                lang={lang}
                isDesktop={isDesktop}
                t={t}
                onToggleLabelItem={handleToggleLabelItem}
                onSetTaskTagged={handleSetTaskTagged}
              />
            ) : view === 'settings' ? (
              <SettingsView
                lang={lang}
                role={data.user.role}
                user={data.user}
                shop={data.shop}
                counter={data.counter}
                config={data.config}
                services={data.catalog.services}
                categories={data.catalog.categories}
                garments={data.catalog.garments}
                prices={data.catalog.prices}
                exportJsonText={exportJsonText}
                isDesktop={isDesktop}
                t={t}
                onChangeLang={handleChangeLang}
                onUpdatePrice={handleUpdatePrice}
                onResetDefaultPrices={handleResetDefaultPrices}
                onSaveSettings={handleSaveSettings}
                onOpenCatalogManager={() => setCatalogModalOpen(true)}
                onOpenAuditLog={() => setAuditModalOpen(true)}
                onOpenPinSwitch={() => setPinModalOpen(true)}
                onSignOut={async () => {
                  try {
                    await fetch('/api/v1/auth/logout', {
                      method: 'POST',
                      headers: { 'x-csrf-token': data.csrfToken }
                    });
                  } finally {
                    setData(null);
                  }
                }}
                onRestoreBackup={handleRestoreBackup}
                onToast={showToast}
              />
            ) : (
              <BillingView
                lang={lang}
                isDesktop={isDesktop}
                shop={data.shop}
                counter={data.counter}
                config={data.config}
                services={data.catalog.services}
                categories={data.catalog.categories}
                garments={data.catalog.garments}
                prices={data.catalog.prices}
                customers={data.customers}
                orders={data.orders}
                role={data.user.role}
                t={t}
                onGenerateBill={handleGenerateBill}
                onRecordPayment={handleRecordPayment}
                onMarkUnpaid={handleMarkUnpaid}
                onToggleDelivered={handleToggleDelivered}
                onEditOrder={(order) => setEditingOrder(order)}
                onCancelOrder={handleCancelOrder}
                onToast={showToast}
              />
            )}
          </div>
        </main>

        <BottomNav view={view} pendingTags={pendingTags} t={t} onSelect={setView} />
      </div>

      {sharedOpenOrder ? (
        <OrderDetailModal
          order={sharedOpenOrder}
          shop={data.shop}
          shopName={data.shop.name}
          role={data.user.role}
          busy={orderModalBusy}
          t={t}
          onClose={() => setOpenOrderId(null)}
          onRecordPayment={async (mode, amountPaise) => {
            setOrderModalBusy(true);
            try {
              await handleRecordPayment(sharedOpenOrder.id, mode, amountPaise);
            } finally {
              setOrderModalBusy(false);
            }
          }}
          onMarkUnpaid={async () => {
            setOrderModalBusy(true);
            try {
              await handleMarkUnpaid(sharedOpenOrder.id);
            } finally {
              setOrderModalBusy(false);
            }
          }}
          onToggleDelivered={async () => {
            setOrderModalBusy(true);
            try {
              const next = sharedOpenOrder.status === 'delivered' ? 'received' : 'delivered';
              await handleToggleDelivered(sharedOpenOrder.id, next);
              setOpenOrderId(null);
            } finally {
              setOrderModalBusy(false);
            }
          }}
          onEdit={() => setEditingOrder(sharedOpenOrder)}
          onToast={showToast}
          onCancel={async (reason) => {
            setOrderModalBusy(true);
            try {
              await handleCancelOrder(sharedOpenOrder.id, reason);
              setOpenOrderId(null);
            } finally {
              setOrderModalBusy(false);
            }
          }}
        />
      ) : null}

      <CustomersModal
        open={customersModalOpen}
        csrfToken={data.csrfToken}
        t={t}
        onClose={() => setCustomersModalOpen(false)}
        onOpenOrder={(orderId) => {
          setView('orders');
          setOpenOrderId(orderId);
        }}
        onToast={showToast}
      />

      {editingOrder ? (
        <EditBillModal
          order={editingOrder}
          lang={lang}
          config={data.config}
          services={data.catalog.services}
          garments={data.catalog.garments}
          t={t}
          onClose={() => setEditingOrder(null)}
          onSave={(payload) => handleEditOrder(editingOrder.id, payload)}
        />
      ) : null}

      <CatalogManagerModal
        open={catalogModalOpen}
        lang={lang}
        csrfToken={data.csrfToken}
        services={data.catalog.services}
        categories={data.catalog.categories}
        garments={data.catalog.garments}
        t={t}
        onClose={() => setCatalogModalOpen(false)}
        onCatalogUpdated={(next) =>
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  catalog: {
                    services: next.services ?? prev.catalog.services,
                    categories: next.categories ?? prev.catalog.categories,
                    garments: next.garments ?? prev.catalog.garments,
                    prices: next.prices
                      ? [...prev.catalog.prices, ...next.prices]
                      : prev.catalog.prices
                  }
                }
              : prev
          )
        }
        onToast={showToast}
      />

      <AuditLogModal open={auditModalOpen} t={t} onClose={() => setAuditModalOpen(false)} />

      <ReportsModal
        open={reportsModalOpen}
        shopName={data.shop.name}
        t={t}
        onClose={() => setReportsModalOpen(false)}
      />

      <CommandPaletteModal
        open={commandOpen}
        orders={data.orders}
        canViewReports={data.user.role === 'owner' || data.user.role === 'manager'}
        t={t}
        onClose={() => setCommandOpen(false)}
        onSelectView={setView}
        onOpenOrder={(orderId) => {
          setView('orders');
          setOpenOrderId(orderId);
        }}
        onOpenCustomers={() => setCustomersModalOpen(true)}
        onOpenReports={() => setReportsModalOpen(true)}
        onOpenPinSwitch={() => setPinModalOpen(true)}
      />

      <PinSwitchModal
        open={pinModalOpen}
        user={data.user}
        csrfToken={data.csrfToken}
        t={t}
        onClose={() => setPinModalOpen(false)}
        onSwitched={(nextUser, nextCsrf) => {
          setData((prev) => (prev ? { ...prev, user: nextUser, csrfToken: nextCsrf } : prev));
          showToast(`${nextUser.name} (${nextUser.role})`);
        }}
        onSignedOut={() => {
          setPinModalOpen(false);
          setData(null);
        }}
      />

      {toastMsg ? (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
}
