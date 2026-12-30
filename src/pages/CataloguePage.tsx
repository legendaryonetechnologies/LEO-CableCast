import { useMemo, useState } from 'react';
import { Plus, Copy, Archive, RotateCcw, Edit2, Check, Layers, Tv, History } from 'lucide-react';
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
} from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { can } from '../domain/permissions';
import { formatDisplayDate, formatINR, intervalLabel } from '../domain/calculations';
import { channelSchema, packageSchema } from '../domain/validation';
import type { BillingInterval, CablePackage, Channel, ChannelCategory } from '../domain/types';

const CATEGORIES: ChannelCategory[] = [
  'Regional',
  'News',
  'Movies',
  'Sports',
  'Entertainment',
  'Kids',
  'Infotainment',
  'Music',
  'HD Add-on',
];

export function CataloguePage() {
  const [tab, setTab] = useState<'packages' | 'compare' | 'channels'>('packages');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [channelErrors, setChannelErrors] = useState<Record<string, string>>({});

  const [packageModalOpen, setPackageModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<CablePackage | null>(null);
  const [packageErrors, setPackageErrors] = useState<Record<string, string>>({});
  const [selectedPackage, setSelectedPackage] = useState<CablePackage | null>(null);

  const currentRole = useAppStore((s) => s.currentRole);
  const globalSearch = useAppStore((s) => s.globalSearch);
  const channels = useAppStore((s) => s.channels);
  const packages = useAppStore((s) => s.packages);
  const subscribers = useAppStore((s) => s.subscribers);
  const settings = useAppStore((s) => s.settings);
  const createChannel = useAppStore((s) => s.createChannel);
  const updateChannel = useAppStore((s) => s.updateChannel);
  const toggleArchiveChannel = useAppStore((s) => s.toggleArchiveChannel);
  const createPackage = useAppStore((s) => s.createPackage);
  const updatePackage = useAppStore((s) => s.updatePackage);
  const duplicatePackage = useAppStore((s) => s.duplicatePackage);
  const toggleArchivePackage = useAppStore((s) => s.toggleArchivePackage);
  const pushToast = useAppStore((s) => s.pushToast);

  const canCreate = can(currentRole, 'catalogue', 'create');
  const canEdit = can(currentRole, 'catalogue', 'edit');
  const canArchive = can(currentRole, 'catalogue', 'archive');

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const [chForm, setChForm] = useState({
    label: '',
    category: 'Regional' as ChannelCategory,
    language: 'Tamil',
    genreCode: 'REG-TM',
    hdFlag: false,
    standalonePrice: 15,
    active: true,
    notes: '',
  });

  const [pkgForm, setPkgForm] = useState({
    packageCode: '',
    name: '',
    tier: 'Family' as CablePackage['tier'],
    channelIds: [] as string[],
    price: 299,
    billingInterval: 'monthly' as BillingInterval,
    version: 'v1.0',
    active: true,
    description: '',
    changeNote: '',
  });

  const filteredChannels = useMemo(
    () =>
      channels.filter((c) => {
        if (!showArchived && c.archived) return false;
        if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
        if (!effectiveSearch) return true;
        return (
          c.ref.toLowerCase().includes(effectiveSearch) ||
          c.label.toLowerCase().includes(effectiveSearch) ||
          c.language.toLowerCase().includes(effectiveSearch) ||
          c.genreCode.toLowerCase().includes(effectiveSearch)
        );
      }),
    [channels, showArchived, categoryFilter, effectiveSearch]
  );

  const filteredPackages = useMemo(
    () =>
      packages.filter((p) => {
        if (!showArchived && p.archived) return false;
        if (!effectiveSearch) return true;
        return (
          p.ref.toLowerCase().includes(effectiveSearch) ||
          p.packageCode.toLowerCase().includes(effectiveSearch) ||
          p.name.toLowerCase().includes(effectiveSearch) ||
          p.tier.toLowerCase().includes(effectiveSearch)
        );
      }),
    [packages, showArchived, effectiveSearch]
  );

  const activePackages = packages.filter((p) => !p.archived && p.active);
  const activeChannels = channels.filter((c) => !c.archived);

  const openNewChannel = () => {
    setEditingChannel(null);
    setChannelErrors({});
    setChForm({
      label: '',
      category: 'Regional',
      language: 'Tamil',
      genreCode: 'REG-TM',
      hdFlag: false,
      standalonePrice: 15,
      active: true,
      notes: '',
    });
    setChannelModalOpen(true);
  };

  const openEditChannel = (ch: Channel) => {
    setEditingChannel(ch);
    setChannelErrors({});
    setChForm({
      label: ch.label,
      category: ch.category,
      language: ch.language,
      genreCode: ch.genreCode,
      hdFlag: ch.hdFlag,
      standalonePrice: ch.standalonePrice,
      active: ch.active,
      notes: ch.notes,
    });
    setChannelModalOpen(true);
  };

  const submitChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = channelSchema.safeParse({
      ...chForm,
      standalonePrice: Number(chForm.standalonePrice),
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      setChannelErrors(errs);
      return;
    }
    const res = editingChannel
      ? updateChannel(editingChannel.id, parsed.data)
      : createChannel(parsed.data);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Action blocked', description: res.error });
      return;
    }
    setChannelModalOpen(false);
  };

  const openNewPackage = () => {
    setEditingPackage(null);
    setPackageErrors({});
    setPkgForm({
      packageCode: '',
      name: '',
      tier: 'Family',
      channelIds: activeChannels.slice(0, 3).map((c) => c.id),
      price: 299,
      billingInterval: 'monthly',
      version: 'v1.0',
      active: true,
      description: '',
      changeNote: 'Initial demo tier',
    });
    setPackageModalOpen(true);
  };

  const openEditPackage = (pkg: CablePackage) => {
    setEditingPackage(pkg);
    setPackageErrors({});
    setPkgForm({
      packageCode: pkg.packageCode,
      name: pkg.name,
      tier: pkg.tier,
      channelIds: [...pkg.channelIds],
      price: pkg.price,
      billingInterval: pkg.billingInterval,
      version: pkg.version,
      active: pkg.active,
      description: pkg.description,
      changeNote: '',
    });
    setPackageModalOpen(true);
  };

  const togglePkgChannel = (chId: string) => {
    setPkgForm((prev) => ({
      ...prev,
      channelIds: prev.channelIds.includes(chId)
        ? prev.channelIds.filter((id) => id !== chId)
        : [...prev.channelIds, chId],
    }));
  };

  const submitPackage = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = packageSchema.safeParse({ ...pkgForm, price: Number(pkgForm.price) });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      setPackageErrors(errs);
      return;
    }
    const res = editingPackage
      ? updatePackage(editingPackage.id, { ...parsed.data, branchScope: 'ALL' }, pkgForm.changeNote)
      : createPackage({ ...parsed.data, branchScope: 'ALL' });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Action blocked', description: res.error });
      return;
    }
    setPackageModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Channel & Package Catalogue"
        subtitle="Fictional channel records, versioned subscriber packages, and side-by-side bouquet comparison. No live streaming."
        actions={
          canCreate && (
            <>
              <Button variant="secondary" size="sm" onClick={openNewChannel}>
                <Tv className="h-3.5 w-3.5" /> New Channel
              </Button>
              <Button variant="primary" size="sm" onClick={openNewPackage}>
                <Plus className="h-3.5 w-3.5" /> New Package
              </Button>
            </>
          )
        }
      />

      {/* Tabs + Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border border-graphite-200 bg-white p-1 dark:border-graphite-800 dark:bg-graphite-900">
          {[
            { id: 'packages', label: `Packages (${packages.filter((p) => !p.archived).length})` },
            { id: 'compare', label: 'Package Comparison' },
            { id: 'channels', label: `Channels (${channels.filter((c) => !c.archived).length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id
                  ? 'bg-brand-violet-600 text-white shadow-sm'
                  : 'text-graphite-600 hover:bg-graphite-100 dark:text-graphite-300 dark:hover:bg-graphite-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter catalogue..."
            className="w-48 rounded-lg border border-graphite-200 bg-white px-3 py-1.5 text-xs focus:border-brand-violet-500 focus:outline-none dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
          />
          {tab === 'channels' && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-graphite-200 bg-white px-2.5 py-1.5 text-xs dark:border-graphite-700 dark:bg-graphite-900 dark:text-graphite-100"
            >
              <option value="ALL">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          {tab !== 'compare' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-graphite-600 dark:text-graphite-300">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-graphite-300 text-brand-violet-600"
              />
              Show archived
            </label>
          )}
        </div>
      </div>

      {/* Packages Cards View */}
      {tab === 'packages' && (
        filteredPackages.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No matching packages"
            description="Adjust your search filter or publish a new demo package."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPackages.map((pkg) => {
              const subCount = subscribers.filter((s) => !s.archived && s.status !== 'disconnected' && s.packageId === pkg.id).length;
              return (
                <Card key={pkg.id} className="flex flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-brand-violet-600 dark:text-brand-violet-400">
                          {pkg.packageCode}
                        </span>
                        <Badge tone="gold">{pkg.version}</Badge>
                        {!pkg.active && <Badge tone="slate">Inactive</Badge>}
                        {pkg.archived && <Badge tone="red">Archived</Badge>}
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-graphite-900 dark:text-white">
                        {pkg.name}
                      </h3>
                      <p className="text-[11px] text-graphite-500">{pkg.ref} · {pkg.tier}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-graphite-900 tabular-nums dark:text-white">
                        {formatINR(pkg.price, settings.currencySymbol)}
                      </p>
                      <p className="text-[10px] text-graphite-500">{intervalLabel(pkg.billingInterval)}</p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs text-graphite-600 dark:text-graphite-400 line-clamp-2">
                    {pkg.description || 'No description provided.'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge tone="violet">{pkg.channelIds.length} channels</Badge>
                    <Badge tone="blue">{subCount} subscribers</Badge>
                    <Badge tone="slate">{pkg.history.length} version(s)</Badge>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-graphite-100 pt-3 dark:border-graphite-800">
                    <Button variant="secondary" size="sm" onClick={() => setSelectedPackage(pkg)}>
                      <History className="h-3 w-3" /> History
                    </Button>
                    {canEdit && (
                      <Button variant="ghost" size="sm" onClick={() => openEditPackage(pkg)}>
                        <Edit2 className="h-3 w-3" /> Edit
                      </Button>
                    )}
                    {canCreate && (
                      <Button variant="ghost" size="sm" onClick={() => duplicatePackage(pkg.id)}>
                        <Copy className="h-3 w-3" /> Copy
                      </Button>
                    )}
                    {canArchive && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const res = toggleArchivePackage(pkg.id);
                          if (!res.ok) pushToast({ tone: 'error', title: 'Cannot archive', description: res.error });
                        }}
                      >
                        {pkg.archived ? <RotateCcw className="h-3 w-3" /> : <Archive className="h-3 w-3" />}
                        {pkg.archived ? 'Restore' : 'Archive'}
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* Package Comparison Matrix */}
      {tab === 'compare' && (
        <Card className="overflow-hidden">
          <div className="border-b border-graphite-200 px-4 py-3 dark:border-graphite-800">
            <h2 className="text-sm font-semibold text-graphite-900 dark:text-white">
              Package Comparison Matrix
            </h2>
            <p className="text-xs text-graphite-500">
              Side-by-side channel inclusion across all active demo packages.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-950">
                <tr className="border-b border-graphite-200 dark:border-graphite-800">
                  <th className="sticky left-0 z-10 bg-graphite-50 px-4 py-3 font-semibold text-graphite-700 dark:bg-graphite-950 dark:text-graphite-300">
                    Channel Label
                  </th>
                  {activePackages.map((p) => (
                    <th key={p.id} className="px-3 py-3 text-center">
                      <div className="font-semibold text-graphite-900 dark:text-white">{p.name}</div>
                      <div className="font-mono text-[10px] text-brand-violet-600 dark:text-brand-violet-400">
                        {formatINR(p.price, settings.currencySymbol)} / {intervalLabel(p.billingInterval)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {activeChannels.map((ch) => (
                  <tr key={ch.id} className="hover:bg-graphite-50/60 dark:hover:bg-graphite-800/40">
                    <td className="sticky left-0 bg-white px-4 py-2.5 font-medium text-graphite-900 dark:bg-graphite-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <span>{ch.label}</span>
                        {ch.hdFlag && <Badge tone="gold">HD</Badge>}
                      </div>
                      <span className="text-[10px] text-graphite-500">{ch.category} · {ch.language}</span>
                    </td>
                    {activePackages.map((p) => (
                      <td key={p.id} className="px-3 py-2.5 text-center">
                        {p.channelIds.includes(ch.id) ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span className="text-graphite-300 dark:text-graphite-700">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Channels Table */}
      {tab === 'channels' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-graphite-200 bg-graphite-50 text-graphite-600 dark:border-graphite-800 dark:bg-graphite-950 dark:text-graphite-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref</th>
                  <th className="px-4 py-3 font-semibold">Channel Label</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Language</th>
                  <th className="px-4 py-3 font-semibold">Genre Code</th>
                  <th className="px-4 py-3 font-semibold">A-la-carte</th>
                  <th className="px-4 py-3 font-semibold">Packages</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {filteredChannels.map((ch) => {
                  const pkgRefs = packages
                    .filter((p) => !p.archived && p.channelIds.includes(ch.id))
                    .map((p) => p.packageCode);
                  return (
                    <tr key={ch.id} className="hover:bg-graphite-50/70 dark:hover:bg-graphite-800/40">
                      <td className="px-4 py-3 font-mono text-[11px] text-graphite-500">{ch.ref}</td>
                      <td className="px-4 py-3 font-semibold text-graphite-900 dark:text-white">
                        {ch.label} {ch.hdFlag && <Badge tone="gold" className="ml-1">HD</Badge>}
                      </td>
                      <td className="px-4 py-3">{ch.category}</td>
                      <td className="px-4 py-3">{ch.language}</td>
                      <td className="px-4 py-3 font-mono text-[11px]">{ch.genreCode}</td>
                      <td className="px-4 py-3 tabular-nums">{formatINR(ch.standalonePrice, settings.currencySymbol)}</td>
                      <td className="px-4 py-3">
                        <span className="text-[11px] text-graphite-600 dark:text-graphite-400">
                          {pkgRefs.length > 0 ? pkgRefs.join(', ') : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={ch.archived ? 'red' : ch.active ? 'green' : 'slate'}>
                          {ch.archived ? 'Archived' : ch.active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {canEdit && (
                          <Button variant="ghost" size="sm" onClick={() => openEditChannel(ch)}>
                            Edit
                          </Button>
                        )}
                        {canArchive && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const res = toggleArchiveChannel(ch.id);
                              if (!res.ok) pushToast({ tone: 'error', title: 'Cannot archive', description: res.error });
                            }}
                          >
                            {ch.archived ? 'Restore' : 'Archive'}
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

      {/* Package Version History Drawer */}
      <Drawer
        open={!!selectedPackage}
        title={selectedPackage ? `${selectedPackage.name} (${selectedPackage.packageCode})` : ''}
        subtitle={selectedPackage ? `${selectedPackage.ref} · Current ${selectedPackage.version} · ${formatINR(selectedPackage.price, settings.currencySymbol)}` : ''}
        onClose={() => setSelectedPackage(null)}
      >
        {selectedPackage && (
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-graphite-500 mb-2">
                Included Channels ({selectedPackage.channelIds.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {selectedPackage.channelIds.map((id) => {
                  const ch = channels.find((c) => c.id === id);
                  return (
                    <Badge key={id} tone={ch?.hdFlag ? 'gold' : 'violet'}>
                      {ch?.label ?? id}
                    </Badge>
                  );
                })}
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-graphite-500 mb-3">
                Version History
              </h3>
              <div className="space-y-3">
                {[...selectedPackage.history].reverse().map((v, idx) => (
                  <div
                    key={`${v.version}-${idx}`}
                    className="rounded-lg border border-graphite-200 bg-graphite-50/70 p-3 dark:border-graphite-800 dark:bg-graphite-950/60"
                  >
                    <div className="flex items-center justify-between">
                      <Badge tone={idx === 0 ? 'green' : 'slate'}>{v.version}</Badge>
                      <span className="text-sm font-bold text-graphite-900 tabular-nums dark:text-white">
                        {formatINR(v.price, settings.currencySymbol)} / {humanize(v.billingInterval)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-graphite-700 dark:text-graphite-300">{v.changeNote}</p>
                    <p className="mt-1 text-[10px] text-graphite-500">
                      {v.channelIds.length} channels · Effective {formatDisplayDate(v.effectiveFrom)} · By {v.recordedBy}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Channel Form Modal */}
      <Modal
        open={channelModalOpen}
        title={editingChannel ? `Edit ${editingChannel.ref}` : 'New Fictional Channel Record'}
        subtitle="Catalogue metadata only — no media streaming or real broadcaster links."
        onClose={() => setChannelModalOpen(false)}
      >
        <form onSubmit={submitChannel} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Channel Label" required error={channelErrors.label}>
              <input
                className={inputCls}
                value={chForm.label}
                onChange={(e) => setChForm({ ...chForm, label: e.target.value })}
                placeholder="e.g., Kaveri Prime HD"
              />
            </Field>
            <Field label="Category" required error={channelErrors.category}>
              <select
                className={inputCls}
                value={chForm.category}
                onChange={(e) => setChForm({ ...chForm, category: e.target.value as ChannelCategory })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Language" required error={channelErrors.language}>
              <input
                className={inputCls}
                value={chForm.language}
                onChange={(e) => setChForm({ ...chForm, language: e.target.value })}
              />
            </Field>
            <Field label="Genre Code" required error={channelErrors.genreCode}>
              <input
                className={inputCls}
                value={chForm.genreCode}
                onChange={(e) => setChForm({ ...chForm, genreCode: e.target.value.toUpperCase() })}
              />
            </Field>
            <Field label="Standalone Price (INR)" required error={channelErrors.standalonePrice}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={chForm.standalonePrice}
                onChange={(e) => setChForm({ ...chForm, standalonePrice: Number(e.target.value) })}
              />
            </Field>
            <div className="flex items-end gap-4 pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-graphite-700 dark:text-graphite-300">
                <input
                  type="checkbox"
                  checked={chForm.hdFlag}
                  onChange={(e) => setChForm({ ...chForm, hdFlag: e.target.checked })}
                />
                HD Channel
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-graphite-700 dark:text-graphite-300">
                <input
                  type="checkbox"
                  checked={chForm.active}
                  onChange={(e) => setChForm({ ...chForm, active: e.target.checked })}
                />
                Active
              </label>
            </div>
          </div>
          <Field label="Notes">
            <textarea
              rows={2}
              className={inputCls}
              value={chForm.notes}
              onChange={(e) => setChForm({ ...chForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setChannelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingChannel ? 'Save Changes' : 'Create Channel'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Package Form Modal */}
      <Modal
        open={packageModalOpen}
        title={editingPackage ? `Edit ${editingPackage.ref}` : 'Create Package Bouquet'}
        subtitle="Changing version, price, or selected channels appends an entry to version history."
        onClose={() => setPackageModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={submitPackage} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Package Code" required error={packageErrors.packageCode}>
              <input
                className={inputCls}
                value={pkgForm.packageCode}
                onChange={(e) => setPkgForm({ ...pkgForm, packageCode: e.target.value.toUpperCase() })}
                placeholder="e.g., TN-PLUS"
              />
            </Field>
            <Field label="Package Name" required error={packageErrors.name}>
              <input
                className={inputCls}
                value={pkgForm.name}
                onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                placeholder="e.g., Tamil Plus HD"
              />
            </Field>
            <Field label="Tier">
              <select
                className={inputCls}
                value={pkgForm.tier}
                onChange={(e) => setPkgForm({ ...pkgForm, tier: e.target.value as CablePackage['tier'] })}
              >
                {['Basic', 'Family', 'Sports', 'Premium HD', 'Regional Combo', 'Add-on'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Billing Interval">
              <select
                className={inputCls}
                value={pkgForm.billingInterval}
                onChange={(e) => setPkgForm({ ...pkgForm, billingInterval: e.target.value as BillingInterval })}
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half_yearly">Half-Yearly</option>
                <option value="annual">Annual</option>
              </select>
            </Field>
            <Field label="Price (INR)" required error={packageErrors.price}>
              <input
                type="number"
                className={inputCls}
                value={pkgForm.price}
                onChange={(e) => setPkgForm({ ...pkgForm, price: Number(e.target.value) })}
              />
            </Field>
            <Field label="Version" required error={packageErrors.version}>
              <input
                className={inputCls}
                value={pkgForm.version}
                onChange={(e) => setPkgForm({ ...pkgForm, version: e.target.value })}
                placeholder="v1.0"
              />
            </Field>
          </div>
          <Field label="Included Channels" required error={packageErrors.channelIds}>
            <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-graphite-200 p-2.5 dark:border-graphite-700 sm:grid-cols-2">
              {activeChannels.map((ch) => (
                <label key={ch.id} className="flex items-center gap-2 text-xs text-graphite-700 dark:text-graphite-300">
                  <input
                    type="checkbox"
                    checked={pkgForm.channelIds.includes(ch.id)}
                    onChange={() => togglePkgChannel(ch.id)}
                  />
                  <span className="truncate">{ch.label}</span>
                  {ch.hdFlag && <Badge tone="gold">HD</Badge>}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Description">
            <textarea
              rows={2}
              className={inputCls}
              value={pkgForm.description}
              onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Version Change Note">
              <input
                className={inputCls}
                value={pkgForm.changeNote}
                onChange={(e) => setPkgForm({ ...pkgForm, changeNote: e.target.value })}
                placeholder="Reason for price or channel update"
              />
            </Field>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-graphite-700 dark:text-graphite-300">
                <input
                  type="checkbox"
                  checked={pkgForm.active}
                  onChange={(e) => setPkgForm({ ...pkgForm, active: e.target.checked })}
                />
                Active in catalogue
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPackageModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingPackage ? 'Save Package' : 'Publish Package'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
