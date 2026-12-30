import { useMemo, useState } from 'react';
import { Download, Printer, FileSpreadsheet, FileText } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, humanize, PageHeader, statusTone } from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { downloadCsv, formatDisplayDate, formatINR, roundCurrency } from '../domain/calculations';
import { exportExcel, exportPdf } from '../domain/exporters';

export function ReportsPage() {
  const [reportType, setReportType] = useState<'billing' | 'collections' | 'stb' | 'tickets'>('billing');

  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const branches = useAppStore((s) => s.branches);
  const invoices = useAppStore((s) => s.invoices);
  const collections = useAppStore((s) => s.collections);
  const boxes = useAppStore((s) => s.boxes);
  const tickets = useAppStore((s) => s.tickets);
  const subscribers = useAppStore((s) => s.subscribers);
  const settings = useAppStore((s) => s.settings);
  const pushToast = useAppStore((s) => s.pushToast);

  const inBranch = (bid: string) => activeBranchId === 'ALL' || bid === activeBranchId;

  const billingRows = useMemo(
    () => invoices.filter((i) => !i.archived && inBranch(i.branchId)),
    [invoices, activeBranchId]
  );
  const collectionRows = useMemo(
    () => collections.filter((c) => inBranch(c.branchId)),
    [collections, activeBranchId]
  );
  const stbRows = useMemo(
    () => boxes.filter((b) => !b.archived && inBranch(b.branchId)),
    [boxes, activeBranchId]
  );
  const ticketRows = useMemo(
    () => tickets.filter((t) => !t.archived && inBranch(t.branchId)),
    [tickets, activeBranchId]
  );

  const chartData = useMemo(() => {
    if (reportType === 'billing') {
      return branches
        .filter((b) => inBranch(b.id))
        .map((b) => ({
          name: b.code,
          value: roundCurrency(
            billingRows.filter((i) => i.branchId === b.id && i.status !== 'void').reduce((s, i) => s + i.totalAmount, 0)
          ),
        }));
    }
    if (reportType === 'collections') {
      return branches
        .filter((b) => inBranch(b.id))
        .map((b) => ({
          name: b.code,
          value: roundCurrency(
            collectionRows.filter((c) => c.branchId === b.id && c.status === 'recorded').reduce((s, c) => s + c.amount, 0)
          ),
        }));
    }
    if (reportType === 'stb') {
      return ['in_stock', 'assigned', 'returned', 'faulty'].map((st) => ({
        name: humanize(st),
        value: stbRows.filter((b) => b.status === st).length,
      }));
    }
    return ['open', 'scheduled', 'in_progress', 'on_hold', 'resolved', 'closed'].map((st) => ({
      name: humanize(st),
      value: ticketRows.filter((t) => t.status === st).length,
    }));
  }, [reportType, branches, billingRows, collectionRows, stbRows, ticketRows, activeBranchId]);

  const getReportData = () => {
    if (reportType === 'billing') {
      return {
        title: 'Billing Summary',
        headers: ['Ref', 'Subscriber', 'Cycle', 'Subtotal', 'Tax', 'Total', 'Paid', 'Balance', 'Due Date', 'Status'],
        rows: billingRows.map((i) => [i.ref, i.subscriberAlias, i.cycleLabel, i.subtotal, i.taxAmount, i.totalAmount, i.amountPaid, i.balance, i.dueDate, i.status]),
      };
    }
    if (reportType === 'collections') {
      return {
        title: 'Collections Ledger',
        headers: ['Receipt', 'Date', 'Collector', 'Invoice', 'Subscriber', 'Mode', 'Amount', 'Status'],
        rows: collectionRows.map((c) => [c.ref, c.receiptDate, c.collectorAlias, c.invoiceRef, c.subscriberAlias, c.mode, c.amount, c.status]),
      };
    }
    if (reportType === 'stb') {
      return {
        title: 'STB Inventory Report',
        headers: ['Ref', 'Device ID', 'Model', 'Condition', 'Status', 'Supplier', 'Value'],
        rows: stbRows.map((b) => [b.ref, b.deviceId, b.model, b.condition, b.status, b.supplier, b.purchaseValue]),
      };
    }
    return {
      title: 'Service Turnaround Report',
      headers: ['Ref', 'Connection', 'Type', 'Priority', 'Date', 'Technician', 'Status'],
      rows: ticketRows.map((t) => [t.ref, t.connectionId, t.requestType, t.priority, t.scheduledDate, t.technicianAlias, t.status]),
    };
  };

  const exportCurrent = () => {
    const data = getReportData();
    downloadCsv(`leo-cablecast-${reportType}-report.csv`, data.headers, data.rows);
    pushToast({ tone: 'success', title: `Exported ${reportType} report CSV` });
  };

  const exportCurrentExcel = () => {
    const data = getReportData();
    exportExcel(`leo-cablecast-${reportType}-report.xlsx`, data.title, data.headers, data.rows);
    pushToast({ tone: 'success', title: `Exported ${reportType} Excel (.xlsx)` });
  };

  const exportCurrentPdf = () => {
    const data = getReportData();
    exportPdf({
      filename: `leo-cablecast-${reportType}-report.pdf`,
      title: data.title,
      subtitle: `Rows: ${data.rows.length} · Currency: ${settings.currencyCode}`,
      headers: data.headers,
      rows: data.rows,
    });
    pushToast({ tone: 'success', title: `Exported ${reportType} PDF` });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports Centre"
        subtitle="Summary figures reconcile directly with the filtered underlying rows and CSV exports."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
            <Button variant="secondary" size="sm" onClick={exportCurrent}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={exportCurrentExcel}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button variant="primary" size="sm" onClick={exportCurrentPdf}>
              <FileText className="h-3.5 w-3.5" /> PDF
            </Button>
          </>
        }
      />

      <div className="inline-flex flex-wrap rounded-lg border border-graphite-200 bg-white p-1 dark:border-graphite-800 dark:bg-graphite-900">
        {[
          { id: 'billing', label: 'Billing Summary' },
          { id: 'collections', label: 'Collections Ledger' },
          { id: 'stb', label: 'STB Inventory' },
          { id: 'tickets', label: 'Service Turnaround' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setReportType(t.id as typeof reportType)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              reportType === t.id ? 'bg-brand-violet-600 text-white' : 'text-graphite-600 dark:text-graphite-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-semibold text-graphite-900 dark:text-white">
          {humanize(reportType)} Overview
        </h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d7d8e0" opacity={0.4} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="value" fill="#7c3aed" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          {reportType === 'billing' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-950 border-b border-graphite-200 dark:border-graphite-800">
                <tr>
                  <th className="px-4 py-2.5">Ref</th>
                  <th className="px-4 py-2.5">Subscriber</th>
                  <th className="px-4 py-2.5">Cycle</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {billingRows.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-2.5 font-mono">{i.ref}</td>
                    <td className="px-4 py-2.5">{i.subscriberAlias}</td>
                    <td className="px-4 py-2.5">{i.cycleLabel}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(i.totalAmount, settings.currencySymbol)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(i.balance, settings.currencySymbol)}</td>
                    <td className="px-4 py-2.5"><Badge tone={statusTone(i.status)}>{humanize(i.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'collections' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-950 border-b border-graphite-200 dark:border-graphite-800">
                <tr>
                  <th className="px-4 py-2.5">Receipt</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Collector</th>
                  <th className="px-4 py-2.5">Invoice</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {collectionRows.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-mono">{c.ref}</td>
                    <td className="px-4 py-2.5">{formatDisplayDate(c.receiptDate)}</td>
                    <td className="px-4 py-2.5">{c.collectorAlias}</td>
                    <td className="px-4 py-2.5 font-mono">{c.invoiceRef}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(c.amount, settings.currencySymbol)}</td>
                    <td className="px-4 py-2.5"><Badge tone={statusTone(c.status)}>{humanize(c.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'stb' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-950 border-b border-graphite-200 dark:border-graphite-800">
                <tr>
                  <th className="px-4 py-2.5">Device ID</th>
                  <th className="px-4 py-2.5">Model</th>
                  <th className="px-4 py-2.5">Subscriber</th>
                  <th className="px-4 py-2.5">Condition</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {stbRows.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-2.5 font-mono">{b.deviceId}</td>
                    <td className="px-4 py-2.5">{b.model}</td>
                    <td className="px-4 py-2.5">{subscribers.find((s) => s.id === b.assignedSubscriberId)?.alias ?? 'Unassigned'}</td>
                    <td className="px-4 py-2.5">{humanize(b.condition)}</td>
                    <td className="px-4 py-2.5"><Badge tone={statusTone(b.status)}>{humanize(b.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'tickets' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-950 border-b border-graphite-200 dark:border-graphite-800">
                <tr>
                  <th className="px-4 py-2.5">Ref</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Technician</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {ticketRows.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-2.5 font-mono">{t.ref}</td>
                    <td className="px-4 py-2.5">{humanize(t.requestType)}</td>
                    <td className="px-4 py-2.5">{formatDisplayDate(t.scheduledDate)}</td>
                    <td className="px-4 py-2.5">{t.technicianAlias}</td>
                    <td className="px-4 py-2.5"><Badge tone={statusTone(t.priority)}>{humanize(t.priority)}</Badge></td>
                    <td className="px-4 py-2.5"><Badge tone={statusTone(t.status)}>{humanize(t.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}
