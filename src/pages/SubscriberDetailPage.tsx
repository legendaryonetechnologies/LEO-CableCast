import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, HardDrive, Headphones, ReceiptIndianRupee, Wallet } from 'lucide-react';
import { Badge, Button, Card, EmptyState, humanize, PageHeader, statusTone } from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { formatDisplayDate, formatINR, intervalLabel } from '../domain/calculations';

export function SubscriberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const subscribers = useAppStore((s) => s.subscribers);
  const branches = useAppStore((s) => s.branches);
  const packages = useAppStore((s) => s.packages);
  const boxes = useAppStore((s) => s.boxes);
  const invoices = useAppStore((s) => s.invoices);
  const collections = useAppStore((s) => s.collections);
  const tickets = useAppStore((s) => s.tickets);
  const settings = useAppStore((s) => s.settings);

  const sub = subscribers.find((s) => s.id === id);

  if (!sub) {
    return (
      <EmptyState
        icon={<ArrowLeft className="h-5 w-5" />}
        title="Subscriber record not found"
        description="This subscriber ID does not exist in your local demo store."
        action={
          <Button variant="primary" onClick={() => navigate('/subscribers')}>
            Back to Subscribers
          </Button>
        }
      />
    );
  }

  const branch = branches.find((b) => b.id === sub.branchId);
  const pkg = packages.find((p) => p.id === sub.packageId);
  const box = boxes.find((b) => b.id === sub.assignedBoxId);
  const subInvoices = invoices.filter((i) => i.subscriberId === sub.id);
  const subCollections = collections.filter((c) => c.subscriberId === sub.id);
  const subTickets = tickets.filter((t) => t.subscriberId === sub.id);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs">
        <Link
          to="/subscribers"
          className="inline-flex items-center gap-1 font-medium text-brand-violet-600 hover:underline dark:text-brand-violet-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Subscribers
        </Link>
        <span className="text-graphite-400">/</span>
        <span className="font-mono text-graphite-600 dark:text-graphite-300">{sub.ref}</span>
      </div>

      <PageHeader
        title={sub.alias}
        subtitle={`${sub.ref} · Connection ${sub.connectionId} · ${branch?.name ?? sub.branchId}`}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(sub.status)}>{humanize(sub.status)}</Badge>
            <Button variant="secondary" size="sm" onClick={() => navigate('/billing')}>
              Open Billing
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/service-desk')}>
              Log Ticket
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="p-4 text-xs space-y-2 md:col-span-2">
          <h2 className="text-sm font-semibold text-graphite-900 dark:text-white">Account Profile (Fictional)</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div><span className="text-graphite-500">Site / Area</span><p className="font-medium">{sub.siteArea}</p></div>
            <div><span className="text-graphite-500">Area Code</span><p className="font-mono font-medium">{sub.areaCode}</p></div>
            <div><span className="text-graphite-500">Contact Label</span><p className="font-medium">{sub.contactLabel}</p></div>
            <div><span className="text-graphite-500">Collector Alias</span><p className="font-medium">{sub.collectorAlias}</p></div>
            <div><span className="text-graphite-500">Start Date</span><p className="font-medium">{formatDisplayDate(sub.startDate)}</p></div>
            <div><span className="text-graphite-500">Next Renewal</span><p className="font-medium">{formatDisplayDate(sub.renewalDate)}</p></div>
            <div><span className="text-graphite-500">Current Package</span><p className="font-semibold text-brand-violet-600 dark:text-brand-violet-400">{pkg?.name ?? sub.packageId}</p></div>
            <div><span className="text-graphite-500">Cycle Rate</span><p className="font-medium tabular-nums">{pkg ? `${formatINR(pkg.price, settings.currencySymbol)} / ${intervalLabel(pkg.billingInterval)}` : '—'}</p></div>
            <div><span className="text-graphite-500">Deposit Held</span><p className="font-medium tabular-nums">{formatINR(sub.depositHeld, settings.currencySymbol)}</p></div>
          </div>
          {sub.notes && <p className="rounded-lg bg-graphite-50 p-2.5 text-graphite-600 dark:bg-graphite-950 dark:text-graphite-400">{sub.notes}</p>}
        </Card>

        <Card className="p-4 text-xs space-y-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-graphite-900 dark:text-white">
            <HardDrive className="h-4 w-4 text-brand-violet-600" /> Assigned Set-Top Box
          </h2>
          {box ? (
            <div className="space-y-1.5">
              <p className="font-mono text-sm font-bold text-brand-violet-700 dark:text-brand-violet-400">{box.deviceId}</p>
              <p className="font-medium">{box.model}</p>
              <p className="font-mono text-[11px] text-graphite-500">{box.serialPlaceholder}</p>
              <div className="flex gap-1.5 pt-1">
                <Badge tone={statusTone(box.status)}>{humanize(box.status)}</Badge>
                <Badge tone={statusTone(box.condition)}>{humanize(box.condition)}</Badge>
              </div>
              <p className="text-[11px] text-graphite-500 pt-1">Issued: {formatDisplayDate(box.issueDate)}</p>
            </div>
          ) : (
            <p className="text-graphite-500">No set-top box currently assigned.</p>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4 text-xs space-y-2.5">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-graphite-900 dark:text-white">
            <ReceiptIndianRupee className="h-4 w-4 text-brand-gold-600" /> Cycle Invoices ({subInvoices.length})
          </h2>
          {subInvoices.length === 0 ? (
            <p className="text-graphite-500">No invoices generated yet.</p>
          ) : (
            <div className="divide-y divide-graphite-100 dark:divide-graphite-800">
              {subInvoices.map((i) => (
                <div key={i.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-semibold">{i.ref} · {i.cycleLabel}</p>
                    <p className="text-[10px] text-graphite-500">Due {formatDisplayDate(i.dueDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{formatINR(i.totalAmount, settings.currencySymbol)}</p>
                    <Badge tone={statusTone(i.status)}>{humanize(i.status)}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 text-xs space-y-2.5">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-graphite-900 dark:text-white">
            <Wallet className="h-4 w-4 text-emerald-600" /> Collections ({subCollections.length})
          </h2>
          {subCollections.length === 0 ? (
            <p className="text-graphite-500">No receipts recorded yet.</p>
          ) : (
            <div className="divide-y divide-graphite-100 dark:divide-graphite-800">
              {subCollections.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-semibold">{c.ref} → {c.invoiceRef}</p>
                    <p className="text-[10px] text-graphite-500">{formatDisplayDate(c.receiptDate)} · {c.collectorAlias}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-emerald-600 tabular-nums">{formatINR(c.amount, settings.currencySymbol)}</p>
                    <Badge tone={statusTone(c.status)}>{humanize(c.status)}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4 text-xs space-y-2.5">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-graphite-900 dark:text-white">
          <Headphones className="h-4 w-4 text-sky-600" /> Service Desk Timeline ({subTickets.length})
        </h2>
        {subTickets.length === 0 ? (
          <p className="text-graphite-500">No tickets logged for this subscriber.</p>
        ) : (
          <div className="space-y-2">
            {subTickets.map((t) => (
              <div key={t.id} className="flex flex-col gap-1 rounded-lg border border-graphite-200 p-2.5 dark:border-graphite-800 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-mono font-semibold text-brand-violet-600 mr-2">{t.ref}</span>
                  <span className="font-medium">{humanize(t.requestType)}</span>
                  <p className="text-[11px] text-graphite-500">{t.reportedComplaint}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-graphite-500">{formatDisplayDate(t.scheduledDate)}</span>
                  <Badge tone={statusTone(t.status)}>{humanize(t.status)}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
