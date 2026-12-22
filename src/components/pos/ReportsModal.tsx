import React, { useEffect, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr, paiseToRupeesNumber } from '@/lib/money';

type Period = 'daily' | 'weekly' | 'monthly';

interface ReportPayload {
  period: Period;
  startIst: string;
  endIst: string;
  orderCount: number;
  totalBilledPaise: number;
  collectedInPeriodPaise: number;
  pendingPaise: number;
  paymentModeSplit: { Cash: number; UPI: number; Card: number };
  byService: Array<{
    serviceCode: string;
    serviceName: string;
    itemQty: number;
    revenuePaise: number;
  }>;
  topCustomers: Array<{
    name: string;
    phone: string;
    orderCount: number;
    totalPaise: number;
    duesPaise: number;
  }>;
  overdueCount: number;
  unclaimedCount: number;
  unclaimedThresholdDays: number;
}

export function ReportsModal({
  open,
  shopName,
  t,
  onClose
}: {
  open: boolean;
  shopName: string;
  t: Translations;
  onClose: () => void;
}) {
  const [period, setPeriod] = useState<Period>('daily');
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(`/api/v1/reports?period=${period}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.report) setReport(json.report);
      })
      .finally(() => setLoading(false));
  }, [open, period]);

  if (!open) return null;

  async function downloadPdf() {
    if (!report) return;
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 44;
    const line = (txt: string, bold = false, size = 11) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.text(txt, 40, y);
      y += size + 7;
      if (y > 780) {
        doc.addPage();
        y = 44;
      }
    };

    line(`${shopName} — ${report.period.toUpperCase()} REPORT`, true, 16);
    line(`Period (IST): ${report.startIst} to ${report.endIst}`, false, 11);
    y += 8;

    line(`Bills: ${report.orderCount}`, true);
    line(`Total Billed: Rs ${paiseToRupeesNumber(report.totalBilledPaise).toFixed(2)}`);
    line(`Collected (Period): Rs ${paiseToRupeesNumber(report.collectedInPeriodPaise).toFixed(2)}`);
    line(`Pending Balance: Rs ${paiseToRupeesNumber(report.pendingPaise).toFixed(2)}`);
    line(
      `Modes: Cash Rs ${paiseToRupeesNumber(report.paymentModeSplit.Cash).toFixed(2)} | UPI Rs ${paiseToRupeesNumber(report.paymentModeSplit.UPI).toFixed(2)} | Card Rs ${paiseToRupeesNumber(report.paymentModeSplit.Card).toFixed(2)}`
    );
    line(
      `Overdue: ${report.overdueCount} | Unclaimed (${report.unclaimedThresholdDays}d+): ${report.unclaimedCount}`
    );
    y += 8;

    line('By Service:', true, 12);
    for (const s of report.byService) {
      line(
        `  ${s.serviceName} (${s.serviceCode}): ${s.itemQty} pcs — Rs ${paiseToRupeesNumber(s.revenuePaise).toFixed(2)}`
      );
    }
    y += 8;

    line('Top Customers:', true, 12);
    for (const c of report.topCustomers) {
      line(
        `  ${c.name}${c.phone ? ` (${c.phone})` : ''}: ${c.orderCount} bills — Rs ${paiseToRupeesNumber(c.totalPaise).toFixed(2)} (Due Rs ${paiseToRupeesNumber(c.duesPaise).toFixed(2)})`
      );
    }

    doc.save(`qdc-report-${report.period}-${report.endIst}.pdf`);
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box" style={{ maxWidth: 560 }} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{t.reportsBtn}</h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <PosIcon name="x" size={17} strokeWidth={2.2} />
          </button>
        </div>

        <div className="modal-body">
          <div
            className="seg-toggle"
            style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}
            role="tablist"
          >
            {(
              [
                ['daily', t.dailyLbl],
                ['weekly', t.weeklyLbl],
                ['monthly', t.monthlyLbl]
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={period === key}
                className={`seg-btn ${period === key ? 'active' : ''}`}
                style={{ height: 38, fontSize: 13 }}
                onClick={() => setPeriod(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {loading || !report ? (
            <div className="hint" style={{ textAlign: 'center' }}>
              Loading...
            </div>
          ) : (
            <>
              <div className="hint" style={{ textAlign: 'center', margin: 0 }}>
                {report.startIst} → {report.endIst} (IST)
              </div>

              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <div className="stat-card">
                  <div className="stat-val">{formatInr(report.totalBilledPaise)}</div>
                  <div className="stat-lbl">
                    {t.total} ({report.orderCount})
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-val" style={{ color: 'var(--green)' }}>
                    {formatInr(report.collectedInPeriodPaise)}
                  </div>
                  <div className="stat-lbl">{t.collectedLbl}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-val" style={{ color: 'var(--amber)' }}>
                    {formatInr(report.pendingPaise)}
                  </div>
                  <div className="stat-lbl">{t.unpaidAmt}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-val" style={{ color: 'var(--red)' }}>
                    {report.overdueCount} / {report.unclaimedCount}
                  </div>
                  <div className="stat-lbl">
                    {t.overdue} / {report.unclaimedThresholdDays}d+
                  </div>
                </div>
              </div>

              <div className="pay-box">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-around',
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: 13,
                    fontWeight: 600
                  }}
                >
                  <span>
                    {t.cash}: {formatInr(report.paymentModeSplit.Cash)}
                  </span>
                  <span>
                    {t.upi}: {formatInr(report.paymentModeSplit.UPI)}
                  </span>
                  <span>
                    {t.card}: {formatInr(report.paymentModeSplit.Card)}
                  </span>
                </div>
              </div>

              {report.byService.length > 0 ? (
                <div className="pay-box">
                  <div className="lbl" style={{ margin: 0 }}>
                    {t.byServiceLbl}
                  </div>
                  {(() => {
                    const maxRev = Math.max(1, ...report.byService.map((s) => s.revenuePaise));
                    return report.byService.map((s) => (
                      <div key={s.serviceCode}>
                        <div className="pay-history-row" style={{ fontSize: 13 }}>
                          <span>
                            {s.serviceName} ({s.itemQty})
                          </span>
                          <strong>{formatInr(s.revenuePaise)}</strong>
                        </div>
                        <div className="report-bar-track">
                          <div
                            className="report-bar-fill"
                            style={{ width: `${Math.round((s.revenuePaise / maxRev) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              ) : null}

              {report.topCustomers.length > 0 ? (
                <div className="pay-box">
                  <div className="lbl" style={{ margin: 0 }}>
                    {t.topCustomersLbl}
                  </div>
                  {report.topCustomers.slice(0, 5).map((c, idx) => (
                    <div
                      key={`${c.name}-${idx}`}
                      className="pay-history-row"
                      style={{ fontSize: 13 }}
                    >
                      <span>
                        {c.name} ({c.orderCount})
                      </span>
                      <strong>{formatInr(c.totalPaise)}</strong>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="modal-foot">
          <div className="row-2">
            <a
              className="btn-outline"
              style={{ height: 48, textDecoration: 'none' }}
              href={`/api/v1/reports/export?period=${period}`}
              download
            >
              {t.exportCsv}
            </a>
            <button type="button" className="btn-primary" disabled={!report} onClick={downloadPdf}>
              {t.exportPdf}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
