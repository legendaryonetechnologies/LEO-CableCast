import { SCHEMA_VERSION, type CableCastState } from '../domain/types';
import { createSeedState } from './seed';

const STORAGE_KEY = 'leo-cablecast-state-v1';

/**
 * Abstract repository contract so a real REST/GraphQL backend adapter
 * can replace LocalStorageRepository later without rewriting UI modules.
 */
export interface CableCastRepository {
  load(): CableCastState;
  save(state: CableCastState): void;
  reset(): CableCastState;
  validateBackup(raw: unknown): { ok: true; state: CableCastState } | { ok: false; error: string };
}

export function validateStateIntegrity(raw: unknown): { ok: true; state: CableCastState } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Backup payload is not a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const requiredArrays = [
    'branches',
    'channels',
    'packages',
    'subscribers',
    'boxes',
    'tickets',
    'invoices',
    'collections',
    'reminders',
    'auditLog',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) {
      return { ok: false, error: `Missing or invalid collection array: "${key}".` };
    }
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { ok: false, error: 'Missing settings object in backup payload.' };
  }

  const branchIds = new Set((obj.branches as Array<{ id?: string }>).map((b) => b.id).filter(Boolean));
  const pkgIds = new Set((obj.packages as Array<{ id?: string }>).map((p) => p.id).filter(Boolean));
  const subIds = new Set((obj.subscribers as Array<{ id?: string }>).map((s) => s.id).filter(Boolean));

  if (branchIds.size === 0) {
    return { ok: false, error: 'Backup must include at least one branch record.' };
  }

  for (const sub of obj.subscribers as Array<{ ref?: string; branchId?: string; packageId?: string }>) {
    if (!branchIds.has(sub.branchId)) {
      return { ok: false, error: `Subscriber ${sub.ref ?? 'unknown'} references unknown branch "${sub.branchId}".` };
    }
    if (!pkgIds.has(sub.packageId)) {
      return { ok: false, error: `Subscriber ${sub.ref ?? 'unknown'} references unknown package "${sub.packageId}".` };
    }
  }

  for (const inv of obj.invoices as Array<{ ref?: string; subscriberId?: string }>) {
    if (!subIds.has(inv.subscriberId)) {
      return { ok: false, error: `Invoice ${inv.ref ?? 'unknown'} references unknown subscriber "${inv.subscriberId}".` };
    }
  }

  const normalized: CableCastState = {
    ...(obj as unknown as CableCastState),
    schemaVersion: SCHEMA_VERSION,
    planChanges: Array.isArray(obj.planChanges) ? (obj.planChanges as CableCastState['planChanges']) : [],
    lastSavedAt: new Date().toISOString(),
  };

  return { ok: true, state: normalized };
}

export class LocalStorageRepository implements CableCastRepository {
  load(): CableCastState {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return createSeedState();
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedState();
        this.save(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      const checked = validateStateIntegrity(parsed);
      if (!checked.ok) {
        console.warn('LEO CableCast storage invalid, restoring seed:', checked.error);
        const seeded = createSeedState();
        this.save(seeded);
        return seeded;
      }
      return checked.state;
    } catch {
      const seeded = createSeedState();
      this.save(seeded);
      return seeded;
    }
  }

  save(state: CableCastState): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const payload: CableCastState = {
        ...state,
        schemaVersion: SCHEMA_VERSION,
        lastSavedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.error('Failed to persist LEO CableCast state locally:', err);
    }
  }

  reset(): CableCastState {
    const seeded = createSeedState();
    this.save(seeded);
    return seeded;
  }

  validateBackup(raw: unknown) {
    return validateStateIntegrity(raw);
  }
}

export const repository: CableCastRepository = new LocalStorageRepository();
