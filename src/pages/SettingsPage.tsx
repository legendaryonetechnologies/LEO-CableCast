import { useState } from 'react';
import { Download, Upload, RotateCcw, Building2, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Field, inputCls, PageHeader } from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { can, DEMO_ROLES, PERMISSION_MATRIX } from '../domain/permissions';
import type { ModuleKey } from '../domain/types';

export function SettingsPage() {
  const [tab, setTab] = useState<'profile' | 'branches' | 'roles' | 'data'>('profile');

  const currentRole = useAppStore((s) => s.currentRole);
  const settings = useAppStore((s) => s.settings);
  const branches = useAppStore((s) => s.branches);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const saveBranch = useAppStore((s) => s.saveBranch);
  const restoreBackup = useAppStore((s) => s.restoreBackup);
  const resetDemoData = useAppStore((s) => s.resetDemoData);
  const pushToast = useAppStore((s) => s.pushToast);

  const canConfigure = can(currentRole, 'settings', 'configure');

  const [form, setForm] = useState({ ...settings });
  const [branchForm, setBranchForm] = useState({
    code: '',
    name: '',
    city: 'Chennai',
    areaLabel: '',
    contactLabel: 'DEMO-HUB-044-404',
    collectorLeadAlias: '',
    active: true,
  });

  const exportBackup = () => {
    const state = useAppStore.getState();
    const payload = {
      schemaVersion: state.schemaVersion,
      branches: state.branches,
      channels: state.channels,
      packages: state.packages,
      subscribers: state.subscribers,
      boxes: state.boxes,
      tickets: state.tickets,
      invoices: state.invoices,
      planChanges: state.planChanges,
      collections: state.collections,
      reminders: state.reminders,
      auditLog: state.auditLog,
      settings: state.settings,
      lastSavedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leo-cablecast-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ tone: 'success', title: 'JSON backup downloaded' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = restoreBackup(String(reader.result ?? ''));
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Restore failed safely', description: res.error });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const modules: ModuleKey[] = [
    'dashboard',
    'catalogue',
    'subscribers',
    'inventory',
    'service_desk',
    'billing',
    'collections',
    'assistant',
    'communications',
    'reports',
    'settings',
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Administration"
        subtitle="Configure local brand profile, branches, demo role permissions, tax placeholders, and backups."
      />

      <div className="inline-flex flex-wrap rounded-lg border border-graphite-200 bg-white p-1 dark:border-graphite-800 dark:bg-graphite-900">
        {[
          { id: 'profile', label: 'Brand & Billing Profile' },
          { id: 'branches', label: 'Branches' },
          { id: 'roles', label: 'Demo Roles Matrix' },
          { id: 'data', label: 'Backup & Reset' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === t.id ? 'bg-brand-violet-600 text-white' : 'text-graphite-600 dark:text-graphite-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <Card className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Company Name (appears on demo invoices)">
              <input className={inputCls} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
            </Field>
            <Field label="GSTIN Demo Placeholder">
              <input className={inputCls} value={form.gstinDemoPlaceholder} onChange={(e) => setForm({ ...form, gstinDemoPlaceholder: e.target.value })} />
            </Field>
            <Field label="Default Tax Label">
              <input className={inputCls} value={form.defaultTaxLabel} onChange={(e) => setForm({ ...form, defaultTaxLabel: e.target.value })} />
            </Field>
            <Field label="Default Tax Rate (%)">
              <input type="number" step="0.5" className={inputCls} value={form.defaultTaxRatePercent} onChange={(e) => setForm({ ...form, defaultTaxRatePercent: Number(e.target.value) })} />
            </Field>
            <Field label="Currency Symbol">
              <input className={inputCls} value={form.currencySymbol} onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })} />
            </Field>
            <Field label="Working Hours">
              <input className={inputCls} value={form.workingHours} onChange={(e) => setForm({ ...form, workingHours: e.target.value })} />
            </Field>
          </div>
          <Field label="Printable Demo Invoice Footer Note">
            <textarea rows={2} className={inputCls} value={form.invoiceFooterNote} onChange={(e) => setForm({ ...form, invoiceFooterNote: e.target.value })} />
          </Field>
          <div className="flex justify-end">
            <Button variant="primary" disabled={!canConfigure} onClick={() => updateSettings(form)}>
              Save Settings Locally
            </Button>
          </div>
        </Card>
      )}

      {tab === 'branches' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {branches.map((b) => (
              <Card key={b.id} className="p-4 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-brand-violet-600">
                    <Building2 className="h-3.5 w-3.5" /> {b.code}
                  </span>
                  <Badge tone={b.active ? 'green' : 'slate'}>{b.active ? 'Active' : 'Inactive'}</Badge>
                </div>
                <p className="text-sm font-semibold text-graphite-900 dark:text-white">{b.name}</p>
                <p className="text-graphite-500">{b.city} · {b.areaLabel}</p>
                <p className="text-graphite-500">Lead: {b.collectorLeadAlias}</p>
              </Card>
            ))}
          </div>
          {canConfigure && (
            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-semibold text-graphite-900 dark:text-white">Add Branch / Site</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Code"><input className={inputCls} value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })} placeholder="CBE-RS" /></Field>
                <Field label="Branch Name"><input className={inputCls} value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} placeholder="RS Puram Desk" /></Field>
                <Field label="City"><input className={inputCls} value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} /></Field>
                <Field label="Area Label"><input className={inputCls} value={branchForm.areaLabel} onChange={(e) => setBranchForm({ ...branchForm, areaLabel: e.target.value })} /></Field>
                <Field label="Collector Lead"><input className={inputCls} value={branchForm.collectorLeadAlias} onChange={(e) => setBranchForm({ ...branchForm, collectorLeadAlias: e.target.value })} /></Field>
                <div className="flex items-end">
                  <Button
                    variant="primary"
                    onClick={() => {
                      if (!branchForm.code || !branchForm.name) return;
                      const res = saveBranch(branchForm);
                      if (!res.ok) pushToast({ tone: 'error', title: 'Error', description: res.error });
                      else setBranchForm({ ...branchForm, code: '', name: '', areaLabel: '', collectorLeadAlias: '' });
                    }}
                  >
                    Add Branch
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === 'roles' && (
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-graphite-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-800 dark:border-graphite-800 dark:bg-amber-950/30 dark:text-amber-200">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span><strong>Demo roles — not secure authentication.</strong> Client-side permission matrix for workflow demonstration only.</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-graphite-50 dark:bg-graphite-950 border-b border-graphite-200 dark:border-graphite-800">
                <tr>
                  <th className="px-3 py-2 font-semibold">Module</th>
                  {DEMO_ROLES.map((r) => (
                    <th key={r.role} className="px-2 py-2 text-center font-semibold">{r.shortLabel}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {modules.map((m) => (
                  <tr key={m}>
                    <td className="px-3 py-2 font-medium capitalize">{m.replace('_', ' ')}</td>
                    {DEMO_ROLES.map((r) => {
                      const perms = PERMISSION_MATRIX[r.role]?.[m] ?? [];
                      return (
                        <td key={r.role} className="px-2 py-2 text-center">
                          {perms.length === 0 ? (
                            <span className="text-graphite-300">—</span>
                          ) : (
                            <Badge tone={perms.includes('approve') ? 'violet' : perms.includes('create') ? 'gold' : 'slate'}>
                              {perms.length === 7 ? 'Full' : perms.join(', ')}
                            </Badge>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-4 space-y-2">
            <h3 className="text-sm font-semibold text-graphite-900 dark:text-white">Export JSON Backup</h3>
            <p className="text-xs text-graphite-500">Download all local records, settings, and audit history as a versioned JSON snapshot.</p>
            <Button variant="primary" size="sm" onClick={exportBackup}>
              <Download className="h-3.5 w-3.5" /> Download Backup
            </Button>
          </Card>
          <Card className="p-4 space-y-2">
            <h3 className="text-sm font-semibold text-graphite-900 dark:text-white">Restore JSON Backup</h3>
            <p className="text-xs text-graphite-500">Validates schema &amp; foreign-key integrity before replacing state. Invalid files fail safely.</p>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-graphite-200 bg-white px-3 py-1.5 text-xs font-medium text-graphite-800 hover:bg-graphite-50 dark:border-graphite-700 dark:bg-graphite-800 dark:text-graphite-100">
              <Upload className="h-3.5 w-3.5" /> Choose JSON File
              <input type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
            </label>
          </Card>
          <Card className="p-4 space-y-2 border-rose-200 dark:border-rose-900/50">
            <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">Reset Demo Data</h3>
            <p className="text-xs text-graphite-500">Clears all local edits and restores the original seeded Tamil Nadu demo dataset.</p>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (window.confirm('Reset all local LEO CableCast data to initial demo defaults?')) {
                  resetDemoData();
                }
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}
