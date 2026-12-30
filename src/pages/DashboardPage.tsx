import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  HardDrive,
  ReceiptIndianRupee,
  Headphones,
  Wallet,
  Tv,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Card, humanize, PageHeader, statusTone } from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { formatDisplayDate, formatINR, roundCurrency } from '../domain/calculations';

const PIE_COLORS = ['#7c3aed', '#d99b1e', '#46485b', '#a78bfa', '#f59e0b', '#6366f1'];

export function DashboardPage() {
  const navigate = useNavigate();
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const branches = useAppStore((s) => s.branches);
  const packages = useAppStore((s) => s.packages);
  const subscribers = useAppStore((s) => s.subscribers);
  const boxes = useAppStore((s) => s.boxes);
  const tickets = useAppStore((s) => s.tickets);
  const invoices = useAppStore((s) => s.invoices);
  const collections = useAppStore((s) => s.collections);
  const auditLog = useAppStore((s) => s.auditLog);
  const settings = useAppStore((s) => s.settings);

  const inBranch = (branchId: string) => activeBranchId === 'ALL' || branchId === activeBranchId;

  const stats = useMemo(() => {
    const scopedSubs = subscribers.filter((s) => !s.archived && inBranch(s.branchId));
    const scopedBoxes = boxes.filter((b) => !b.archived && inBranch(b.branchId));
    const scopedTickets = tickets.filter((t) => !t.archived && inBranch(t.branchId));
    const scopedInvoices = invoices.filter((i) => !i.archived && i.status !== 'void' && inBranch(i.branchId));
    const scopedCollections = collections.filter((c) => c.status === 'recorded' && inBranch(c.branchId));

    const activeSubs = scopedSubs.filter((s) => s.status === 'active').length;
    const overdueSubs = scopedSubs.filter((s) => s.status === 'overdue').length;
    const pendingSubs = scopedSubs.filter((s) => s.status === 'pending_activation').length;

    const inStockBoxes = scopedBoxes.filter((b) => b.status === 'in_stock' || b.status === 'returned').length;
    const assignedBoxes = scopedBoxes.filter((b) => b.status === 'assigned').length;
    const faultyBoxes = scopedBoxes.filter((b) => b.status === 'faulty').length;

    const openTickets = scopedTickets.filter((t) => !['resolved', 'closed', 'cancelled'].includes(t.status));
    const overdueInvoices = scopedInvoices.filter((i) => i.status === 'overdue');
    const dueInvoices = scopedInvoices.filter((i) => i.status === 'posted' || i.status === 'partially_paid');
    const outstandingBalance = roundCurrency(scopedInvoices.reduce((sum, i) => sum + i.balance, 0));
    const totalCollected = roundCurrency(scopedCollections.reduce((sum, c) => sum + c.amount, 0));

    const pkgCounts = packages
      .filter((p) => !p.archived)
      .map((p) => ({
        name: p.packageCode,
        fullName: p.name,
        value: scopedSubs.filter((s) => s.packageId === p.id && s.status !== 'disconnected').length,
      }))
      .filter((d) => d.value > 0);

    const branchRevenue = branches
      .filter((b) => inBranch(b.id))
      .map((b) => ({
        name: b.code,
        billed: roundCurrency(
          invoices
            .filter((i) => !i.archived && i.status !== 'void' && i.branchId === b.id)
            .reduce((sum, i) => sum + i.totalAmount, 0)
        ),
        collected: roundCurrency(
          collections
            .filter((c) => c.status === 'recorded' && c.branchId === b.id)
            .reduce((sum, c) => sum + c.amount, 0)
        ),
      }));

    return {
      totalSubs: scopedSubs.length,
      activeSubs,
      overdueSubs,
      pendingSubs,
      totalBoxes: scopedBoxes.length,
      inStockBoxes,
      assignedBoxes,
      faultyBoxes,
      openTickets,
      overdueInvoices,
      dueInvoices,
      outstandingBalance,
      totalCollected,
      pkgCounts,
      branchRevenue,
      upcomingRenewals: scopedSubs
        .filter((s) => s.status !== 'disconnected')
        .sort((a, b) => a.renewalDate.localeCompare(b.renewalDate))
        .slice(0, 5),
    };
  }, [activeBranchId, branches, packages, subscribers, boxes, tickets, invoices, collections]);

  const branchLabel =
    activeBranchId === 'ALL'
      ? 'All Branches (Combined)'
      : branches.find((b) => b.id === activeBranchId)?.name ?? activeBranchId;

  const kpis = [
    {
      label: 'Active Connections',
      value: stats.activeSubs,
      sub: `${stats.pendingSubs} pending · ${stats.overdueSubs} overdue (of ${stats.totalSubs})`,
      icon: <Users className="h-4 w-4 text-brand-violet-600 dark:text-brand-violet-400" />,
      to: '/subscribers',
    },
    {
      label: 'Package Mix',
      value: packages.filter((p) => p.active && !p.archived).length,
      sub: `${stats.pkgCounts.length} active tiers in use`,
      icon: <Tv className="h-4 w-4 text-brand-gold-600 dark:text-brand-gold-400" />,
      to: '/catalogue',
    },
    {
      label: 'STB Stock / Assigned',
      value: `${stats.inStockBoxes} / ${stats.assignedBoxes}`,
      sub: `${stats.faultyBoxes} faulty · ${stats.totalBoxes} total units`,
      icon: <HardDrive className="h-4 w-4 text-brand-violet-600 dark:text-brand-violet-400" />,
      to: '/inventory',
    },
    {
      label: 'Renewals Due / Overdue',
      value: `${stats.dueInvoices.length} / ${stats.overdueInvoices.length}`,
      sub: 'Open cycle invoices (excl. void)',
      icon: <ReceiptIndianRupee className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
      to: '/billing',
    },
    {
      label: 'Open Support Tickets',
      value: stats.openTickets.length,
      sub: `${stats.openTickets.filter((t) => t.priority === 'urgent' || t.priority === 'high').length} high/urgent priority`,
      icon: <Headphones className="h-4 w-4 text-sky-600 dark:text-sky-400" />,
      to: '/service-desk',
    },
    {
      label: 'Collection Balance',
      value: formatINR(stats.outstandingBalance, settings.currencySymbol),
      sub: `${formatINR(stats.totalCollected, settings.currencySymbol)} collected (recorded)`,
      icon: <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
      to: '/collections',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Dashboard"
        subtitle={`Scope: ${branchLabel} · All metrics derived live from local demo records.`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => navigate('/assistant')}>
              <Sparkles className="h-3.5 w-3.5 text-brand-violet-600" />
              Ask Local Assistant
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/subscribers')}>
              New Connection
            </Button>
          </>
        }
      />

      {/* Demo Banner */}
      <div className="flex flex-col gap-2 rounded-xl border border-brand-gold-300/70 bg-brand-gold-50/70 px-4 py-3 text-xs text-brand-gold-900 dark:border-brand-gold-700/50 dark:bg-brand-gold-900/20 dark:text-brand-gold-200 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-brand-gold-600 dark:text-brand-gold-400" />
          <span>
            <strong>Commercial Demo Environment:</strong> Synthetic subscriber, STB, billing, and WhatsApp draft records stored only in browser LocalStorage.
          </span>
        </div>
        <button
          type="button"
          onClick={() => navigate('/catalogue')}
          className="inline-flex items-center gap-1 font-semibold text-brand-violet-700 hover:underline dark:text-brand-violet-300 whitespace-nowrap"
        >
          Compare Packages <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => navigate(kpi.to)}
            className="group rounded-xl border border-graphite-200 bg-white p-4 text-left shadow-sm transition-all hover:border-brand-violet-400 hover:shadow-md dark:border-graphite-800 dark:bg-graphite-900 dark:hover:border-brand-violet-600"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-graphite-500 dark:text-graphite-400">
                {kpi.label}
              </span>
              <span className="rounded-lg bg-graphite-100 p-2 dark:bg-graphite-800">{kpi.icon}</span>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-graphite-900 tabular-nums dark:text-white">
              {kpi.value}
            </p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-graphite-500 dark:text-graphite-400">
              <span>{kpi.sub}</span>
              <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100 text-brand-violet-600" />
            </div>
          </button>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-graphite-900 dark:text-white">
                Billed vs Collected by Branch (INR)
              </h2>
              <p className="text-xs text-graphite-500 dark:text-graphite-400">
                Excludes voided invoices and reversed receipts
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/reports')}>
              Reports
            </Button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.branchRevenue} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d7d8e0" opacity={0.4} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(v: number) => formatINR(v, settings.currencySymbol)}
                  contentStyle={{ borderRadius: 8, fontSize: 12 }}
                />
                <Bar dataKey="billed" name="Billed" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#d99b1e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-graphite-900 dark:text-white">
                Subscriber Package Mix
              </h2>
              <p className="text-xs text-graphite-500 dark:text-graphite-400">
                Active &amp; non-disconnected connections
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/catalogue')}>
              Catalogue
            </Button>
          </div>
          {stats.pkgCounts.length === 0 ? (
            <p className="py-16 text-center text-xs text-graphite-500">No active subscribers in scope.</p>
          ) : (
            <div className="h-64 flex flex-col">
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.pkgCounts}
                      dataKey="value"
                      nameKey="fullName"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {stats.pkgCounts.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px]">
                {stats.pkgCounts.map((item, idx) => (
                  <span key={item.name} className="inline-flex items-center gap-1 text-graphite-600 dark:text-graphite-300">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    {item.name} ({item.value})
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Operational Queues */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Overdue Exceptions */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-graphite-900 dark:text-white">Overdue Invoices</h2>
            <Badge tone="red">{stats.overdueInvoices.length}</Badge>
          </div>
          <div className="space-y-2.5">
            {stats.overdueInvoices.length === 0 ? (
              <p className="text-xs text-graphite-500">No overdue invoices in this branch scope.</p>
            ) : (
              stats.overdueInvoices.slice(0, 4).map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-lg border border-graphite-100 bg-graphite-50/70 p-2.5 dark:border-graphite-800 dark:bg-graphite-950/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-graphite-900 dark:text-white">
                      {inv.ref} · {inv.subscriberAlias}
                    </p>
                    <p className="text-[11px] text-graphite-500">Due {formatDisplayDate(inv.dueDate)}</p>
                  </div>
                  <span className="ml-2 text-xs font-bold text-rose-600 tabular-nums dark:text-rose-400">
                    {formatINR(inv.balance, settings.currencySymbol)}
                  </span>
                </div>
              ))
            )}
          </div>
          <Button variant="ghost" size="sm" className="mt-3 w-full" onClick={() => navigate('/billing')}>
            Open Renewals &amp; Billing
          </Button>
        </Card>

        {/* Upcoming Renewals */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-graphite-900 dark:text-white flex items-center gap-1.5">
              <CalendarClock className="h-4 w-4 text-brand-violet-600" />
              Upcoming Renewals
            </h2>
            <Badge tone="violet">{stats.upcomingRenewals.length}</Badge>
          </div>
          <div className="space-y-2.5">
            {stats.upcomingRenewals.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center justify-between rounded-lg border border-graphite-100 bg-graphite-50/70 p-2.5 dark:border-graphite-800 dark:bg-graphite-950/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-graphite-900 dark:text-white">{sub.alias}</p>
                  <p className="text-[11px] text-graphite-500">{sub.connectionId}</p>
                </div>
                <Badge tone={statusTone(sub.status)}>{formatDisplayDate(sub.renewalDate)}</Badge>
              </div>
            ))}
          </div>
          <Button variant="ghost" size="sm" className="mt-3 w-full" onClick={() => navigate('/subscribers')}>
            View All Subscribers
          </Button>
        </Card>

        {/* Recent Activity */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-graphite-900 dark:text-white">Recent Audit Activity</h2>
            <Badge tone="slate">{auditLog.length}</Badge>
          </div>
          <div className="space-y-2.5">
            {auditLog.slice(0, 5).map((entry) => (
              <div key={entry.id} className="border-l-2 border-brand-violet-500 pl-2.5">
                <p className="text-xs font-medium text-graphite-900 dark:text-white line-clamp-1">
                  {entry.summary}
                </p>
                <p className="text-[10px] text-graphite-500">
                  {entry.actorLabel} · {humanize(entry.action)} · {formatDisplayDate(entry.timestamp.slice(0, 10))}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
