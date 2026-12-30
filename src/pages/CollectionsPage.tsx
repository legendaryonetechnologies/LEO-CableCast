import { useCallback, useMemo, useState } from 'react';
import { Plus, Download, Wallet, RotateCcw, FileSpreadsheet, FileText } from 'lucide-react';
import { PaginationBar, SortHeader, useTableControls } from '../components/TableControls';
import { exportExcel, exportPdf } from '../domain/exporters';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  humanize,
  inputCls,
  Modal,
  PageHeader,
  statusTone,
} from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { can } from '../domain/permissions';
import { downloadCsv, formatDisplayDate, formatINR, roundCurrency } from '../domain/calculations';
import { collectionSchema } from '../domain/validation';
import type { CollectionMode, CollectionRecord } from '../domain/types';

export function CollectionsPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reverseTarget, setReverseTarget] = useState<CollectionRecord | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const currentRole = useAppStore((s) => s.currentRole);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const invoices = useAppStore((s) => s.invoices);
  const collections = useAppStore((s) => s.collections);
  const settings = useAppStore((s) => s.settings);
  const recordCollection = useAppStore((s) => s.recordCollection);
  const reverseCollection = useAppStore((s) => s.reverseCollection);
  const pushToast = useAppStore((s) => s.pushToast);

  const canCreate = can(currentRole, 'collections', 'create');
  const canApprove = can(currentRole, 'collections', 'approve');
  const canExport = can(currentRole, 'collections', 'export');

  const openInvoices = invoices.filter(
    (i) =>
      !i.archived &&
      i.balance > 0 &&
      !['void', 'draft', 'paid'].includes(i.status) &&
      (activeBranchId === 'ALL' || i.branchId === activeBranchId)
  );

  const [form, setForm] = useState({
    invoiceId: openInvoices[0]?.id ?? '',
    amount: openInvoices[0]?.balance ?? 0,
    mode: 'upi_demo' as CollectionMode,
    collectorAlias: 'R. Senthil',
    receiptDate: '2026-12-30',
    note: '',
  });

  const scopedCollections = useMemo(
    () => collections.filter((c) => activeBranchId === 'ALL' || c.branchId === activeBranchId),
    [collections, activeBranchId]
  );

  const getSortVal = useCallback((c: CollectionRecord, key: string) => {
    switch (key) {
      case 'ref': return c.ref;
      case 'collectorAlias': return c.collectorAlias;
      case 'amount': return c.amount;
      case 'receiptDate': return c.receiptDate;
      case 'status': return c.status;
      default: return c.receiptDate;
    }
  }, []);
  const table = useTableControls(scopedCollections, getSortVal, 'receiptDate', 8);

  const collectorSummary = useMemo(() => {
    const map = new Map<string, { alias: string; receipts: number; amount: number }>();
    for (const c of scopedCollections.filter((r) => r.status === 'recorded')) {
      const prev = map.get(c.collectorAlias) ?? { alias: c.collectorAlias, receipts: 0, amount: 0 };
      prev.receipts += 1;
      prev.amount = roundCurrency(prev.amount + c.amount);
      map.set(c.collectorAlias, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [scopedCollections]);

  const totalCollected = roundCurrency(
    scopedCollections.filter((c) => c.status === 'recorded').reduce((s, c) => s + c.amount, 0)
  );
  const totalOpenBalance = roundCurrency(openInvoices.reduce((s, i) => s + i.balance, 0));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = collectionSchema.safeParse({ ...form, amount: Number(form.amount) });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      setErrors(errs);
      return;
    }
    const res = recordCollection(parsed.data);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Receipt blocked', description: res.error });
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Collections & Collector Ledger"
        subtitle="Simulated local collection receipts only — no external payment gateway or bank transfers."
        actions={
          <>
            {canExport && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  downloadCsv(
                    'leo-cablecast-collections.csv',
                    ['Receipt Ref', 'Date', 'Collector', 'Area', 'Invoice', 'Subscriber', 'Amount', 'Mode', 'Status'],
                    scopedCollections.map((c) => [
                      c.ref,
                      c.receiptDate,
                      c.collectorAlias,
                      c.areaLabel,
                      c.invoiceRef,
                      c.subscriberAlias,
                      c.amount,
                      c.mode,
                      c.status,
                    ])
                  );
                  pushToast({ tone: 'success', title: 'Exported collections CSV' });
                }}
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            )}
            {canExport && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    exportExcel(
                      'leo-cablecast-collections.xlsx',
                      'Collections',
                      ['Receipt Ref', 'Date', 'Collector', 'Area', 'Invoice', 'Subscriber', 'Amount', 'Mode', 'Status'],
                      scopedCollections.map((c) => [c.ref, c.receiptDate, c.collectorAlias, c.areaLabel, c.invoiceRef, c.subscriberAlias, c.amount, c.mode, c.status])
                    );
                    pushToast({ tone: 'success', title: 'Exported collections Excel (.xlsx)' });
                  }}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    exportPdf({
                      filename: 'leo-cablecast-collections.pdf',
                      title: 'Collections Ledger',
                      subtitle: `Rows: ${scopedCollections.length}`,
                      headers: ['Receipt', 'Date', 'Collector', 'Invoice', 'Subscriber', 'Amount', 'Status'],
                      rows: scopedCollections.map((c) => [c.ref, c.receiptDate, c.collectorAlias, c.invoiceRef, c.subscriberAlias, c.amount, humanize(c.status)]),
                    });
                    pushToast({ tone: 'success', title: 'Exported collections PDF' });
                  }}
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </Button>
              </>
            )}
            {canCreate && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setErrors({});
                  setForm({
                    invoiceId: openInvoices[0]?.id ?? '',
                    amount: openInvoices[0]?.balance ?? 0,
                    mode: 'upi_demo',
                    collectorAlias: 'R. Senthil',
                    receiptDate: '2026-12-30',
                    note: '',
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Record Collection
              </Button>
            )}
          </>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-graphite-500">Total Collected (Recorded)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatINR(totalCollected, settings.currencySymbol)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-graphite-500">Open Invoice Balance</p>
          <p className="mt-1 text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatINR(totalOpenBalance, settings.currencySymbol)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-graphite-500">Active Collectors in Ledger</p>
          <p className="mt-1 text-2xl font-bold text-brand-violet-600 tabular-nums dark:text-brand-violet-400">
            {collectorSummary.length}
          </p>
        </Card>
      </div>

      {/* Collector Breakdown */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {collectorSummary.map((c) => (
          <Card key={c.alias} className="p-3.5">
            <p className="text-xs font-semibold text-graphite-900 dark:text-white">{c.alias}</p>
            <p className="mt-1 text-lg font-bold text-brand-gold-600 tabular-nums dark:text-brand-gold-400">
              {formatINR(c.amount, settings.currencySymbol)}
            </p>
            <p className="text-[11px] text-graphite-500">{c.receipts} receipt(s)</p>
          </Card>
        ))}
      </div>

      {scopedCollections.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="No collection receipts recorded"
          description="Record a simulated collection against any open cycle invoice."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-graphite-200 bg-graphite-50 text-graphite-600 dark:border-graphite-800 dark:bg-graphite-950 dark:text-graphite-400">
                <tr>
                  <SortHeader label="Receipt" sortKey="ref" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Collector / Area" sortKey="collectorAlias" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Subscriber</th>
                  <th className="px-4 py-3 font-semibold">Mode</th>
                  <SortHeader label="Amount" sortKey="amount" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Date" sortKey="receiptDate" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Status" sortKey="status" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {table.paged.map((c) => (
                  <tr key={c.id} className="hover:bg-graphite-50/70 dark:hover:bg-graphite-800/40">
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-brand-violet-600">{c.ref}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-graphite-900 dark:text-white">{c.collectorAlias}</p>
                      <p className="text-[10px] text-graphite-500">{c.areaLabel}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">{c.invoiceRef}</td>
                    <td className="px-4 py-3">{c.subscriberAlias}</td>
                    <td className="px-4 py-3">{humanize(c.mode)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">
                      {formatINR(c.amount, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDisplayDate(c.receiptDate)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(c.status)}>{humanize(c.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canApprove && c.status === 'recorded' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setReverseTarget(c);
                            setReverseReason('');
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Reverse
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={table.page}
            totalPages={table.totalPages}
            totalItems={table.totalItems}
            pageSize={table.pageSize}
            onPageChange={table.setPage}
            onPageSizeChange={table.setPageSize}
          />
        </Card>
      )}

      {/* Record Collection Modal */}
      <Modal open={modalOpen} title="Record Collection Receipt (Demo)" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="Open Invoice" required error={errors.invoiceId}>
            <select
              className={inputCls}
              value={form.invoiceId}
              onChange={(e) => {
                const inv = openInvoices.find((i) => i.id === e.target.value);
                setForm({ ...form, invoiceId: e.target.value, amount: inv?.balance ?? 0 });
              }}
            >
              <option value="">— Select open invoice —</option>
              {openInvoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.ref} · {i.subscriberAlias} (Bal: {formatINR(i.balance, settings.currencySymbol)})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Amount (INR)" required error={errors.amount}>
              <input type="number" step="0.01" className={inputCls} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
            </Field>
            <Field label="Payment Mode (Demo)">
              <select className={inputCls} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as CollectionMode })}>
                <option value="upi_demo">UPI (Demo)</option>
                <option value="cash_demo">Cash (Demo)</option>
                <option value="bank_demo">Bank Transfer (Demo)</option>
                <option value="cheque_demo">Cheque (Demo)</option>
              </select>
            </Field>
            <Field label="Collector Alias" required error={errors.collectorAlias}>
              <input className={inputCls} value={form.collectorAlias} onChange={(e) => setForm({ ...form, collectorAlias: e.target.value })} />
            </Field>
            <Field label="Receipt Date" required>
              <input type="date" className={inputCls} value={form.receiptDate} onChange={(e) => setForm({ ...form, receiptDate: e.target.value })} />
            </Field>
          </div>
          <Field label="Note">
            <input className={inputCls} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Demo receipt remark" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Record Receipt</Button>
          </div>
        </form>
      </Modal>

      {/* Reverse Receipt Modal */}
      <Modal open={!!reverseTarget} title={`Reverse ${reverseTarget?.ref ?? ''}`} onClose={() => setReverseTarget(null)}>
        <div className="space-y-3">
          <Field label="Reversal Reason" required>
            <textarea rows={2} className={inputCls} value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReverseTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!reverseTarget || !reverseReason.trim()) return;
                const res = reverseCollection(reverseTarget.id, reverseReason);
                if (!res.ok) pushToast({ tone: 'error', title: 'Blocked', description: res.error });
                else setReverseTarget(null);
              }}
            >
              Confirm Reversal
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
