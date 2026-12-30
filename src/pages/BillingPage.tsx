import { useCallback, useMemo, useState } from 'react';
import { Plus, Printer, ReceiptIndianRupee, Check, X, ArrowRightLeft } from 'lucide-react';
import { PaginationBar, SortHeader, useTableControls } from '../components/TableControls';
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
import { BrandLogo } from '../components/BrandLogo';
import { useAppStore } from '../store/useAppStore';
import { can } from '../domain/permissions';
import { computeInvoiceTotals, formatDisplayDate, formatINR, roundCurrency } from '../domain/calculations';
import { invoiceCreateSchema } from '../domain/validation';
import type { Invoice } from '../domain/types';

export function BillingPage() {
  const [tab, setTab] = useState<'invoices' | 'plan_changes'>('invoices');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewInv, setPreviewInv] = useState<Invoice | null>(null);
  const [voidTarget, setVoidTarget] = useState<Invoice | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const [pcrOpen, setPcrOpen] = useState(false);
  const [pcrForm, setPcrForm] = useState({
    subscriberId: '',
    toPackageId: '',
    effectiveDate: '2026-12-31',
    reason: '',
  });

  const currentRole = useAppStore((s) => s.currentRole);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const subscribers = useAppStore((s) => s.subscribers);
  const packages = useAppStore((s) => s.packages);
  const invoices = useAppStore((s) => s.invoices);
  const planChanges = useAppStore((s) => s.planChanges);
  const settings = useAppStore((s) => s.settings);
  const createInvoice = useAppStore((s) => s.createInvoice);
  const postDraftInvoice = useAppStore((s) => s.postDraftInvoice);
  const voidInvoice = useAppStore((s) => s.voidInvoice);
  const createPlanChangeRequest = useAppStore((s) => s.createPlanChangeRequest);
  const reviewPlanChange = useAppStore((s) => s.reviewPlanChange);
  const pushToast = useAppStore((s) => s.pushToast);

  const canCreate = can(currentRole, 'billing', 'create');
  const canApprove = can(currentRole, 'billing', 'approve');

  const [invForm, setInvForm] = useState({
    subscriberId: subscribers.find((s) => !s.archived && s.status !== 'disconnected')?.id ?? '',
    cycleLabel: 'Jan 2027',
    cycleStart: '2027-01-01',
    cycleEnd: '2027-01-31',
    dueDate: '2027-01-15',
    extraFee: 0,
    discountAmount: 0,
    taxRatePercent: settings.defaultTaxRatePercent,
    changeRequestNote: '',
    asDraft: false,
  });

  const selectedSub = subscribers.find((s) => s.id === invForm.subscriberId);
  const selectedPkg = packages.find((p) => p.id === selectedSub?.packageId);
  const previewTotals = computeInvoiceTotals({
    lineItems: selectedPkg
      ? [{ id: 'p', description: selectedPkg.name, quantity: 1, rate: selectedPkg.price, amount: selectedPkg.price }]
      : [],
    extraFee: Number(invForm.extraFee),
    discountAmount: Number(invForm.discountAmount),
    taxRatePercent: Number(invForm.taxRatePercent),
  });

  const filteredInvoices = useMemo(
    () =>
      invoices.filter((i) => {
        if (i.archived) return false;
        if (activeBranchId !== 'ALL' && i.branchId !== activeBranchId) return false;
        if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
        return true;
      }),
    [invoices, activeBranchId, statusFilter]
  );

  const getSortVal = useCallback((i: Invoice, key: string) => {
    switch (key) {
      case 'ref': return i.ref;
      case 'subscriberAlias': return i.subscriberAlias;
      case 'totalAmount': return i.totalAmount;
      case 'dueDate': return i.dueDate;
      case 'status': return i.status;
      default: return i.ref;
    }
  }, []);
  const table = useTableControls(filteredInvoices, getSortVal, 'dueDate', 8);

  const totalOutstanding = roundCurrency(
    filteredInvoices.filter((i) => i.status !== 'void').reduce((s, i) => s + i.balance, 0)
  );

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = invoiceCreateSchema.safeParse({
      ...invForm,
      extraFee: Number(invForm.extraFee),
      discountAmount: Number(invForm.discountAmount),
      taxRatePercent: Number(invForm.taxRatePercent),
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      setErrors(errs);
      return;
    }
    const res = createInvoice({ ...parsed.data, asDraft: invForm.asDraft });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Duplicate / Invalid bill', description: res.error });
      return;
    }
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Renewals & Billing"
        subtitle="One local invoice per subscriber cycle with snapshot rates and configurable GST (Demo). No real payments."
        actions={
          canCreate && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const sub = subscribers.find((s) => !s.archived && s.status !== 'disconnected');
                  setPcrForm({
                    subscriberId: sub?.id ?? '',
                    toPackageId: packages.find((p) => p.active && p.id !== sub?.packageId)?.id ?? '',
                    effectiveDate: '2026-12-31',
                    reason: '',
                  });
                  setPcrOpen(true);
                }}
              >
                <ArrowRightLeft className="h-3.5 w-3.5" /> Plan Change
              </Button>
              <Button variant="primary" size="sm" onClick={() => { setErrors({}); setCreateOpen(true); }}>
                <Plus className="h-3.5 w-3.5" /> Generate Cycle Bill
              </Button>
            </>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-graphite-200 bg-white p-1 dark:border-graphite-800 dark:bg-graphite-900">
          <button
            type="button"
            onClick={() => setTab('invoices')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === 'invoices' ? 'bg-brand-violet-600 text-white' : 'text-graphite-600 dark:text-graphite-300'
            }`}
          >
            Cycle Invoices ({filteredInvoices.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('plan_changes')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === 'plan_changes' ? 'bg-brand-violet-600 text-white' : 'text-graphite-600 dark:text-graphite-300'
            }`}
          >
            Plan Change Queue ({planChanges.filter((p) => p.status === 'pending').length})
          </button>
        </div>

        {tab === 'invoices' && (
          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-graphite-200 bg-white px-2.5 py-1.5 text-xs dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
            >
              <option value="ALL">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="posted">Posted</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="overdue">Overdue</option>
              <option value="paid">Paid</option>
              <option value="void">Void</option>
            </select>
            <span className="text-xs text-graphite-600 dark:text-graphite-400">
              Outstanding:{' '}
              <strong className="text-rose-600 tabular-nums dark:text-rose-400">
                {formatINR(totalOutstanding, settings.currencySymbol)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {tab === 'invoices' ? (
        filteredInvoices.length === 0 ? (
          <EmptyState
            icon={<ReceiptIndianRupee className="h-5 w-5" />}
            title="No invoices found"
            description="Generate a cycle bill to populate the billing ledger."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-graphite-200 bg-graphite-50 text-graphite-600 dark:border-graphite-800 dark:bg-graphite-950 dark:text-graphite-400">
                  <tr>
                    <SortHeader label="Bill Ref" sortKey="ref" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                    <SortHeader label="Subscriber" sortKey="subscriberAlias" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                    <th className="px-4 py-3 font-semibold">Cycle</th>
                    <th className="px-4 py-3 font-semibold">Package Snapshot</th>
                    <SortHeader label="Total" sortKey="totalAmount" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                    <th className="px-4 py-3 font-semibold">Paid / Balance</th>
                    <SortHeader label="Due Date" sortKey="dueDate" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                    <SortHeader label="Status" sortKey="status" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                  {table.paged.map((inv) => (
                    <tr key={inv.id} className="hover:bg-graphite-50/70 dark:hover:bg-graphite-800/40">
                      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-brand-violet-700 dark:text-brand-violet-400">
                        {inv.ref}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-graphite-900 dark:text-white">{inv.subscriberAlias}</p>
                        <p className="font-mono text-[10px] text-graphite-500">{inv.connectionId}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{inv.cycleLabel}</td>
                      <td className="px-4 py-3">
                        <span>{inv.packageNameSnapshot}</span>
                        <Badge tone="slate" className="ml-1.5">{inv.packageVersionSnapshot}</Badge>
                      </td>
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        {formatINR(inv.totalAmount, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <div className="text-emerald-600 dark:text-emerald-400">
                          Paid: {formatINR(inv.amountPaid, settings.currencySymbol)}
                        </div>
                        <div className="text-[11px] text-graphite-500">
                          Bal: {formatINR(inv.balance, settings.currencySymbol)}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatDisplayDate(inv.dueDate)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(inv.status)}>{humanize(inv.status)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => setPreviewInv(inv)}>
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                        {canApprove && inv.status === 'draft' && (
                          <Button variant="secondary" size="sm" onClick={() => postDraftInvoice(inv.id)}>
                            Post
                          </Button>
                        )}
                        {canApprove && inv.status !== 'void' && inv.amountPaid === 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setVoidTarget(inv);
                              setVoidReason('');
                            }}
                          >
                            Void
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
        )
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {planChanges.length === 0 ? (
            <EmptyState
              icon={<ArrowRightLeft className="h-5 w-5" />}
              title="No plan change requests"
              description="Queue a plan upgrade or downgrade to preview proration deltas."
            />
          ) : (
            planChanges.map((pcr) => {
              const sub = subscribers.find((s) => s.id === pcr.subscriberId);
              const fromPkg = packages.find((p) => p.id === pcr.fromPackageId);
              const toPkg = packages.find((p) => p.id === pcr.toPackageId);
              return (
                <Card key={pcr.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-graphite-900 dark:text-white">{sub?.alias ?? pcr.subscriberId}</span>
                    <Badge tone={statusTone(pcr.status)}>{humanize(pcr.status)}</Badge>
                  </div>
                  <p className="text-graphite-600 dark:text-graphite-300">
                    {fromPkg?.name} → <strong>{toPkg?.name}</strong> (effective {formatDisplayDate(pcr.effectiveDate)})
                  </p>
                  <p className="text-[11px] text-brand-gold-700 dark:text-brand-gold-300">
                    Estimated proration delta: {formatINR(pcr.prorationDelta, settings.currencySymbol)}
                  </p>
                  <p className="text-graphite-500">{pcr.reason}</p>
                  {canApprove && pcr.status === 'pending' && (
                    <div className="flex gap-2 pt-2">
                      <Button variant="primary" size="sm" onClick={() => reviewPlanChange(pcr.id, 'approved')}>
                        <Check className="h-3 w-3" /> Approve Change
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => reviewPlanChange(pcr.id, 'rejected')}>
                        <X className="h-3 w-3" /> Reject
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Generate Invoice Modal */}
      <Modal
        open={createOpen}
        title="Generate Cycle Bill (Demo)"
        subtitle="Snapshot rate & tax breakdown calculated locally before posting."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateInvoice} className="space-y-3">
          <Field label="Subscriber" required error={errors.subscriberId}>
            <select className={inputCls} value={invForm.subscriberId} onChange={(e) => setInvForm({ ...invForm, subscriberId: e.target.value })}>
              {subscribers.filter((s) => !s.archived && s.status !== 'disconnected').map((s) => (
                <option key={s.id} value={s.id}>{s.alias} ({s.connectionId})</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Cycle Label" required error={errors.cycleLabel}>
              <input className={inputCls} value={invForm.cycleLabel} onChange={(e) => setInvForm({ ...invForm, cycleLabel: e.target.value })} />
            </Field>
            <Field label="Due Date" required error={errors.dueDate}>
              <input type="date" className={inputCls} value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} />
            </Field>
            <Field label="Cycle Start" required>
              <input type="date" className={inputCls} value={invForm.cycleStart} onChange={(e) => setInvForm({ ...invForm, cycleStart: e.target.value })} />
            </Field>
            <Field label="Cycle End" required error={errors.cycleEnd}>
              <input type="date" className={inputCls} value={invForm.cycleEnd} onChange={(e) => setInvForm({ ...invForm, cycleEnd: e.target.value })} />
            </Field>
            <Field label="Extra Fee (INR)">
              <input type="number" className={inputCls} value={invForm.extraFee} onChange={(e) => setInvForm({ ...invForm, extraFee: Number(e.target.value) })} />
            </Field>
            <Field label="Discount (INR)">
              <input type="number" className={inputCls} value={invForm.discountAmount} onChange={(e) => setInvForm({ ...invForm, discountAmount: Number(e.target.value) })} />
            </Field>
            <Field label={`${settings.defaultTaxLabel} %`}>
              <input type="number" step="0.5" className={inputCls} value={invForm.taxRatePercent} onChange={(e) => setInvForm({ ...invForm, taxRatePercent: Number(e.target.value) })} />
            </Field>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs text-graphite-700 dark:text-graphite-300">
                <input type="checkbox" checked={invForm.asDraft} onChange={(e) => setInvForm({ ...invForm, asDraft: e.target.checked })} />
                Save as draft first
              </label>
            </div>
          </div>

          <div className="rounded-lg border border-graphite-200 bg-graphite-50 p-3 text-xs space-y-1 dark:border-graphite-700 dark:bg-graphite-950">
            <div className="flex justify-between">
              <span className="text-graphite-500">Package ({selectedPkg?.name})</span>
              <span className="tabular-nums">{formatINR(previewTotals.linesTotal, settings.currencySymbol)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-graphite-500">Subtotal (after fee/discount)</span>
              <span className="tabular-nums">{formatINR(previewTotals.subtotal, settings.currencySymbol)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-graphite-500">{settings.defaultTaxLabel} ({previewTotals.taxRatePercent}%)</span>
              <span className="tabular-nums">{formatINR(previewTotals.taxAmount, settings.currencySymbol)}</span>
            </div>
            <div className="flex justify-between border-t border-graphite-200 pt-1 font-bold text-graphite-900 dark:border-graphite-700 dark:text-white">
              <span>Total Demo Bill</span>
              <span className="tabular-nums">{formatINR(previewTotals.totalAmount, settings.currencySymbol)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Confirm &amp; Generate</Button>
          </div>
        </form>
      </Modal>

      {/* Printable Invoice Preview */}
      <Modal
        open={!!previewInv}
        title={previewInv ? `Demo Invoice Preview — ${previewInv.ref}` : ''}
        onClose={() => setPreviewInv(null)}
        maxWidth="max-w-2xl"
      >
        {previewInv && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start justify-between rounded-lg bg-graphite-900 p-4 text-white">
              <BrandLogo />
              <div className="text-right">
                <p className="text-sm font-bold text-brand-gold-300">{settings.companyName}</p>
                <p className="text-[10px] text-graphite-300">{settings.gstinDemoPlaceholder}</p>
                <p className="mt-1 font-mono text-xs">{previewInv.ref}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-graphite-200 p-3 dark:border-graphite-700">
              <div>
                <span className="text-graphite-500">Billed To (Alias)</span>
                <p className="font-semibold text-graphite-900 dark:text-white">{previewInv.subscriberAlias}</p>
                <p className="font-mono text-[10px]">{previewInv.connectionId}</p>
              </div>
              <div className="text-right">
                <p>Cycle: <strong>{previewInv.cycleLabel}</strong></p>
                <p>Issue Date: {formatDisplayDate(previewInv.issueDate)}</p>
                <p>Due Date: {formatDisplayDate(previewInv.dueDate)}</p>
              </div>
            </div>
            <table className="w-full text-left border border-graphite-200 dark:border-graphite-700">
              <thead className="bg-graphite-50 dark:bg-graphite-800">
                <tr>
                  <th className="p-2">Description</th>
                  <th className="p-2 text-right">Qty</th>
                  <th className="p-2 text-right">Rate</th>
                  <th className="p-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {previewInv.lineItems.map((li) => (
                  <tr key={li.id} className="border-t border-graphite-200 dark:border-graphite-700">
                    <td className="p-2">{li.description}</td>
                    <td className="p-2 text-right">{li.quantity}</td>
                    <td className="p-2 text-right tabular-nums">{formatINR(li.rate, settings.currencySymbol)}</td>
                    <td className="p-2 text-right tabular-nums">{formatINR(li.amount, settings.currencySymbol)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto w-64 space-y-1">
              <div className="flex justify-between"><span>Extra Fee</span><span>{formatINR(previewInv.extraFee, settings.currencySymbol)}</span></div>
              <div className="flex justify-between"><span>Discount</span><span>-{formatINR(previewInv.discountAmount, settings.currencySymbol)}</span></div>
              <div className="flex justify-between"><span>{previewInv.taxLabel} ({previewInv.taxRatePercent}%)</span><span>{formatINR(previewInv.taxAmount, settings.currencySymbol)}</span></div>
              <div className="flex justify-between border-t border-graphite-300 pt-1 text-sm font-bold">
                <span>Total</span><span>{formatINR(previewInv.totalAmount, settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between text-emerald-600"><span>Paid</span><span>{formatINR(previewInv.amountPaid, settings.currencySymbol)}</span></div>
              <div className="flex justify-between font-semibold text-rose-600"><span>Balance</span><span>{formatINR(previewInv.balance, settings.currencySymbol)}</span></div>
            </div>
            <p className="rounded-lg bg-amber-50 p-2.5 text-[10px] text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              {settings.invoiceFooterNote}
            </p>
            <div className="no-print flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPreviewInv(null)}>Close</Button>
              <Button variant="primary" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Demo Invoice
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Void Modal */}
      <Modal open={!!voidTarget} title={`Void ${voidTarget?.ref ?? ''}`} onClose={() => setVoidTarget(null)}>
        <div className="space-y-3">
          <Field label="Reason for Voiding" required>
            <textarea rows={2} className={inputCls} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setVoidTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!voidTarget || !voidReason.trim()) return;
                const res = voidInvoice(voidTarget.id, voidReason);
                if (!res.ok) pushToast({ tone: 'error', title: 'Cannot void', description: res.error });
                else setVoidTarget(null);
              }}
            >
              Confirm Void
            </Button>
          </div>
        </div>
      </Modal>

      {/* Plan Change Modal */}
      <Modal open={pcrOpen} title="Request Plan Change" onClose={() => setPcrOpen(false)}>
        <div className="space-y-3">
          <Field label="Subscriber">
            <select className={inputCls} value={pcrForm.subscriberId} onChange={(e) => setPcrForm({ ...pcrForm, subscriberId: e.target.value })}>
              {subscribers.filter((s) => !s.archived && s.status !== 'disconnected').map((s) => (
                <option key={s.id} value={s.id}>{s.alias}</option>
              ))}
            </select>
          </Field>
          <Field label="Target Package">
            <select className={inputCls} value={pcrForm.toPackageId} onChange={(e) => setPcrForm({ ...pcrForm, toPackageId: e.target.value })}>
              {packages.filter((p) => !p.archived && p.active).map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({formatINR(p.price, settings.currencySymbol)})</option>
              ))}
            </select>
          </Field>
          <Field label="Effective Date">
            <input type="date" className={inputCls} value={pcrForm.effectiveDate} onChange={(e) => setPcrForm({ ...pcrForm, effectiveDate: e.target.value })} />
          </Field>
          <Field label="Reason">
            <input className={inputCls} value={pcrForm.reason} onChange={(e) => setPcrForm({ ...pcrForm, reason: e.target.value })} placeholder="Customer upgrade request (demo)" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPcrOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const res = createPlanChangeRequest(pcrForm);
                if (!res.ok) pushToast({ tone: 'error', title: 'Invalid request', description: res.error });
                else setPcrOpen(false);
              }}
            >
              Submit Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
