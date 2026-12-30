import { useState } from 'react';
import { MessageSquare, Copy, CheckCircle2, Plus } from 'lucide-react';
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
import { formatDisplayDate, formatINR } from '../domain/calculations';
import type { ReminderChannel, ReminderDraft } from '../domain/types';

export function CommunicationsPage() {
  const [modalOpen, setModalOpen] = useState(false);

  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const subscribers = useAppStore((s) => s.subscribers);
  const invoices = useAppStore((s) => s.invoices);
  const packages = useAppStore((s) => s.packages);
  const reminders = useAppStore((s) => s.reminders);
  const settings = useAppStore((s) => s.settings);
  const createReminderDraft = useAppStore((s) => s.createReminderDraft);
  const updateReminderStatus = useAppStore((s) => s.updateReminderStatus);
  const pushToast = useAppStore((s) => s.pushToast);

  const [form, setForm] = useState({
    subscriberId: subscribers.find((s) => !s.archived)?.id ?? '',
    invoiceId: '',
    channel: 'whatsapp_demo' as ReminderChannel,
    eventType: 'renewal_due' as ReminderDraft['eventType'],
    message: '',
  });

  const buildTemplate = (subId: string, eventType: ReminderDraft['eventType'], invId?: string) => {
    const sub = subscribers.find((s) => s.id === subId);
    const inv = invoices.find((i) => i.id === invId);
    const pkg = packages.find((p) => p.id === sub?.packageId);
    if (!sub) return '';
    if (eventType === 'overdue_notice') {
      return settings.reminderTemplateOverdue
        .replace('{alias}', sub.alias)
        .replace('{invoiceRef}', inv?.ref ?? 'INV-DEMO')
        .replace('{balance}', formatINR(inv?.balance ?? 0, settings.currencySymbol))
        .replace('{dueDate}', formatDisplayDate(inv?.dueDate ?? sub.renewalDate))
        .replace('{collector}', sub.collectorAlias);
    }
    return settings.reminderTemplateRenewal
      .replace('{alias}', sub.alias)
      .replace('{connectionId}', sub.connectionId)
      .replace('{package}', pkg?.name ?? 'Package')
      .replace('{invoiceRef}', inv?.ref ?? 'INV-DEMO')
      .replace('{amount}', formatINR(inv?.totalAmount ?? pkg?.price ?? 0, settings.currencySymbol))
      .replace('{dueDate}', formatDisplayDate(inv?.dueDate ?? sub.renewalDate));
  };

  const openNewDraft = () => {
    const sub = subscribers.find((s) => s.status === 'overdue') ?? subscribers[0];
    const inv = invoices.find((i) => i.subscriberId === sub?.id && i.balance > 0);
    setForm({
      subscriberId: sub?.id ?? '',
      invoiceId: inv?.id ?? '',
      channel: 'whatsapp_demo',
      eventType: inv?.status === 'overdue' ? 'overdue_notice' : 'renewal_due',
      message: sub ? buildTemplate(sub.id, inv?.status === 'overdue' ? 'overdue_notice' : 'renewal_due', inv?.id) : '',
    });
    setModalOpen(true);
  };

  const scoped = reminders.filter((r) => activeBranchId === 'ALL' || r.branchId === activeBranchId);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Communications (Local Preview Only)"
        subtitle="WhatsApp notification demo drafts — never sends real messages, connects to WhatsApp, or delivers externally."
        actions={
          <Button variant="primary" size="sm" onClick={openNewDraft}>
            <Plus className="h-3.5 w-3.5" /> New Reminder Draft
          </Button>
        }
      />

      {scoped.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" />}
          title="No reminder drafts yet"
          description="Compose a fictional WhatsApp/SMS preview draft for renewals or service updates."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {scoped.map((r) => (
            <Card key={r.id} className="p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-semibold text-brand-violet-600">{r.ref}</span>
                  <h3 className="text-sm font-semibold text-graphite-900 dark:text-white">{r.subscriberAlias}</h3>
                  <p className="text-[10px] text-graphite-500">
                    {humanize(r.channel)} · Recipient: {r.recipientLabel}
                    {r.invoiceRef ? ` · ${r.invoiceRef}` : ''}
                  </p>
                </div>
                <Badge tone={statusTone(r.status)}>{humanize(r.status)}</Badge>
              </div>
              <div className="rounded-lg border border-graphite-200 bg-graphite-50 p-3 text-graphite-800 dark:border-graphite-700 dark:bg-graphite-950 dark:text-graphite-200">
                {r.message}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(r.message);
                    pushToast({ tone: 'success', title: 'Draft copied to clipboard' });
                  }}
                >
                  <Copy className="h-3 w-3" /> Copy
                </Button>
                {r.status !== 'simulated_sent' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => updateReminderStatus(r.id, 'simulated_sent')}
                  >
                    <CheckCircle2 className="h-3 w-3" /> Mark Simulated Sent
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title="WhatsApp / SMS Notification Demo Draft"
        subtitle="Preview and store locally only — no external API or messaging action."
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Subscriber">
              <select
                className={inputCls}
                value={form.subscriberId}
                onChange={(e) => {
                  const subId = e.target.value;
                  const inv = invoices.find((i) => i.subscriberId === subId && i.balance > 0);
                  setForm({
                    ...form,
                    subscriberId: subId,
                    invoiceId: inv?.id ?? '',
                    message: buildTemplate(subId, form.eventType, inv?.id),
                  });
                }}
              >
                {subscribers.filter((s) => !s.archived).map((s) => (
                  <option key={s.id} value={s.id}>{s.alias}</option>
                ))}
              </select>
            </Field>
            <Field label="Channel (Demo)">
              <select
                className={inputCls}
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value as ReminderChannel })}
              >
                <option value="whatsapp_demo">WhatsApp Notification Demo</option>
                <option value="sms_demo">SMS Demo Draft</option>
                <option value="email_demo">Email Demo Draft</option>
              </select>
            </Field>
          </div>
          <Field label="Message Preview">
            <textarea
              rows={4}
              className={inputCls}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!form.message.trim()) return;
                createReminderDraft({
                  subscriberId: form.subscriberId,
                  invoiceId: form.invoiceId || null,
                  channel: form.channel,
                  eventType: form.eventType,
                  message: form.message.trim(),
                });
                setModalOpen(false);
              }}
            >
              Save Local Draft
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
