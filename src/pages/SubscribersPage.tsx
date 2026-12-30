import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Download, Upload, Eye, Edit2, Archive, RotateCcw, Users, HardDrive, ReceiptIndianRupee, FileSpreadsheet, FileText } from 'lucide-react';
import { CsvImportModal } from '../components/CsvImportModal';
import { PaginationBar, SortHeader, useTableControls } from '../components/TableControls';
import { exportExcel, exportPdf } from '../domain/exporters';
import {
  Badge,
  Button,
  Card,
  Drawer,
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
import { downloadCsv, formatDisplayDate, formatINR } from '../domain/calculations';
import { subscriberSchema } from '../domain/validation';
import type { BillingInterval, Subscriber, SubscriberStatus } from '../domain/types';

export function SubscribersPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Subscriber | null>(null);
  const [detail, setDetail] = useState<Subscriber | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const currentRole = useAppStore((s) => s.currentRole);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const globalSearch = useAppStore((s) => s.globalSearch);
  const branches = useAppStore((s) => s.branches);
  const packages = useAppStore((s) => s.packages);
  const subscribers = useAppStore((s) => s.subscribers);
  const boxes = useAppStore((s) => s.boxes);
  const invoices = useAppStore((s) => s.invoices);
  const tickets = useAppStore((s) => s.tickets);
  const settings = useAppStore((s) => s.settings);
  const createSubscriber = useAppStore((s) => s.createSubscriber);
  const updateSubscriber = useAppStore((s) => s.updateSubscriber);
  const toggleArchiveSubscriber = useAppStore((s) => s.toggleArchiveSubscriber);
  const pushToast = useAppStore((s) => s.pushToast);

  const canCreate = can(currentRole, 'subscribers', 'create');
  const canEdit = can(currentRole, 'subscribers', 'edit');
  const canArchive = can(currentRole, 'subscribers', 'archive');
  const canExport = can(currentRole, 'subscribers', 'export');

  const q = (search || globalSearch).trim().toLowerCase();

  const [form, setForm] = useState({
    alias: '',
    branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
    siteArea: '',
    areaCode: 'ADY-01',
    connectionId: '',
    packageId: packages.find((p) => p.active)?.id ?? '',
    startDate: '2026-12-30',
    renewalCycle: 'monthly' as BillingInterval,
    status: 'pending_activation' as SubscriberStatus,
    contactLabel: 'DEMO-9000-2001',
    collectorAlias: 'R. Senthil',
    depositHeld: 500,
    notes: '',
  });

  const filtered = useMemo(
    () =>
      subscribers.filter((s) => {
        if (!showArchived && s.archived) return false;
        if (activeBranchId !== 'ALL' && s.branchId !== activeBranchId) return false;
        if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
        if (!q) return true;
        return (
          s.ref.toLowerCase().includes(q) ||
          s.alias.toLowerCase().includes(q) ||
          s.connectionId.toLowerCase().includes(q) ||
          s.siteArea.toLowerCase().includes(q) ||
          s.collectorAlias.toLowerCase().includes(q)
        );
      }),
    [subscribers, showArchived, activeBranchId, statusFilter, q]
  );

  const getSortVal = useCallback(
    (s: Subscriber, key: string) => {
      switch (key) {
        case 'ref':
          return s.ref;
        case 'alias':
          return s.alias;
        case 'connectionId':
          return s.connectionId;
        case 'renewalDate':
          return s.renewalDate;
        case 'status':
          return s.status;
        default:
          return s.ref;
      }
    },
    []
  );

  const table = useTableControls(filtered, getSortVal, 'ref', 8);

  const openNew = () => {
    setEditing(null);
    setErrors({});
    setForm({
      alias: '',
      branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
      siteArea: '',
      areaCode: 'ADY-01',
      connectionId: `CC-DEMO-${Math.floor(100 + Math.random() * 899)}`,
      packageId: packages.find((p) => p.active)?.id ?? '',
      startDate: '2026-12-30',
      renewalCycle: 'monthly',
      status: 'pending_activation',
      contactLabel: 'DEMO-9000-2001',
      collectorAlias: 'R. Senthil',
      depositHeld: 500,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (sub: Subscriber) => {
    setEditing(sub);
    setErrors({});
    setForm({
      alias: sub.alias,
      branchId: sub.branchId,
      siteArea: sub.siteArea,
      areaCode: sub.areaCode,
      connectionId: sub.connectionId,
      packageId: sub.packageId,
      startDate: sub.startDate,
      renewalCycle: sub.renewalCycle,
      status: sub.status,
      contactLabel: sub.contactLabel,
      collectorAlias: sub.collectorAlias,
      depositHeld: sub.depositHeld,
      notes: sub.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = subscriberSchema.safeParse({
      ...form,
      depositHeld: Number(form.depositHeld),
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      setErrors(errs);
      return;
    }
    const res = editing ? updateSubscriber(editing.id, parsed.data) : createSubscriber(parsed.data);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Validation error', description: res.error });
      return;
    }
    setModalOpen(false);
  };

  const handleExport = () => {
    downloadCsv(
      'leo-cablecast-subscribers.csv',
      ['Ref', 'Alias', 'Connection ID', 'Branch', 'Area', 'Package', 'Start Date', 'Renewal Date', 'Status', 'Collector', 'STB'],
      filtered.map((s) => [
        s.ref,
        s.alias,
        s.connectionId,
        branches.find((b) => b.id === s.branchId)?.code ?? s.branchId,
        s.siteArea,
        packages.find((p) => p.id === s.packageId)?.name ?? s.packageId,
        s.startDate,
        s.renewalDate,
        s.status,
        s.collectorAlias,
        boxes.find((b) => b.id === s.assignedBoxId)?.deviceId ?? 'Unassigned',
      ])
    );
    pushToast({ tone: 'success', title: 'Exported subscribers CSV' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscriber & Connection Records"
        subtitle="Fictional local account aliases — no real customer PII or external credentials stored."
        actions={
          <>
            {canCreate && (
              <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
                <Upload className="h-3.5 w-3.5" /> Import CSV/XLSX
              </Button>
            )}
            {canExport && (
              <>
                <Button variant="secondary" size="sm" onClick={handleExport}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    exportExcel(
                      'leo-cablecast-subscribers.xlsx',
                      'Subscribers',
                      ['Ref', 'Alias', 'Connection ID', 'Area', 'Package', 'Renewal Date', 'Status', 'Collector'],
                      filtered.map((s) => [
                        s.ref,
                        s.alias,
                        s.connectionId,
                        s.siteArea,
                        packages.find((p) => p.id === s.packageId)?.name ?? s.packageId,
                        s.renewalDate,
                        s.status,
                        s.collectorAlias,
                      ])
                    );
                    pushToast({ tone: 'success', title: 'Exported subscribers Excel (.xlsx)' });
                  }}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    exportPdf({
                      filename: 'leo-cablecast-subscribers.pdf',
                      title: 'Subscriber Records',
                      subtitle: `Filtered count: ${filtered.length} record(s)`,
                      headers: ['Ref', 'Alias', 'Connection ID', 'Area', 'Package', 'Renewal', 'Status'],
                      rows: filtered.map((s) => [
                        s.ref,
                        s.alias,
                        s.connectionId,
                        s.siteArea,
                        packages.find((p) => p.id === s.packageId)?.name ?? s.packageId,
                        s.renewalDate,
                        humanize(s.status),
                      ]),
                    });
                    pushToast({ tone: 'success', title: 'Exported subscribers PDF' });
                  }}
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </Button>
              </>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openNew}>
                <Plus className="h-3.5 w-3.5" /> New Subscriber
              </Button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ref, alias, connection ID..."
          className="w-60 rounded-lg border border-graphite-200 bg-white px-3 py-1.5 text-xs focus:border-brand-violet-500 focus:outline-none dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-graphite-200 bg-white px-2.5 py-1.5 text-xs dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
        >
          <option value="ALL">All Statuses</option>
          <option value="active">Active</option>
          <option value="pending_activation">Pending Activation</option>
          <option value="overdue">Overdue</option>
          <option value="suspended">Suspended</option>
          <option value="disconnected">Disconnected</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-graphite-600 dark:text-graphite-300">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Show archived
        </label>
        <span className="ml-auto text-xs text-graphite-500">{filtered.length} record(s)</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No subscribers found"
          description="No fictional accounts match your branch, status, or search filters."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-graphite-200 bg-graphite-50 text-graphite-600 dark:border-graphite-800 dark:bg-graphite-950 dark:text-graphite-400">
                <tr>
                  <SortHeader label="Ref" sortKey="ref" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Subscriber Alias" sortKey="alias" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Connection ID" sortKey="connectionId" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <th className="px-4 py-3 font-semibold">Site / Area</th>
                  <th className="px-4 py-3 font-semibold">Package</th>
                  <th className="px-4 py-3 font-semibold">STB Device</th>
                  <SortHeader label="Renewal" sortKey="renewalDate" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Status" sortKey="status" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {table.paged.map((sub) => {
                  const pkg = packages.find((p) => p.id === sub.packageId);
                  const box = boxes.find((b) => b.id === sub.assignedBoxId);
                  const br = branches.find((b) => b.id === sub.branchId);
                  return (
                    <tr key={sub.id} className="hover:bg-graphite-50/70 dark:hover:bg-graphite-800/40">
                      <td className="px-4 py-3 font-mono text-[11px] text-graphite-500">
                        <Link to={`/subscribers/${sub.id}`} className="hover:text-brand-violet-600 hover:underline">
                          {sub.ref}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/subscribers/${sub.id}`} className="font-semibold text-graphite-900 hover:text-brand-violet-600 dark:text-white dark:hover:text-brand-violet-400">
                          {sub.alias}
                        </Link>
                        <p className="text-[10px] text-graphite-500">{sub.contactLabel} · {br?.code}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-brand-violet-700 dark:text-brand-violet-400">
                        {sub.connectionId}
                      </td>
                      <td className="px-4 py-3 text-graphite-600 dark:text-graphite-300">{sub.siteArea}</td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-graphite-800 dark:text-graphite-200">
                          {pkg?.name ?? sub.packageId}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {box ? (
                          <Badge tone="violet">{box.deviceId}</Badge>
                        ) : (
                          <Badge tone="slate">Unassigned</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatDisplayDate(sub.renewalDate)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(sub.status)}>{humanize(sub.status)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" onClick={() => setDetail(sub)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {canEdit && (
                          <Button variant="ghost" size="sm" onClick={() => openEdit(sub)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canArchive && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const res = toggleArchiveSubscriber(sub.id);
                              if (!res.ok) pushToast({ tone: 'error', title: 'Action blocked', description: res.error });
                            }}
                          >
                            {sub.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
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

      {/* Detail Drawer */}
      <Drawer
        open={!!detail}
        title={detail?.alias ?? ''}
        subtitle={detail ? `${detail.ref} · ${detail.connectionId}` : ''}
        onClose={() => setDetail(null)}
      >
        {detail && (() => {
          const pkg = packages.find((p) => p.id === detail.packageId);
          const box = boxes.find((b) => b.id === detail.assignedBoxId);
          const subInvoices = invoices.filter((i) => i.subscriberId === detail.id);
          const subTickets = tickets.filter((t) => t.subscriberId === detail.id);
          return (
            <div className="space-y-5 text-xs">
              <div className="flex flex-wrap gap-2">
                <Badge tone={statusTone(detail.status)}>{humanize(detail.status)}</Badge>
                <Badge tone="gold">{pkg?.name ?? detail.packageId}</Badge>
                <Badge tone="slate">Deposit: {formatINR(detail.depositHeld, settings.currencySymbol)}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-graphite-200 p-3 dark:border-graphite-800">
                <div>
                  <span className="text-graphite-500">Area / Site</span>
                  <p className="font-medium text-graphite-900 dark:text-white">{detail.siteArea}</p>
                </div>
                <div>
                  <span className="text-graphite-500">Collector Alias</span>
                  <p className="font-medium text-graphite-900 dark:text-white">{detail.collectorAlias}</p>
                </div>
                <div>
                  <span className="text-graphite-500">Start Date</span>
                  <p className="font-medium text-graphite-900 dark:text-white">{formatDisplayDate(detail.startDate)}</p>
                </div>
                <div>
                  <span className="text-graphite-500">Renewal Date</span>
                  <p className="font-medium text-graphite-900 dark:text-white">{formatDisplayDate(detail.renewalDate)}</p>
                </div>
              </div>
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 font-semibold text-graphite-700 dark:text-graphite-300">
                  <HardDrive className="h-3.5 w-3.5 text-brand-violet-600" /> Assigned Set-Top Box
                </h3>
                {box ? (
                  <div className="rounded-lg border border-graphite-200 p-3 dark:border-graphite-800">
                    <p className="font-mono font-semibold text-graphite-900 dark:text-white">
                      {box.deviceId} ({box.model})
                    </p>
                    <p className="text-[11px] text-graphite-500">
                      Issued {formatDisplayDate(box.issueDate)} · Condition: {humanize(box.condition)}
                    </p>
                  </div>
                ) : (
                  <p className="text-graphite-500">No set-top box currently assigned.</p>
                )}
              </div>
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 font-semibold text-graphite-700 dark:text-graphite-300">
                  <ReceiptIndianRupee className="h-3.5 w-3.5 text-brand-gold-600" /> Invoices ({subInvoices.length})
                </h3>
                {subInvoices.length === 0 ? (
                  <p className="text-graphite-500">No cycle invoices generated yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {subInvoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between rounded-lg border border-graphite-200 p-2.5 dark:border-graphite-800">
                        <div>
                          <p className="font-semibold text-graphite-900 dark:text-white">{inv.ref} · {inv.cycleLabel}</p>
                          <p className="text-[10px] text-graphite-500">Due {formatDisplayDate(inv.dueDate)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold tabular-nums">{formatINR(inv.totalAmount, settings.currencySymbol)}</p>
                          <Badge tone={statusTone(inv.status)}>{humanize(inv.status)}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h3 className="mb-2 font-semibold text-graphite-700 dark:text-graphite-300">
                  Service Tickets ({subTickets.length})
                </h3>
                {subTickets.length === 0 ? (
                  <p className="text-graphite-500">No service desk tickets logged.</p>
                ) : (
                  <div className="space-y-1.5">
                    {subTickets.map((t) => (
                      <div key={t.id} className="rounded-lg border border-graphite-200 p-2.5 dark:border-graphite-800">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{t.ref} · {humanize(t.requestType)}</span>
                          <Badge tone={statusTone(t.status)}>{humanize(t.status)}</Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-graphite-500">{t.reportedComplaint}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Drawer>

      {/* Form Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `Edit ${editing.ref}` : 'New Subscriber Record (Demo)'}
        subtitle="Use fictional aliases and placeholder contacts only."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Subscriber Alias" required error={errors.alias}>
              <input
                className={inputCls}
                value={form.alias}
                onChange={(e) => setForm({ ...form, alias: e.target.value })}
                placeholder="e.g., Kumaran Flats 3B"
              />
            </Field>
            <Field label="Connection ID" required error={errors.connectionId}>
              <input
                className={inputCls}
                value={form.connectionId}
                onChange={(e) => setForm({ ...form, connectionId: e.target.value.toUpperCase() })}
              />
            </Field>
            <Field label="Branch" required error={errors.branchId}>
              <select
                className={inputCls}
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Site / Area" required error={errors.siteArea}>
              <input
                className={inputCls}
                value={form.siteArea}
                onChange={(e) => setForm({ ...form, siteArea: e.target.value })}
                placeholder="e.g., Adyar 2nd Main Rd"
              />
            </Field>
            <Field label="Area Code" required error={errors.areaCode}>
              <input
                className={inputCls}
                value={form.areaCode}
                onChange={(e) => setForm({ ...form, areaCode: e.target.value.toUpperCase() })}
              />
            </Field>
            <Field label="Package" required error={errors.packageId}>
              <select
                className={inputCls}
                value={form.packageId}
                onChange={(e) => setForm({ ...form, packageId: e.target.value })}
              >
                {packages.filter((p) => !p.archived).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatINR(p.price, settings.currencySymbol)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Start Date" required error={errors.startDate}>
              <input
                type="date"
                className={inputCls}
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </Field>
            <Field label="Renewal Cycle">
              <select
                className={inputCls}
                value={form.renewalCycle}
                onChange={(e) => setForm({ ...form, renewalCycle: e.target.value as BillingInterval })}
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half_yearly">Half-Yearly</option>
                <option value="annual">Annual</option>
              </select>
            </Field>
            <Field label="Status">
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as SubscriberStatus })}
              >
                <option value="pending_activation">Pending Activation</option>
                <option value="active">Active</option>
                <option value="overdue">Overdue</option>
                <option value="suspended">Suspended</option>
                <option value="disconnected">Disconnected</option>
              </select>
            </Field>
            <Field label="Contact Label (Fictional)" required error={errors.contactLabel}>
              <input
                className={inputCls}
                value={form.contactLabel}
                onChange={(e) => setForm({ ...form, contactLabel: e.target.value })}
              />
            </Field>
            <Field label="Collector Alias" required error={errors.collectorAlias}>
              <input
                className={inputCls}
                value={form.collectorAlias}
                onChange={(e) => setForm({ ...form, collectorAlias: e.target.value })}
              />
            </Field>
            <Field label="Refundable Deposit (INR)" error={errors.depositHeld}>
              <input
                type="number"
                className={inputCls}
                value={form.depositHeld}
                onChange={(e) => setForm({ ...form, depositHeld: Number(e.target.value) })}
              />
            </Field>
          </div>
          <Field label="Notes">
            <textarea
              rows={2}
              className={inputCls}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Create Subscriber'}
            </Button>
          </div>
        </form>
      </Modal>

      <CsvImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
