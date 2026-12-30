import { useMemo, useState } from 'react';
import { Upload, AlertCircle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { Badge, Button, Field, inputCls, Modal } from './ui';
import { parseSpreadsheetFile } from '../domain/exporters';
import { useAppStore } from '../store/useAppStore';

interface ImportTargetField {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

const SUBSCRIBER_FIELDS: ImportTargetField[] = [
  { key: 'alias', label: 'Subscriber Alias', required: true, aliases: ['alias', 'name', 'subscriber', 'subscriber alias'] },
  { key: 'connectionId', label: 'Connection ID', required: true, aliases: ['connectionid', 'connection id', 'connection', 'conn'] },
  { key: 'siteArea', label: 'Site / Area', required: true, aliases: ['sitearea', 'site', 'area', 'location', 'site / area'] },
  { key: 'areaCode', label: 'Area Code', aliases: ['areacode', 'area code', 'zone'] },
  { key: 'contactLabel', label: 'Contact Label (Fictional)', aliases: ['contact', 'contactlabel', 'contact label', 'phone'] },
  { key: 'collectorAlias', label: 'Collector Alias', aliases: ['collector', 'collectoralias', 'collector alias'] },
  { key: 'packageCode', label: 'Package Code / Name', aliases: ['package', 'packagecode', 'package code', 'plan'] },
  { key: 'branchCode', label: 'Branch Code', aliases: ['branch', 'branchcode', 'branch code'] },
];

export function CsvImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [summary, setSummary] = useState<{ imported: number; skipped: number } | null>(null);

  const branches = useAppStore((s) => s.branches);
  const packages = useAppStore((s) => s.packages);
  const subscribers = useAppStore((s) => s.subscribers);
  const createSubscriber = useAppStore((s) => s.createSubscriber);
  const pushToast = useAppStore((s) => s.pushToast);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    setSummary(null);
    setFileName(file.name);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setFileError('No header or data rows detected in this file.');
        setHeaders([]);
        setRows([]);
        return;
      }
      setHeaders(parsed.headers);
      setRows(parsed.rows);

      // Auto-map by matching aliases
      const autoMap: Record<string, string> = {};
      for (const f of SUBSCRIBER_FIELDS) {
        const hit = parsed.headers.find((h) => f.aliases.includes(h.toLowerCase().trim()));
        autoMap[f.key] = hit ?? '';
      }
      setMapping(autoMap);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to parse spreadsheet file.');
    }
    e.target.value = '';
  };

  const validation = useMemo(() => {
    const existingConnIds = new Set(subscribers.map((s) => s.connectionId.toLowerCase()));
    const seenInFile = new Set<string>();

    return rows.map((row, idx) => {
      const alias = mapping.alias ? row[mapping.alias]?.trim() ?? '' : '';
      const connectionId = mapping.connectionId ? row[mapping.connectionId]?.trim().toUpperCase() ?? '' : '';
      const siteArea = mapping.siteArea ? row[mapping.siteArea]?.trim() ?? '' : '';
      const areaCode = (mapping.areaCode ? row[mapping.areaCode]?.trim().toUpperCase() : '') || 'GEN-01';
      const contactLabel = (mapping.contactLabel ? row[mapping.contactLabel]?.trim() : '') || 'DEMO-IMP-0000';
      const collectorAlias = (mapping.collectorAlias ? row[mapping.collectorAlias]?.trim() : '') || 'R. Senthil';
      const rawPkg = mapping.packageCode ? row[mapping.packageCode]?.trim().toLowerCase() ?? '' : '';
      const rawBranch = mapping.branchCode ? row[mapping.branchCode]?.trim().toLowerCase() ?? '' : '';

      const errs: string[] = [];
      if (!alias || alias.length < 2) errs.push('Missing alias');
      if (!connectionId || connectionId.length < 3) errs.push('Missing connection ID');
      if (!siteArea) errs.push('Missing site/area');
      if (connectionId && existingConnIds.has(connectionId.toLowerCase())) errs.push(`Duplicate Connection ID (${connectionId})`);
      if (connectionId && seenInFile.has(connectionId.toLowerCase())) errs.push(`Repeated in file (${connectionId})`);
      if (connectionId) seenInFile.add(connectionId.toLowerCase());

      const pkg =
        packages.find((p) => !p.archived && (p.packageCode.toLowerCase() === rawPkg || p.name.toLowerCase() === rawPkg)) ??
        packages.find((p) => !p.archived && p.active);
      const branch =
        branches.find((b) => b.code.toLowerCase() === rawBranch || b.name.toLowerCase() === rawBranch) ??
        branches[0];

      return {
        rowNumber: idx + 2,
        valid: errs.length === 0,
        errors: errs,
        payload: {
          alias,
          connectionId,
          siteArea,
          areaCode,
          contactLabel,
          collectorAlias,
          packageId: pkg?.id ?? '',
          branchId: branch?.id ?? '',
          startDate: new Date().toISOString().slice(0, 10),
          renewalCycle: pkg?.billingInterval ?? ('monthly' as const),
          status: 'pending_activation' as const,
          depositHeld: 500,
          notes: `Imported from ${fileName} (demo).`,
        },
      };
    });
  }, [rows, mapping, subscribers, packages, branches, fileName]);

  const validCount = validation.filter((v) => v.valid).length;
  const invalidCount = validation.length - validCount;

  const handleImport = () => {
    let imported = 0;
    let skipped = 0;
    for (const item of validation) {
      if (!item.valid) {
        skipped += 1;
        continue;
      }
      const res = createSubscriber(item.payload);
      if (res.ok) imported += 1;
      else skipped += 1;
    }
    setSummary({ imported, skipped });
    pushToast({
      tone: imported > 0 ? 'success' : 'warning',
      title: `Import complete: ${imported} added, ${skipped} skipped`,
    });
  };

  const resetAndClose = () => {
    setHeaders([]);
    setRows([]);
    setMapping({});
    setFileError(null);
    setSummary(null);
    setFileName('');
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Import Subscribers (CSV / Excel)"
      subtitle="Map columns, preview rows, and validate duplicates before importing fictional records."
      onClose={resetAndClose}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-graphite-300 bg-graphite-50 p-4 dark:border-graphite-700 dark:bg-graphite-950">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-brand-violet-600" />
            <div>
              <p className="font-semibold text-graphite-900 dark:text-white">
                {fileName || 'Choose a .csv or .xlsx file'}
              </p>
              <p className="text-[11px] text-graphite-500">
                Required columns: Alias, Connection ID, Site / Area. Optional: Area Code, Contact, Collector, Package Code, Branch Code.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-violet-600 px-3 py-1.5 font-medium text-white hover:bg-brand-violet-700">
            <Upload className="h-3.5 w-3.5" /> Select File
            <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFile} />
          </label>
        </div>

        {fileError && (
          <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{fileError}</span>
          </div>
        )}

        {summary && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Imported <strong>{summary.imported}</strong> subscriber(s). Skipped <strong>{summary.skipped}</strong> invalid/duplicate row(s).
            </span>
          </div>
        )}

        {headers.length > 0 && !summary && (
          <>
            <div>
              <h3 className="mb-2 font-semibold text-graphite-800 dark:text-graphite-200">
                1. Map Spreadsheet Columns
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {SUBSCRIBER_FIELDS.map((f) => (
                  <Field key={f.key} label={f.label} required={f.required}>
                    <select
                      className={inputCls}
                      value={mapping[f.key] ?? ''}
                      onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                    >
                      <option value="">— Skip / Default —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </Field>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-semibold text-graphite-800 dark:text-graphite-200">
                  2. Validation Preview ({rows.length} row{rows.length === 1 ? '' : 's'})
                </h3>
                <div className="flex gap-1.5">
                  <Badge tone="green">{validCount} valid</Badge>
                  {invalidCount > 0 && <Badge tone="red">{invalidCount} errors</Badge>}
                </div>
              </div>
              <div className="max-h-56 overflow-auto rounded-lg border border-graphite-200 dark:border-graphite-700">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-graphite-50 dark:bg-graphite-800 sticky top-0">
                    <tr>
                      <th className="px-2.5 py-1.5">Row</th>
                      <th className="px-2.5 py-1.5">Alias</th>
                      <th className="px-2.5 py-1.5">Conn ID</th>
                      <th className="px-2.5 py-1.5">Area</th>
                      <th className="px-2.5 py-1.5">Status / Errors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                    {validation.slice(0, 50).map((v) => (
                      <tr key={v.rowNumber} className={v.valid ? '' : 'bg-rose-50/50 dark:bg-rose-950/20'}>
                        <td className="px-2.5 py-1.5 font-mono">#{v.rowNumber}</td>
                        <td className="px-2.5 py-1.5">{v.payload.alias || '—'}</td>
                        <td className="px-2.5 py-1.5 font-mono">{v.payload.connectionId || '—'}</td>
                        <td className="px-2.5 py-1.5">{v.payload.siteArea || '—'}</td>
                        <td className="px-2.5 py-1.5">
                          {v.valid ? (
                            <Badge tone="green">Valid</Badge>
                          ) : (
                            <span className="text-rose-600 dark:text-rose-400">{v.errors.join('; ')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={resetAndClose}>
            {summary ? 'Done' : 'Cancel'}
          </Button>
          {headers.length > 0 && !summary && (
            <Button variant="primary" disabled={validCount === 0} onClick={handleImport}>
              Import {validCount} Valid Row(s)
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
