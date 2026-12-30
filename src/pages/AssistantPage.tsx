import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight, ShieldAlert, Send } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { formatDisplayDate, formatINR, roundCurrency } from '../domain/calculations';

interface AssistantReply {
  question: string;
  summary: string;
  filtersApplied: string;
  items: Array<{ ref: string; title: string; meta: string; to: string }>;
  abstained?: boolean;
}

const SUGGESTIONS = [
  'Show overdue invoices and total balance',
  'Which set-top boxes are available in stock?',
  'List pending activation subscribers',
  'What service tickets are open or urgent?',
  'Summarize active package mix',
  'How much has been collected so far?',
];

export function AssistantPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [replies, setReplies] = useState<AssistantReply[]>([]);

  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const branches = useAppStore((s) => s.branches);
  const packages = useAppStore((s) => s.packages);
  const subscribers = useAppStore((s) => s.subscribers);
  const boxes = useAppStore((s) => s.boxes);
  const tickets = useAppStore((s) => s.tickets);
  const invoices = useAppStore((s) => s.invoices);
  const collections = useAppStore((s) => s.collections);
  const settings = useAppStore((s) => s.settings);

  const inBranch = (bid: string) => activeBranchId === 'ALL' || bid === activeBranchId;
  const branchName =
    activeBranchId === 'ALL'
      ? 'All Branches'
      : branches.find((b) => b.id === activeBranchId)?.name ?? activeBranchId;

  const answerQuestion = (raw: string) => {
    const q = raw.trim().toLowerCase();
    if (!q) return;

    let reply: AssistantReply;

    if (q.includes('overdue') || q.includes('balance') || q.includes('due')) {
      const overdue = invoices.filter((i) => !i.archived && i.status === 'overdue' && inBranch(i.branchId));
      const total = roundCurrency(overdue.reduce((s, i) => s + i.balance, 0));
      reply = {
        question: raw,
        summary: `Found ${overdue.length} overdue invoice(s) totaling ${formatINR(total, settings.currencySymbol)} in ${branchName}.`,
        filtersApplied: `status = "overdue", branch = "${branchName}", archived = false`,
        items: overdue.map((i) => ({
          ref: i.ref,
          title: i.subscriberAlias,
          meta: `Due ${formatDisplayDate(i.dueDate)} · Bal ${formatINR(i.balance, settings.currencySymbol)}`,
          to: '/billing',
        })),
      };
    } else if (q.includes('stb') || q.includes('box') || q.includes('stock') || q.includes('faulty')) {
      const avail = boxes.filter(
        (b) => !b.archived && inBranch(b.branchId) && (b.status === 'in_stock' || b.status === 'returned')
      );
      const faulty = boxes.filter((b) => !b.archived && inBranch(b.branchId) && b.status === 'faulty');
      reply = {
        question: raw,
        summary: `${avail.length} STB unit(s) available for assignment (in_stock or returned), and ${faulty.length} flagged faulty in ${branchName}.`,
        filtersApplied: `status IN ("in_stock","returned","faulty"), branch = "${branchName}"`,
        items: [...avail, ...faulty].map((b) => ({
          ref: b.deviceId,
          title: `${b.model} (${b.status.replace('_', ' ')})`,
          meta: `${b.serialPlaceholder} · Condition: ${b.condition}`,
          to: '/inventory',
        })),
      };
    } else if (q.includes('pending') || q.includes('activation') || q.includes('new connection')) {
      const pending = subscribers.filter(
        (s) => !s.archived && inBranch(s.branchId) && s.status === 'pending_activation'
      );
      reply = {
        question: raw,
        summary: `${pending.length} subscriber(s) currently awaiting activation / STB allocation in ${branchName}.`,
        filtersApplied: `status = "pending_activation", branch = "${branchName}"`,
        items: pending.map((s) => ({
          ref: s.ref,
          title: s.alias,
          meta: `${s.connectionId} · ${s.siteArea}`,
          to: '/subscribers',
        })),
      };
    } else if (q.includes('ticket') || q.includes('complaint') || q.includes('support') || q.includes('urgent')) {
      const open = tickets.filter(
        (t) => !t.archived && inBranch(t.branchId) && !['resolved', 'closed', 'cancelled'].includes(t.status)
      );
      const urgent = open.filter((t) => t.priority === 'urgent' || t.priority === 'high');
      reply = {
        question: raw,
        summary: `${open.length} open service ticket(s) (${urgent.length} high/urgent priority) in ${branchName}.`,
        filtersApplied: `status NOT IN ("resolved","closed","cancelled"), branch = "${branchName}"`,
        items: open.map((t) => ({
          ref: t.ref,
          title: t.reportedComplaint,
          meta: `${t.priority.toUpperCase()} · ${formatDisplayDate(t.scheduledDate)} · ${t.technicianAlias}`,
          to: '/service-desk',
        })),
      };
    } else if (q.includes('package') || q.includes('mix') || q.includes('plan')) {
      const activePkgs = packages.filter((p) => !p.archived && p.active);
      reply = {
        question: raw,
        summary: `${activePkgs.length} active packages in catalogue. Counts below reflect non-disconnected subscribers in ${branchName}.`,
        filtersApplied: `package.active = true, branch = "${branchName}"`,
        items: activePkgs.map((p) => {
          const count = subscribers.filter(
            (s) => !s.archived && inBranch(s.branchId) && s.status !== 'disconnected' && s.packageId === p.id
          ).length;
          return {
            ref: p.packageCode,
            title: `${p.name} (${p.version})`,
            meta: `${formatINR(p.price, settings.currencySymbol)} · ${count} subscriber(s)`,
            to: '/catalogue',
          };
        }),
      };
    } else if (q.includes('collect') || q.includes('receipt') || q.includes('revenue') || q.includes('paid')) {
      const rec = collections.filter((c) => c.status === 'recorded' && inBranch(c.branchId));
      const total = roundCurrency(rec.reduce((s, c) => s + c.amount, 0));
      reply = {
        question: raw,
        summary: `${rec.length} recorded collection receipt(s) totaling ${formatINR(total, settings.currencySymbol)} in ${branchName}.`,
        filtersApplied: `collection.status = "recorded", branch = "${branchName}"`,
        items: rec.slice(0, 6).map((c) => ({
          ref: c.ref,
          title: c.subscriberAlias,
          meta: `${formatINR(c.amount, settings.currencySymbol)} · ${c.collectorAlias} · ${formatDisplayDate(c.receiptDate)}`,
          to: '/collections',
        })),
      };
    } else {
      reply = {
        question: raw,
        summary:
          'I could not match that question to a verified local query rule. I abstain rather than guessing. Try asking about overdue invoices, STB stock, pending activations, open service tickets, package mix, or collections.',
        filtersApplied: 'No matching deterministic rule — abstained.',
        items: [],
        abstained: true,
      };
    }

    setReplies((prev) => [reply, ...prev]);
    setQuery('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Local Assistant (Demo)"
        subtitle="Simulated local assistant — no external AI. Deterministic rule-based queries over your browser records."
      />

      <Card className="border-brand-violet-200 bg-brand-violet-50/60 p-4 dark:border-brand-violet-800/60 dark:bg-brand-violet-950/30">
        <div className="flex items-start gap-2.5 text-xs text-brand-violet-900 dark:text-brand-violet-200">
          <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0 text-brand-violet-600 dark:text-brand-violet-400" />
          <div>
            <strong>Simulated local assistant — no external AI:</strong> All answers are computed directly from the current store ({branchName}) using transparent keyword/filter rules. No generative AI API, predictions, or external network calls are used.
          </div>
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            answerQuestion(query);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about overdue invoices, STB stock, tickets, collections..."
            className="flex-1 rounded-lg border border-graphite-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-violet-500 focus:outline-none dark:border-graphite-700 dark:bg-graphite-950 dark:text-graphite-100"
          />
          <Button type="submit" variant="primary">
            <Send className="h-4 w-4" /> Ask
          </Button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => answerQuestion(s)}
              className="rounded-full border border-graphite-200 bg-graphite-50 px-3 py-1 text-[11px] font-medium text-graphite-700 hover:border-brand-violet-400 hover:text-brand-violet-700 dark:border-graphite-700 dark:bg-graphite-800 dark:text-graphite-300"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        {replies.length === 0 ? (
          <Card className="p-8 text-center text-xs text-graphite-500">
            <Sparkles className="mx-auto mb-2 h-6 w-6 text-brand-violet-500" />
            Click a suggested question above or type a keyword query to inspect live counts from local storage.
          </Card>
        ) : (
          replies.map((r, idx) => (
            <Card key={idx} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-graphite-900 dark:text-white">“{r.question}”</p>
                <Badge tone={r.abstained ? 'amber' : 'green'}>
                  {r.abstained ? 'Abstained' : 'Verified Local Query'}
                </Badge>
              </div>
              <p className="text-xs text-graphite-700 dark:text-graphite-300">{r.summary}</p>
              <p className="rounded bg-graphite-100 px-2.5 py-1 font-mono text-[10px] text-graphite-600 dark:bg-graphite-800 dark:text-graphite-400">
                Filters: {r.filtersApplied}
              </p>
              {r.items.length > 0 && (
                <div className="divide-y divide-graphite-100 rounded-lg border border-graphite-200 dark:divide-graphite-800 dark:border-graphite-800">
                  {r.items.slice(0, 6).map((item, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => navigate(item.to)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-graphite-50 dark:hover:bg-graphite-800/50"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-semibold text-brand-violet-600 mr-2">
                          {item.ref}
                        </span>
                        <span className="font-medium text-graphite-900 dark:text-white">{item.title}</span>
                        <p className="text-[10px] text-graphite-500">{item.meta}</p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-graphite-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
