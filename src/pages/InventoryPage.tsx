import { useCallback, useMemo, useState } from 'react';
import { Plus, HardDrive, Link2, RotateCcw, RefreshCw, AlertTriangle, History } from 'lucide-react';
import { PaginationBar, SortHeader, useTableControls } from '../components/TableControls';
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
import { formatDisplayDate, formatINR } from '../domain/calculations';
import { boxSchema } from '../domain/validation';
import type { BoxCondition, BoxStatus, SetTopBox } from '../domain/types';

export function InventoryPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [detail, setDetail] = useState<SetTopBox | null>(null);

  // Action modals
  const [assignBox, setAssignBox] = useState<SetTopBox | null>(null);
  const [assignSubId, setAssignSubId] = useState('');
  const [assignNote, setAssignNote] = useState('');

  const [returnBox, setReturnBox] = useState<SetTopBox | null>(null);
  const [returnCondition, setReturnCondition] = useState<BoxCondition>('good');
  const [returnNote, setReturnNote] = useState('');

  const [replaceBox, setReplaceBox] = useState<SetTopBox | null>(null);
  const [replacementId, setReplacementId] = useState('');
  const [replaceNote, setReplaceNote] = useState('');

  const [faultyBox, setFaultyBox] = useState<SetTopBox | null>(null);
  const [faultyNote, setFaultyNote] = useState('');

  const currentRole = useAppStore((s) => s.currentRole);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const globalSearch = useAppStore((s) => s.globalSearch);
  const branches = useAppStore((s) => s.branches);
  const boxes = useAppStore((s) => s.boxes);
  const subscribers = useAppStore((s) => s.subscribers);
  const settings = useAppStore((s) => s.settings);
  const createBox = useAppStore((s) => s.createBox);
  const assignBoxToSubscriber = useAppStore((s) => s.assignBoxToSubscriber);
  const returnBoxFromSubscriber = useAppStore((s) => s.returnBoxFromSubscriber);
  const replaceSubscriberBox = useAppStore((s) => s.replaceSubscriberBox);
  const markBoxFaulty = useAppStore((s) => s.markBoxFaulty);
  const pushToast = useAppStore((s) => s.pushToast);

  const canCreate = can(currentRole, 'inventory', 'create');
  const canEdit = can(currentRole, 'inventory', 'edit');

  const q = (search || globalSearch).trim().toLowerCase();

  const [form, setForm] = useState({
    deviceId: '',
    model: 'CastBox HD-420',
    serialPlaceholder: '',
    branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
    receivedDate: '2026-12-30',
    condition: 'new' as BoxCondition,
    status: 'in_stock' as BoxStatus,
    supplier: 'Deccan Digital Hardware (Demo)',
    purchaseValue: 1850,
  });

  const filtered = useMemo(
    () =>
      boxes.filter((b) => {
        if (b.archived) return false;
        if (activeBranchId !== 'ALL' && b.branchId !== activeBranchId) return false;
        if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
        if (!q) return true;
        const sub = subscribers.find((s) => s.id === b.assignedSubscriberId);
        return (
          b.ref.toLowerCase().includes(q) ||
          b.deviceId.toLowerCase().includes(q) ||
          b.model.toLowerCase().includes(q) ||
          b.serialPlaceholder.toLowerCase().includes(q) ||
          (sub?.alias.toLowerCase().includes(q) ?? false)
        );
      }),
    [boxes, activeBranchId, statusFilter, q, subscribers]
  );

  const getSortVal = useCallback((b: SetTopBox, key: string) => {
    switch (key) {
      case 'deviceId': return b.deviceId;
      case 'model': return b.model;
      case 'condition': return b.condition;
      case 'status': return b.status;
      default: return b.deviceId;
    }
  }, []);
  const table = useTableControls(filtered, getSortVal, 'deviceId', 8);

  const summary = useMemo(() => {
    const scoped = boxes.filter((b) => !b.archived && (activeBranchId === 'ALL' || b.branchId === activeBranchId));
    return {
      total: scoped.length,
      available: scoped.filter((b) => b.status === 'in_stock' || b.status === 'returned').length,
      assigned: scoped.filter((b) => b.status === 'assigned').length,
      faulty: scoped.filter((b) => b.status === 'faulty').length,
    };
  }, [boxes, activeBranchId]);

  const unassignedSubs = subscribers.filter(
    (s) => !s.archived && s.status !== 'disconnected' && !s.assignedBoxId
  );
  const availableBoxes = boxes.filter(
    (b) => !b.archived && (b.status === 'in_stock' || b.status === 'returned')
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = boxSchema.safeParse({ ...form, purchaseValue: Number(form.purchaseValue) });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      setErrors(errs);
      return;
    }
    const res = createBox(parsed.data);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Could not add STB', description: res.error });
      return;
    }
    setAddModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Set-Top Box Inventory"
        subtitle="Administrative hardware ledger (demo only). Enforces one active assignment per device."
        actions={
          canCreate && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setErrors({});
                setForm({
                  ...form,
                  deviceId: `CC-STB-${Math.floor(100 + Math.random() * 899)}`,
                  serialPlaceholder: `DEMO-SN-${Math.floor(1000 + Math.random() * 8999)}`,
                  branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
                });
                setAddModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add STB Unit
            </Button>
          )
        }
      />

      {/* Stock summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Units', value: summary.total, tone: 'text-graphite-900 dark:text-white' },
          { label: 'Available (Stock/Returned)', value: summary.available, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Assigned Active', value: summary.assigned, tone: 'text-brand-violet-600 dark:text-brand-violet-400' },
          { label: 'Faulty (Admin Flag)', value: summary.faulty, tone: 'text-rose-600 dark:text-rose-400' },
        ].map((item) => (
          <Card key={item.label} className="p-3.5">
            <p className="text-[11px] font-medium text-graphite-500">{item.label}</p>
            <p className={`mt-1 text-2xl font-bold tabular-nums ${item.tone}`}>{item.value}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search device ID, model, subscriber..."
          className="w-60 rounded-lg border border-graphite-200 bg-white px-3 py-1.5 text-xs focus:border-brand-violet-500 focus:outline-none dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-graphite-200 bg-white px-2.5 py-1.5 text-xs dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
        >
          <option value="ALL">All Statuses</option>
          <option value="in_stock">In Stock</option>
          <option value="assigned">Assigned</option>
          <option value="returned">Returned</option>
          <option value="faulty">Faulty</option>
          <option value="retired">Retired</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HardDrive className="h-5 w-5" />}
          title="No set-top boxes match"
          description="Try clearing filters or intake a new fictional STB record."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-graphite-200 bg-graphite-50 text-graphite-600 dark:border-graphite-800 dark:bg-graphite-950 dark:text-graphite-400">
                <tr>
                  <SortHeader label="Device ID" sortKey="deviceId" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Model / Serial" sortKey="model" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortHeader label="Condition" sortKey="condition" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <th className="px-4 py-3 font-semibold">Assigned Subscriber</th>
                  <th className="px-4 py-3 font-semibold">Issue / Return</th>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <SortHeader label="Status" sortKey="status" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {table.paged.map((box) => {
                  const sub = subscribers.find((s) => s.id === box.assignedSubscriberId);
                  return (
                    <tr key={box.id} className="hover:bg-graphite-50/70 dark:hover:bg-graphite-800/40">
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-brand-violet-700 dark:text-brand-violet-400">
                          {box.deviceId}
                        </p>
                        <p className="text-[10px] text-graphite-500">{box.ref}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-graphite-900 dark:text-white">{box.model}</p>
                        <p className="font-mono text-[10px] text-graphite-500">{box.serialPlaceholder}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(box.condition)}>{humanize(box.condition)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {sub ? (
                          <div>
                            <p className="font-medium text-graphite-900 dark:text-white">{sub.alias}</p>
                            <p className="font-mono text-[10px] text-graphite-500">{sub.connectionId}</p>
                          </div>
                        ) : (
                          <span className="text-graphite-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[11px] text-graphite-600 dark:text-graphite-300">
                        <div>Issued: {formatDisplayDate(box.issueDate)}</div>
                        <div>Return: {formatDisplayDate(box.returnDate)}</div>
                      </td>
                      <td className="px-4 py-3 text-graphite-600 dark:text-graphite-400">{box.supplier}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(box.status)}>{humanize(box.status)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => setDetail(box)}>
                          <History className="h-3.5 w-3.5" />
                        </Button>
                        {canEdit && (box.status === 'in_stock' || box.status === 'returned') && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setAssignBox(box);
                              setAssignSubId(unassignedSubs[0]?.id ?? '');
                              setAssignNote('');
                            }}
                          >
                            <Link2 className="h-3 w-3" /> Assign
                          </Button>
                        )}
                        {canEdit && box.status === 'assigned' && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setReplaceBox(box);
                                setReplacementId(availableBoxes[0]?.id ?? '');
                                setReplaceNote('');
                              }}
                            >
                              <RefreshCw className="h-3 w-3" /> Replace
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setReturnBox(box);
                                setReturnCondition('good');
                                setReturnNote('');
                              }}
                            >
                              <RotateCcw className="h-3 w-3" /> Return
                            </Button>
                          </>
                        )}
                        {canEdit && (box.status === 'in_stock' || box.status === 'returned') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFaultyBox(box);
                              setFaultyNote('');
                            }}
                          >
                            <AlertTriangle className="h-3 w-3 text-amber-500" />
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

      {/* History Drawer */}
      <Drawer
        open={!!detail}
        title={detail ? `${detail.deviceId} — ${detail.model}` : ''}
        subtitle={detail ? `${detail.ref} · ${detail.serialPlaceholder} · ${formatINR(detail.purchaseValue, settings.currencySymbol)}` : ''}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <Badge tone={statusTone(detail.status)}>{humanize(detail.status)}</Badge>
              <Badge tone={statusTone(detail.condition)}>{humanize(detail.condition)}</Badge>
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-graphite-500">
              Stock Movement Ledger ({detail.history.length})
            </h3>
            <div className="space-y-2.5">
              {[...detail.history].reverse().map((m) => (
                <div key={m.id} className="border-l-2 border-brand-violet-500 pl-3 py-0.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-graphite-900 dark:text-white">{humanize(m.type)}</span>
                    <span className="text-[10px] text-graphite-500">{formatDisplayDate(m.date)}</span>
                  </div>
                  <p className="text-graphite-600 dark:text-graphite-300">{m.note}</p>
                  <p className="text-[10px] text-graphite-500">
                    {m.subscriberAlias ? `Subscriber: ${m.subscriberAlias} · ` : ''}By {m.actor}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add STB Modal */}
      <Modal open={addModalOpen} title="Add Set-Top Box to Stock" onClose={() => setAddModalOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Device ID" required error={errors.deviceId}>
              <input className={inputCls} value={form.deviceId} onChange={(e) => setForm({ ...form, deviceId: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Model" required error={errors.model}>
              <select className={inputCls} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}>
                <option>CastBox SD-210</option>
                <option>CastBox HD-420</option>
                <option>CastBox Ultra 4K</option>
              </select>
            </Field>
            <Field label="Serial Placeholder" required error={errors.serialPlaceholder}>
              <input className={inputCls} value={form.serialPlaceholder} onChange={(e) => setForm({ ...form, serialPlaceholder: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Branch">
              <select className={inputCls} value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Received Date">
              <input type="date" className={inputCls} value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} />
            </Field>
            <Field label="Condition">
              <select className={inputCls} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as BoxCondition })}>
                <option value="new">New</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="refurbished">Refurbished</option>
              </select>
            </Field>
            <Field label="Supplier Alias" required error={errors.supplier}>
              <input className={inputCls} value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
            </Field>
            <Field label="Unit Value (INR)">
              <input type="number" className={inputCls} value={form.purchaseValue} onChange={(e) => setForm({ ...form, purchaseValue: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Add to Stock</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Modal */}
      <Modal
        open={!!assignBox}
        title={`Assign ${assignBox?.deviceId ?? ''}`}
        subtitle="Only unassigned, non-disconnected subscribers are eligible."
        onClose={() => setAssignBox(null)}
      >
        <div className="space-y-3">
          <Field label="Select Subscriber" required>
            <select className={inputCls} value={assignSubId} onChange={(e) => setAssignSubId(e.target.value)}>
              <option value="">— Choose subscriber —</option>
              {unassignedSubs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.alias} ({s.connectionId}) — {humanize(s.status)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Assignment Note">
            <input className={inputCls} value={assignNote} onChange={(e) => setAssignNote(e.target.value)} placeholder="Optional handover note" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAssignBox(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!assignBox || !assignSubId) return;
                const res = assignBoxToSubscriber(assignBox.id, assignSubId, assignNote);
                if (!res.ok) pushToast({ tone: 'error', title: 'Cannot assign', description: res.error });
                else setAssignBox(null);
              }}
            >
              Confirm Assignment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Return Modal */}
      <Modal open={!!returnBox} title={`Return ${returnBox?.deviceId ?? ''}`} onClose={() => setReturnBox(null)}>
        <div className="space-y-3">
          <Field label="Condition on Return">
            <select className={inputCls} value={returnCondition} onChange={(e) => setReturnCondition(e.target.value as BoxCondition)}>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="refurbished">Refurbished</option>
              <option value="faulty">Faulty (flag for admin review)</option>
            </select>
          </Field>
          <Field label="Return Note">
            <input className={inputCls} value={returnNote} onChange={(e) => setReturnNote(e.target.value)} placeholder="Administrative return remark" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setReturnBox(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!returnBox) return;
                const res = returnBoxFromSubscriber(returnBox.id, returnCondition, returnNote);
                if (!res.ok) pushToast({ tone: 'error', title: 'Return failed', description: res.error });
                else setReturnBox(null);
              }}
            >
              Confirm Return
            </Button>
          </div>
        </div>
      </Modal>

      {/* Replace Modal */}
      <Modal open={!!replaceBox} title={`Replace ${replaceBox?.deviceId ?? ''}`} onClose={() => setReplaceBox(null)}>
        <div className="space-y-3">
          <Field label="Replacement Available STB" required>
            <select className={inputCls} value={replacementId} onChange={(e) => setReplacementId(e.target.value)}>
              <option value="">— Select available unit —</option>
              {availableBoxes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.deviceId} ({b.model} · {humanize(b.status)})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Replacement Reason">
            <input className={inputCls} value={replaceNote} onChange={(e) => setReplaceNote(e.target.value)} placeholder="e.g., Remote sensor lag demo swap" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setReplaceBox(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!replaceBox || !replacementId) return;
                const res = replaceSubscriberBox(replaceBox.id, replacementId, replaceNote);
                if (!res.ok) pushToast({ tone: 'error', title: 'Replace failed', description: res.error });
                else setReplaceBox(null);
              }}
            >
              Swap Device
            </Button>
          </div>
        </div>
      </Modal>

      {/* Faulty Modal */}
      <Modal open={!!faultyBox} title={`Mark ${faultyBox?.deviceId ?? ''} Faulty`} onClose={() => setFaultyBox(null)}>
        <div className="space-y-3">
          <Field label="Administrative Note" required>
            <textarea
              rows={2}
              className={inputCls}
              value={faultyNote}
              onChange={(e) => setFaultyNote(e.target.value)}
              placeholder="Demo administrative note only"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFaultyBox(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!faultyBox || !faultyNote.trim()) return;
                const res = markBoxFaulty(faultyBox.id, faultyNote.trim());
                if (!res.ok) pushToast({ tone: 'error', title: 'Blocked', description: res.error });
                else setFaultyBox(null);
              }}
            >
              Flag Faulty
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
