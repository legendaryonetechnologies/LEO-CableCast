import { useMemo, useState } from 'react';
import { Plus, Headphones, Calendar, List } from 'lucide-react';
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
import { formatDisplayDate } from '../domain/calculations';
import { ticketSchema } from '../domain/validation';
import type { TicketPriority, TicketRequestType, TicketStatus } from '../domain/types';

const SLOTS = [
  '10:00 AM – 12:00 PM',
  '12:00 PM – 02:00 PM',
  '02:00 PM – 04:00 PM',
  '04:00 PM – 06:00 PM',
];

const KANBAN_COLS: TicketStatus[] = ['open', 'scheduled', 'in_progress', 'on_hold', 'resolved'];

export function ServiceDeskPage() {
  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [visitNoteTarget, setVisitNoteTarget] = useState<{ id: string; ref: string; status: TicketStatus; note: string } | null>(null);

  const currentRole = useAppStore((s) => s.currentRole);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const globalSearch = useAppStore((s) => s.globalSearch);
  const branches = useAppStore((s) => s.branches);
  const subscribers = useAppStore((s) => s.subscribers);
  const tickets = useAppStore((s) => s.tickets);
  const createTicket = useAppStore((s) => s.createTicket);
  const transitionTicketStatus = useAppStore((s) => s.transitionTicketStatus);
  const pushToast = useAppStore((s) => s.pushToast);

  const canCreate = can(currentRole, 'service_desk', 'create');
  const canEdit = can(currentRole, 'service_desk', 'edit');

  const q = (search || globalSearch).trim().toLowerCase();

  const [form, setForm] = useState({
    branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
    subscriberId: subscribers[0]?.id ?? '',
    requestType: 'no_signal' as TicketRequestType,
    priority: 'normal' as TicketPriority,
    scheduledDate: '2026-12-30',
    slotLabel: SLOTS[0],
    technicianAlias: 'S. Murugan',
    reportedComplaint: '',
    visitNote: '',
  });

  const filtered = useMemo(
    () =>
      tickets.filter((t) => {
        if (t.archived) return false;
        if (activeBranchId !== 'ALL' && t.branchId !== activeBranchId) return false;
        if (!q) return true;
        const sub = subscribers.find((s) => s.id === t.subscriberId);
        return (
          t.ref.toLowerCase().includes(q) ||
          t.connectionId.toLowerCase().includes(q) ||
          t.technicianAlias.toLowerCase().includes(q) ||
          t.reportedComplaint.toLowerCase().includes(q) ||
          (sub?.alias.toLowerCase().includes(q) ?? false)
        );
      }),
    [tickets, activeBranchId, q, subscribers]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = ticketSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      setErrors(errs);
      return;
    }
    const res = createTicket(parsed.data);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Could not log ticket', description: res.error });
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Installation & Service Desk"
        subtitle="Administrative scheduling board and ticket log. No real network provisioning or field procedures."
        actions={
          canCreate && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setErrors({});
                setForm({
                  ...form,
                  branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
                  subscriberId: subscribers.find((s) => !s.archived)?.id ?? '',
                  reportedComplaint: '',
                  visitNote: '',
                });
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Log Ticket
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-graphite-200 bg-white p-1 dark:border-graphite-800 dark:bg-graphite-900">
          <button
            type="button"
            onClick={() => setView('board')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              view === 'board' ? 'bg-brand-violet-600 text-white' : 'text-graphite-600 dark:text-graphite-300'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" /> Stage Board
          </button>
          <button
            type="button"
            onClick={() => setView('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              view === 'table' ? 'bg-brand-violet-600 text-white' : 'text-graphite-600 dark:text-graphite-300'
            }`}
          >
            <List className="h-3.5 w-3.5" /> Table View
          </button>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ticket, tech, complaint..."
          className="w-60 rounded-lg border border-graphite-200 bg-white px-3 py-1.5 text-xs focus:border-brand-violet-500 focus:outline-none dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Headphones className="h-5 w-5" />}
          title="No service tickets found"
          description="Log a new demo installation or complaint ticket to populate the schedule board."
        />
      ) : view === 'board' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {KANBAN_COLS.map((col) => {
            const colItems = filtered.filter((t) => t.status === col);
            return (
              <div
                key={col}
                className="flex flex-col rounded-xl border border-graphite-200 bg-graphite-100/60 p-2.5 dark:border-graphite-800 dark:bg-graphite-900/60"
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-graphite-800 dark:text-graphite-200">
                    {humanize(col)}
                  </span>
                  <Badge tone={statusTone(col)}>{colItems.length}</Badge>
                </div>
                <div className="space-y-2">
                  {colItems.length === 0 ? (
                    <p className="py-6 text-center text-[11px] text-graphite-400">No tickets</p>
                  ) : (
                    colItems.map((t) => {
                      const sub = subscribers.find((s) => s.id === t.subscriberId);
                      return (
                        <Card key={t.id} className="p-2.5 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] font-semibold text-brand-violet-600 dark:text-brand-violet-400">
                              {t.ref}
                            </span>
                            <Badge tone={statusTone(t.priority)}>{humanize(t.priority)}</Badge>
                          </div>
                          <p className="font-semibold text-graphite-900 dark:text-white leading-snug">
                            {sub?.alias ?? t.connectionId}
                          </p>
                          <p className="text-[11px] text-graphite-600 dark:text-graphite-400 line-clamp-2">
                            {t.reportedComplaint}
                          </p>
                          <div className="pt-1 text-[10px] text-graphite-500">
                            <div>{formatDisplayDate(t.scheduledDate)} · {t.slotLabel}</div>
                            <div>Tech: {t.technicianAlias}</div>
                          </div>
                          {canEdit && (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full mt-1"
                              onClick={() =>
                                setVisitNoteTarget({
                                  id: t.id,
                                  ref: t.ref,
                                  status: t.status,
                                  note: t.visitNote,
                                })
                              }
                            >
                              Update Stage / Note
                            </Button>
                          )}
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-graphite-200 bg-graphite-50 text-graphite-600 dark:border-graphite-800 dark:bg-graphite-950 dark:text-graphite-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref</th>
                  <th className="px-4 py-3 font-semibold">Subscriber / Conn</th>
                  <th className="px-4 py-3 font-semibold">Request Type</th>
                  <th className="px-4 py-3 font-semibold">Slot</th>
                  <th className="px-4 py-3 font-semibold">Technician</th>
                  <th className="px-4 py-3 font-semibold">Complaint</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {filtered.map((t) => {
                  const sub = subscribers.find((s) => s.id === t.subscriberId);
                  return (
                    <tr key={t.id} className="hover:bg-graphite-50/70 dark:hover:bg-graphite-800/40">
                      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-brand-violet-600">{t.ref}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-graphite-900 dark:text-white">{sub?.alias ?? t.subscriberId}</p>
                        <p className="font-mono text-[10px] text-graphite-500">{t.connectionId}</p>
                      </td>
                      <td className="px-4 py-3">{humanize(t.requestType)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div>{formatDisplayDate(t.scheduledDate)}</div>
                        <div className="text-[10px] text-graphite-500">{t.slotLabel}</div>
                      </td>
                      <td className="px-4 py-3">{t.technicianAlias}</td>
                      <td className="px-4 py-3 max-w-xs truncate">{t.reportedComplaint}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(t.status)}>{humanize(t.status)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setVisitNoteTarget({ id: t.id, ref: t.ref, status: t.status, note: t.visitNote })
                            }
                          >
                            Update
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* New Ticket Modal */}
      <Modal open={modalOpen} title="Log Service Desk Ticket" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Subscriber" required error={errors.subscriberId}>
              <select
                className={inputCls}
                value={form.subscriberId}
                onChange={(e) => {
                  const sub = subscribers.find((s) => s.id === e.target.value);
                  setForm({ ...form, subscriberId: e.target.value, branchId: sub?.branchId ?? form.branchId });
                }}
              >
                {subscribers.filter((s) => !s.archived).map((s) => (
                  <option key={s.id} value={s.id}>{s.alias} ({s.connectionId})</option>
                ))}
              </select>
            </Field>
            <Field label="Request Type">
              <select
                className={inputCls}
                value={form.requestType}
                onChange={(e) => setForm({ ...form, requestType: e.target.value as TicketRequestType })}
              >
                <option value="new_installation">New Installation</option>
                <option value="no_signal">No Signal (Demo)</option>
                <option value="box_replacement">Box Replacement</option>
                <option value="package_change">Package Change</option>
                <option value="relocation">Relocation</option>
                <option value="disconnection_return">Disconnection / Return</option>
                <option value="billing_query">Billing Query</option>
              </select>
            </Field>
            <Field label="Priority">
              <select
                className={inputCls}
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
            <Field label="Scheduled Date" required error={errors.scheduledDate}>
              <input type="date" className={inputCls} value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} />
            </Field>
            <Field label="Slot">
              <select className={inputCls} value={form.slotLabel} onChange={(e) => setForm({ ...form, slotLabel: e.target.value })}>
                {SLOTS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Technician Alias" required error={errors.technicianAlias}>
              <input className={inputCls} value={form.technicianAlias} onChange={(e) => setForm({ ...form, technicianAlias: e.target.value })} />
            </Field>
          </div>
          <Field label="Reported Complaint" required error={errors.reportedComplaint}>
            <textarea rows={2} className={inputCls} value={form.reportedComplaint} onChange={(e) => setForm({ ...form, reportedComplaint: e.target.value })} />
          </Field>
          <Field label="Manually Recorded Visit Note">
            <textarea rows={2} className={inputCls} value={form.visitNote} onChange={(e) => setForm({ ...form, visitNote: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Ticket</Button>
          </div>
        </form>
      </Modal>

      {/* Update Stage / Visit Note Modal */}
      <Modal
        open={!!visitNoteTarget}
        title={`Update ${visitNoteTarget?.ref ?? ''}`}
        onClose={() => setVisitNoteTarget(null)}
      >
        {visitNoteTarget && (
          <div className="space-y-3">
            <Field label="Ticket Status">
              <select
                className={inputCls}
                value={visitNoteTarget.status}
                onChange={(e) => setVisitNoteTarget({ ...visitNoteTarget, status: e.target.value as TicketStatus })}
              >
                <option value="open">Open</option>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="on_hold">On Hold</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </Field>
            <Field label="Manually Recorded Visit Note">
              <textarea
                rows={3}
                className={inputCls}
                value={visitNoteTarget.note}
                onChange={(e) => setVisitNoteTarget({ ...visitNoteTarget, note: e.target.value })}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setVisitNoteTarget(null)}>Cancel</Button>
              <Button
                variant="primary"
                onClick={() => {
                  transitionTicketStatus(visitNoteTarget.id, visitNoteTarget.status, visitNoteTarget.note);
                  setVisitNoteTarget(null);
                }}
              >
                Save Update
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
