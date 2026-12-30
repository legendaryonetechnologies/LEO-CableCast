import { create } from 'zustand';
import {
  computeInvoiceTotals,
  computeNextRenewalDate,
  computeProrationDelta,
  deriveInvoiceStatus,
  makeId,
  makeRef,
  roundCurrency,
} from '../domain/calculations';
import { getRoleMeta } from '../domain/permissions';
import type {
  AppSettings,
  AuditEntry,
  BoxCondition,
  Branch,
  CableCastState,
  CablePackage,
  Channel,
  CollectionMode,
  CollectionRecord,
  DemoRole,
  Invoice,
  ModuleKey,
  PlanChangeRequest,
  ReminderChannel,
  ReminderDraft,
  ServiceTicket,
  SetTopBox,
  Subscriber,
  TicketStatus,
} from '../domain/types';
import { repository } from '../data/repository';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

interface AppStore extends CableCastState {
  currentRole: DemoRole;
  activeBranchId: string | 'ALL';
  globalSearch: string;
  toasts: ToastMessage[];

  // UI & session
  setRole: (role: DemoRole) => void;
  setActiveBranch: (branchId: string | 'ALL') => void;
  setGlobalSearch: (q: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;

  // Settings & Branches
  updateSettings: (patch: Partial<AppSettings>) => void;
  saveBranch: (input: Omit<Branch, 'id'> & { id?: string }) => ActionResult;

  // 01. Channels & Packages
  createChannel: (input: Omit<Channel, 'id' | 'ref' | 'archived' | 'updatedAt'>) => ActionResult;
  updateChannel: (id: string, patch: Partial<Channel>) => ActionResult;
  toggleArchiveChannel: (id: string) => ActionResult;
  createPackage: (input: Omit<CablePackage, 'id' | 'ref' | 'archived' | 'history' | 'updatedAt'> & { changeNote?: string }) => ActionResult;
  updatePackage: (id: string, patch: Partial<CablePackage>, changeNote?: string) => ActionResult;
  duplicatePackage: (id: string) => ActionResult;
  toggleArchivePackage: (id: string) => ActionResult;

  // 02. Subscribers
  createSubscriber: (input: Omit<Subscriber, 'id' | 'ref' | 'renewalDate' | 'assignedBoxId' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateSubscriber: (id: string, patch: Partial<Subscriber>) => ActionResult;
  toggleArchiveSubscriber: (id: string) => ActionResult;

  // 03. Set-Top Boxes
  createBox: (input: Omit<SetTopBox, 'id' | 'ref' | 'assignedSubscriberId' | 'issueDate' | 'returnDate' | 'archived' | 'history' | 'updatedAt'>) => ActionResult;
  updateBox: (id: string, patch: Partial<SetTopBox>) => ActionResult;
  assignBoxToSubscriber: (boxId: string, subscriberId: string, note?: string) => ActionResult;
  returnBoxFromSubscriber: (boxId: string, condition: BoxCondition, note?: string) => ActionResult;
  replaceSubscriberBox: (oldBoxId: string, newBoxId: string, note?: string) => ActionResult;
  markBoxFaulty: (boxId: string, note: string) => ActionResult;
  toggleArchiveBox: (id: string) => ActionResult;

  // 04. Service Desk
  createTicket: (input: Omit<ServiceTicket, 'id' | 'ref' | 'connectionId' | 'reportedAt' | 'resolvedAt' | 'archived' | 'updatedAt' | 'status'>) => ActionResult;
  updateTicket: (id: string, patch: Partial<ServiceTicket>) => ActionResult;
  transitionTicketStatus: (id: string, status: TicketStatus, visitNote?: string) => ActionResult;
  toggleArchiveTicket: (id: string) => ActionResult;

  // 05. Billing & Plan Changes
  createInvoice: (input: {
    subscriberId: string;
    cycleLabel: string;
    cycleStart: string;
    cycleEnd: string;
    dueDate: string;
    extraFee: number;
    discountAmount: number;
    taxRatePercent: number;
    changeRequestNote?: string;
    asDraft?: boolean;
  }) => ActionResult;
  postDraftInvoice: (id: string) => ActionResult;
  voidInvoice: (id: string, reason: string) => ActionResult;
  createPlanChangeRequest: (input: {
    subscriberId: string;
    toPackageId: string;
    effectiveDate: string;
    reason: string;
  }) => ActionResult;
  reviewPlanChange: (id: string, decision: 'approved' | 'rejected') => ActionResult;

  // 06. Collections & Reminders
  recordCollection: (input: {
    invoiceId: string;
    amount: number;
    mode: CollectionMode;
    collectorAlias: string;
    receiptDate: string;
    note: string;
  }) => ActionResult;
  reverseCollection: (id: string, reason: string) => ActionResult;
  createReminderDraft: (input: {
    subscriberId: string;
    invoiceId?: string | null;
    channel: ReminderChannel;
    eventType: ReminderDraft['eventType'];
    message: string;
  }) => ActionResult;
  updateReminderStatus: (id: string, status: ReminderDraft['status'], message?: string) => ActionResult;

  // Data Management
  restoreBackup: (rawJson: string) => ActionResult;
  resetDemoData: () => void;
}

function makeAudit(
  state: Pick<AppStore, 'currentRole' | 'activeBranchId'>,
  module: ModuleKey,
  action: string,
  entityRef: string,
  summary: string,
  branchId?: string | 'ALL'
): AuditEntry {
  const meta = getRoleMeta(state.currentRole);
  return {
    id: makeId('AUD'),
    timestamp: new Date().toISOString(),
    actorRole: state.currentRole,
    actorLabel: meta.persona,
    branchId: branchId ?? state.activeBranchId,
    module,
    action,
    entityRef,
    summary,
  };
}

function persist(next: AppStore): void {
  const slice: CableCastState = {
    schemaVersion: next.schemaVersion,
    branches: next.branches,
    channels: next.channels,
    packages: next.packages,
    subscribers: next.subscribers,
    boxes: next.boxes,
    tickets: next.tickets,
    invoices: next.invoices,
    planChanges: next.planChanges,
    collections: next.collections,
    reminders: next.reminders,
    auditLog: next.auditLog,
    settings: next.settings,
    lastSavedAt: new Date().toISOString(),
  };
  repository.save(slice);
}

function applyThemeClass(theme: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

const initialState = repository.load();
applyThemeClass(initialState.settings.theme);

export const useAppStore = create<AppStore>((set, get) => {
  const commit = (updater: (s: AppStore) => Partial<AppStore>) => {
    set((s) => {
      const patch = updater(s);
      const next = { ...s, ...patch } as AppStore;
      persist(next);
      return patch;
    });
  };

  return {
    ...initialState,
    currentRole: 'super_admin',
    activeBranchId: 'ALL',
    globalSearch: '',
    toasts: [],

    setRole: (role) => {
      const meta = getRoleMeta(role);
      set({ currentRole: role });
      get().pushToast({
        tone: 'info',
        title: `Switched demo role: ${meta.label}`,
        description: `${meta.persona} — Demo roles, not real authentication.`,
      });
    },

    setActiveBranch: (branchId) => set({ activeBranchId: branchId }),
    setGlobalSearch: (globalSearch) => set({ globalSearch }),

    pushToast: (toast) => {
      const id = makeId('TST');
      set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
      setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    toggleTheme: () => {
      const nextTheme = get().settings.theme === 'dark' ? 'light' : 'dark';
      applyThemeClass(nextTheme);
      commit((s) => ({
        settings: { ...s.settings, theme: nextTheme },
      }));
    },

    updateSettings: (patch) => {
      if (patch.theme) applyThemeClass(patch.theme);
      commit((s) => ({
        settings: { ...s.settings, ...patch },
        auditLog: [
          makeAudit(s, 'settings', 'SETTINGS_UPDATE', 'SYS-CFG', 'Updated local application settings.'),
          ...s.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: 'Settings saved locally' });
    },

    saveBranch: (input) => {
      const s = get();
      const duplicate = s.branches.find(
        (b) => b.code.toLowerCase() === input.code.trim().toLowerCase() && b.id !== input.id
      );
      if (duplicate) return { ok: false, error: `Branch code "${input.code}" already exists.` };
      if (input.id) {
        commit((st) => ({
          branches: st.branches.map((b) => (b.id === input.id ? { ...b, ...input } : b)),
          auditLog: [makeAudit(st, 'settings', 'BRANCH_UPDATE', input.code, `Updated branch ${input.name}.`), ...st.auditLog].slice(0, 120),
        }));
        get().pushToast({ tone: 'success', title: `Updated branch ${input.name}` });
        return { ok: true, id: input.id };
      }
      const id = makeId('br');
      commit((st) => ({
        branches: [...st.branches, { ...input, id }],
        auditLog: [makeAudit(st, 'settings', 'BRANCH_CREATE', input.code, `Created branch ${input.name}.`), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Added branch ${input.name}` });
      return { ok: true, id };
    },

    // 01. Channels
    createChannel: (input) => {
      const s = get();
      if (s.channels.some((c) => c.label.toLowerCase() === input.label.trim().toLowerCase() && !c.archived)) {
        return { ok: false, error: `A channel named "${input.label}" already exists.` };
      }
      const id = makeId('ch');
      const ref = makeRef('CH', s.channels.map((c) => c.ref), 101);
      const record: Channel = {
        ...input,
        id,
        ref,
        archived: false,
        updatedAt: new Date().toISOString(),
      };
      commit((st) => ({
        channels: [record, ...st.channels],
        auditLog: [makeAudit(st, 'catalogue', 'CHANNEL_CREATE', ref, `Created channel ${record.label}.`), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Channel ${ref} created`, description: record.label });
      return { ok: true, id };
    },

    updateChannel: (id, patch) => {
      const s = get();
      const target = s.channels.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Channel not found.' };
      commit((st) => ({
        channels: st.channels.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
        ),
        auditLog: [makeAudit(st, 'catalogue', 'CHANNEL_UPDATE', target.ref, `Updated channel ${patch.label ?? target.label}.`), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Updated ${target.ref}` });
      return { ok: true, id };
    },

    toggleArchiveChannel: (id) => {
      const s = get();
      const target = s.channels.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Channel not found.' };
      if (!target.archived) {
        const usedIn = s.packages.filter((p) => !p.archived && p.channelIds.includes(id));
        if (usedIn.length > 0) {
          return {
            ok: false,
            error: `Cannot archive ${target.ref}: linked in active package(s) ${usedIn.map((p) => p.packageCode).join(', ')}.`,
          };
        }
      }
      const nextArchived = !target.archived;
      commit((st) => ({
        channels: st.channels.map((c) =>
          c.id === id ? { ...c, archived: nextArchived, updatedAt: new Date().toISOString() } : c
        ),
        auditLog: [
          makeAudit(st, 'catalogue', nextArchived ? 'CHANNEL_ARCHIVE' : 'CHANNEL_RESTORE', target.ref, `${nextArchived ? 'Archived' : 'Restored'} channel ${target.label}.`),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'info', title: `${nextArchived ? 'Archived' : 'Restored'} ${target.ref}` });
      return { ok: true, id };
    },

    // 01. Packages
    createPackage: (input) => {
      const s = get();
      if (s.packages.some((p) => p.packageCode.toLowerCase() === input.packageCode.trim().toLowerCase() && !p.archived)) {
        return { ok: false, error: `Package code "${input.packageCode}" already exists.` };
      }
      const id = makeId('pkg');
      const ref = makeRef('PKG', s.packages.map((p) => p.ref), 201);
      const now = new Date().toISOString();
      const meta = getRoleMeta(s.currentRole);
      const { changeNote, ...rest } = input;
      const pkg: CablePackage = {
        ...rest,
        id,
        ref,
        archived: false,
        updatedAt: now,
        history: [
          {
            version: input.version,
            price: roundCurrency(input.price),
            channelIds: [...input.channelIds],
            billingInterval: input.billingInterval,
            changeNote: changeNote || 'Initial package version published.',
            effectiveFrom: now.slice(0, 10),
            recordedBy: meta.label,
            recordedAt: now,
          },
        ],
      };
      commit((st) => ({
        packages: [pkg, ...st.packages],
        auditLog: [makeAudit(st, 'catalogue', 'PACKAGE_CREATE', ref, `Created package ${pkg.name} (${pkg.version}) at ₹${pkg.price}.`), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Package ${ref} published`, description: pkg.name });
      return { ok: true, id };
    },

    updatePackage: (id, patch, changeNote) => {
      const s = get();
      const target = s.packages.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'Package not found.' };
      const now = new Date().toISOString();
      const meta = getRoleMeta(s.currentRole);
      const versionChanged = patch.version && patch.version !== target.version;
      const priceChanged = patch.price !== undefined && roundCurrency(patch.price) !== target.price;
      const channelsChanged = patch.channelIds && patch.channelIds.join(',') !== target.channelIds.join(',');

      const nextHistory =
        versionChanged || priceChanged || channelsChanged
          ? [
              ...target.history,
              {
                version: patch.version ?? target.version,
                price: roundCurrency(patch.price ?? target.price),
                channelIds: patch.channelIds ?? target.channelIds,
                billingInterval: patch.billingInterval ?? target.billingInterval,
                changeNote: changeNote || 'Package configuration updated.',
                effectiveFrom: now.slice(0, 10),
                recordedBy: meta.label,
                recordedAt: now,
              },
            ]
          : target.history;

      commit((st) => ({
        packages: st.packages.map((p) =>
          p.id === id ? { ...p, ...patch, history: nextHistory, updatedAt: now } : p
        ),
        auditLog: [
          makeAudit(st, 'catalogue', versionChanged ? 'VERSION_PUBLISH' : 'PACKAGE_UPDATE', target.ref, `Updated ${target.name}${changeNote ? `: ${changeNote}` : ''}`),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Updated package ${target.ref}` });
      return { ok: true, id };
    },

    duplicatePackage: (id) => {
      const s = get();
      const src = s.packages.find((p) => p.id === id);
      if (!src) return { ok: false, error: 'Package not found.' };
      const newCode = `${src.packageCode}-COPY`;
      return get().createPackage({
        packageCode: s.packages.some((p) => p.packageCode === newCode) ? `${src.packageCode}-${Date.now().toString().slice(-3)}` : newCode,
        name: `${src.name} (Copy)`,
        tier: src.tier,
        channelIds: [...src.channelIds],
        price: src.price,
        billingInterval: src.billingInterval,
        version: 'v1.0',
        active: false,
        description: src.description,
        branchScope: src.branchScope,
        changeNote: `Duplicated from ${src.ref} (${src.version}).`,
      });
    },

    toggleArchivePackage: (id) => {
      const s = get();
      const target = s.packages.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'Package not found.' };
      if (!target.archived) {
        const activeSubs = s.subscribers.filter((sub) => !sub.archived && sub.status !== 'disconnected' && sub.packageId === id);
        if (activeSubs.length > 0) {
          return {
            ok: false,
            error: `Cannot archive ${target.ref}: ${activeSubs.length} active subscriber(s) currently use this package.`,
          };
        }
      }
      const nextArchived = !target.archived;
      commit((st) => ({
        packages: st.packages.map((p) =>
          p.id === id ? { ...p, archived: nextArchived, updatedAt: new Date().toISOString() } : p
        ),
        auditLog: [makeAudit(st, 'catalogue', nextArchived ? 'PACKAGE_ARCHIVE' : 'PACKAGE_RESTORE', target.ref, `${nextArchived ? 'Archived' : 'Restored'} package ${target.name}.`), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'info', title: `${nextArchived ? 'Archived' : 'Restored'} ${target.ref}` });
      return { ok: true, id };
    },

    // 02. Subscribers
    createSubscriber: (input) => {
      const s = get();
      if (s.subscribers.some((sub) => sub.connectionId.toLowerCase() === input.connectionId.trim().toLowerCase())) {
        return { ok: false, error: `Connection ID "${input.connectionId}" is already registered.` };
      }
      if (!s.packages.some((p) => p.id === input.packageId)) {
        return { ok: false, error: 'Selected package does not exist.' };
      }
      const id = makeId('sub');
      const ref = makeRef(s.settings.subscriberPrefix, s.subscribers.map((x) => x.ref), 1001);
      const now = new Date().toISOString();
      const record: Subscriber = {
        ...input,
        id,
        ref,
        assignedBoxId: null,
        renewalDate: computeNextRenewalDate(input.startDate, input.renewalCycle),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        subscribers: [record, ...st.subscribers],
        auditLog: [makeAudit(st, 'subscribers', 'SUBSCRIBER_CREATE', ref, `Added subscriber ${record.alias} (${record.connectionId}).`, record.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Subscriber ${ref} created`, description: record.alias });
      return { ok: true, id };
    },

    updateSubscriber: (id, patch) => {
      const s = get();
      const target = s.subscribers.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Subscriber not found.' };
      if (
        patch.connectionId &&
        s.subscribers.some(
          (x) => x.id !== id && x.connectionId.toLowerCase() === patch.connectionId!.trim().toLowerCase()
        )
      ) {
        return { ok: false, error: `Connection ID "${patch.connectionId}" is already in use.` };
      }
      const nextRenewal =
        patch.startDate || patch.renewalCycle
          ? computeNextRenewalDate(patch.startDate ?? target.startDate, patch.renewalCycle ?? target.renewalCycle)
          : target.renewalDate;

      commit((st) => ({
        subscribers: st.subscribers.map((x) =>
          x.id === id ? { ...x, ...patch, renewalDate: patch.renewalDate ?? nextRenewal, updatedAt: new Date().toISOString() } : x
        ),
        auditLog: [makeAudit(st, 'subscribers', 'SUBSCRIBER_UPDATE', target.ref, `Updated subscriber ${patch.alias ?? target.alias}.`, target.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Updated ${target.ref}` });
      return { ok: true, id };
    },

    toggleArchiveSubscriber: (id) => {
      const s = get();
      const target = s.subscribers.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Subscriber not found.' };
      if (!target.archived && target.assignedBoxId) {
        return { ok: false, error: `Return assigned STB before archiving subscriber ${target.ref}.` };
      }
      const nextArchived = !target.archived;
      commit((st) => ({
        subscribers: st.subscribers.map((x) =>
          x.id === id ? { ...x, archived: nextArchived, updatedAt: new Date().toISOString() } : x
        ),
        auditLog: [makeAudit(st, 'subscribers', nextArchived ? 'SUBSCRIBER_ARCHIVE' : 'SUBSCRIBER_RESTORE', target.ref, `${nextArchived ? 'Archived' : 'Restored'} ${target.alias}.`, target.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'info', title: `${nextArchived ? 'Archived' : 'Restored'} ${target.ref}` });
      return { ok: true, id };
    },

    // 03. Set-Top Boxes
    createBox: (input) => {
      const s = get();
      if (s.boxes.some((b) => b.deviceId.toLowerCase() === input.deviceId.trim().toLowerCase())) {
        return { ok: false, error: `Device ID "${input.deviceId}" already exists.` };
      }
      const id = makeId('box');
      const ref = makeRef(s.settings.boxPrefix, s.boxes.map((b) => b.ref), 3001);
      const now = new Date().toISOString();
      const meta = getRoleMeta(s.currentRole);
      const box: SetTopBox = {
        ...input,
        id,
        ref,
        assignedSubscriberId: null,
        issueDate: null,
        returnDate: null,
        archived: false,
        updatedAt: now,
        history: [
          {
            id: makeId('bm'),
            date: input.receivedDate,
            type: 'received',
            note: `Received from ${input.supplier}`,
            actor: meta.label,
          },
        ],
      };
      commit((st) => ({
        boxes: [box, ...st.boxes],
        auditLog: [makeAudit(st, 'inventory', 'STB_CREATE', ref, `Added STB ${box.deviceId} (${box.model}) to inventory.`, box.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `STB ${ref} added to stock` });
      return { ok: true, id };
    },

    updateBox: (id, patch) => {
      const s = get();
      const target = s.boxes.find((b) => b.id === id);
      if (!target) return { ok: false, error: 'Set-top box not found.' };
      commit((st) => ({
        boxes: st.boxes.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: new Date().toISOString() } : b)),
        auditLog: [makeAudit(st, 'inventory', 'STB_UPDATE', target.ref, `Updated STB ${target.deviceId}.`, target.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Updated ${target.ref}` });
      return { ok: true, id };
    },

    assignBoxToSubscriber: (boxId, subscriberId, note) => {
      const s = get();
      const box = s.boxes.find((b) => b.id === boxId);
      const sub = s.subscribers.find((x) => x.id === subscriberId);
      if (!box || !sub) return { ok: false, error: 'Select both a valid STB and subscriber.' };
      if (box.status === 'assigned' && box.assignedSubscriberId) {
        return { ok: false, error: `Box ${box.deviceId} is already assigned (one active assignment per box).` };
      }
      if (box.status === 'faulty' || box.status === 'retired') {
        return { ok: false, error: `Box ${box.deviceId} cannot be assigned while status is "${box.status}".` };
      }
      if (sub.assignedBoxId && sub.assignedBoxId !== boxId) {
        return { ok: false, error: `${sub.alias} already has an assigned STB. Use Replace instead.` };
      }
      const today = new Date().toISOString().slice(0, 10);
      const now = new Date().toISOString();
      const meta = getRoleMeta(s.currentRole);
      commit((st) => ({
        boxes: st.boxes.map((b) =>
          b.id === boxId
            ? {
                ...b,
                status: 'assigned',
                assignedSubscriberId: subscriberId,
                branchId: sub.branchId,
                issueDate: today,
                returnDate: null,
                updatedAt: now,
                history: [
                  ...b.history,
                  {
                    id: makeId('bm'),
                    date: today,
                    type: 'assigned',
                    subscriberId,
                    subscriberAlias: sub.alias,
                    note: note || `Assigned to ${sub.connectionId}`,
                    actor: meta.label,
                  },
                ],
              }
            : b
        ),
        subscribers: st.subscribers.map((x) =>
          x.id === subscriberId
            ? {
                ...x,
                assignedBoxId: boxId,
                status: x.status === 'pending_activation' ? 'active' : x.status,
                updatedAt: now,
              }
            : x
        ),
        auditLog: [
          makeAudit(st, 'inventory', 'STB_ASSIGN', box.ref, `Assigned ${box.deviceId} to ${sub.alias} (${sub.connectionId}).`, sub.branchId),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Assigned ${box.deviceId}`, description: `Linked to ${sub.alias}` });
      return { ok: true, id: boxId };
    },

    returnBoxFromSubscriber: (boxId, condition, note) => {
      const s = get();
      const box = s.boxes.find((b) => b.id === boxId);
      if (!box) return { ok: false, error: 'STB not found.' };
      if (!box.assignedSubscriberId) return { ok: false, error: 'STB is not currently assigned.' };
      const sub = s.subscribers.find((x) => x.id === box.assignedSubscriberId);
      const today = new Date().toISOString().slice(0, 10);
      const now = new Date().toISOString();
      const meta = getRoleMeta(s.currentRole);
      const nextStatus = condition === 'faulty' ? 'faulty' : 'returned';

      commit((st) => ({
        boxes: st.boxes.map((b) =>
          b.id === boxId
            ? {
                ...b,
                status: nextStatus,
                condition,
                assignedSubscriberId: null,
                returnDate: today,
                updatedAt: now,
                history: [
                  ...b.history,
                  {
                    id: makeId('bm'),
                    date: today,
                    type: 'returned',
                    subscriberId: sub?.id ?? null,
                    subscriberAlias: sub?.alias,
                    note: note || `Returned in ${condition} condition.`,
                    actor: meta.label,
                  },
                ],
              }
            : b
        ),
        subscribers: st.subscribers.map((x) =>
          x.id === box.assignedSubscriberId ? { ...x, assignedBoxId: null, updatedAt: now } : x
        ),
        auditLog: [
          makeAudit(st, 'inventory', 'STB_RETURN', box.ref, `Returned ${box.deviceId} from ${sub?.alias ?? 'subscriber'} (${condition}).`, box.branchId),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'info', title: `Returned ${box.deviceId}`, description: `Marked ${nextStatus}` });
      return { ok: true, id: boxId };
    },

    replaceSubscriberBox: (oldBoxId, newBoxId, note) => {
      const s = get();
      const oldBox = s.boxes.find((b) => b.id === oldBoxId);
      const newBox = s.boxes.find((b) => b.id === newBoxId);
      if (!oldBox || !newBox) return { ok: false, error: 'Select valid old and replacement STBs.' };
      if (!oldBox.assignedSubscriberId) return { ok: false, error: 'Old box is not assigned to a subscriber.' };
      if (newBox.status !== 'in_stock' && newBox.status !== 'returned') {
        return { ok: false, error: 'Replacement box must be available (in_stock or returned).' };
      }
      const subId = oldBox.assignedSubscriberId;
      const sub = s.subscribers.find((x) => x.id === subId);
      const today = new Date().toISOString().slice(0, 10);
      const now = new Date().toISOString();
      const meta = getRoleMeta(s.currentRole);

      commit((st) => ({
        boxes: st.boxes.map((b) => {
          if (b.id === oldBoxId) {
            return {
              ...b,
              status: 'returned',
              assignedSubscriberId: null,
              returnDate: today,
              updatedAt: now,
              history: [
                ...b.history,
                {
                  id: makeId('bm'),
                  date: today,
                  type: 'replaced',
                  subscriberId: subId,
                  subscriberAlias: sub?.alias,
                  note: note || `Replaced by ${newBox.deviceId}`,
                  actor: meta.label,
                },
              ],
            };
          }
          if (b.id === newBoxId) {
            return {
              ...b,
              status: 'assigned',
              assignedSubscriberId: subId,
              branchId: sub?.branchId ?? b.branchId,
              issueDate: today,
              returnDate: null,
              updatedAt: now,
              history: [
                ...b.history,
                {
                  id: makeId('bm'),
                  date: today,
                  type: 'assigned',
                  subscriberId: subId,
                  subscriberAlias: sub?.alias,
                  note: note || `Issued as replacement for ${oldBox.deviceId}`,
                  actor: meta.label,
                },
              ],
            };
          }
          return b;
        }),
        subscribers: st.subscribers.map((x) =>
          x.id === subId ? { ...x, assignedBoxId: newBoxId, updatedAt: now } : x
        ),
        auditLog: [
          makeAudit(st, 'inventory', 'STB_REPLACE', newBox.ref, `Replaced ${oldBox.deviceId} with ${newBox.deviceId} for ${sub?.alias ?? subId}.`, sub?.branchId ?? oldBox.branchId),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Replaced STB with ${newBox.deviceId}` });
      return { ok: true, id: newBoxId };
    },

    markBoxFaulty: (boxId, note) => {
      const s = get();
      const box = s.boxes.find((b) => b.id === boxId);
      if (!box) return { ok: false, error: 'STB not found.' };
      if (box.assignedSubscriberId) {
        return { ok: false, error: 'Return or replace this STB before marking it faulty.' };
      }
      const today = new Date().toISOString().slice(0, 10);
      const now = new Date().toISOString();
      const meta = getRoleMeta(s.currentRole);
      commit((st) => ({
        boxes: st.boxes.map((b) =>
          b.id === boxId
            ? {
                ...b,
                status: 'faulty',
                condition: 'faulty',
                updatedAt: now,
                history: [...b.history, { id: makeId('bm'), date: today, type: 'marked_faulty', note, actor: meta.label }],
              }
            : b
        ),
        auditLog: [makeAudit(st, 'inventory', 'MARK_FAULTY', box.ref, `Marked ${box.deviceId} faulty: ${note}`, box.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'warning', title: `${box.deviceId} marked faulty` });
      return { ok: true, id: boxId };
    },

    toggleArchiveBox: (id) => {
      const s = get();
      const box = s.boxes.find((b) => b.id === id);
      if (!box) return { ok: false, error: 'STB not found.' };
      if (!box.archived && box.assignedSubscriberId) {
        return { ok: false, error: 'Cannot archive an assigned STB.' };
      }
      commit((st) => ({
        boxes: st.boxes.map((b) => (b.id === id ? { ...b, archived: !b.archived, updatedAt: new Date().toISOString() } : b)),
      }));
      get().pushToast({ tone: 'info', title: `${box.archived ? 'Restored' : 'Archived'} ${box.ref}` });
      return { ok: true, id };
    },

    // 04. Service Desk
    createTicket: (input) => {
      const s = get();
      const sub = s.subscribers.find((x) => x.id === input.subscriberId);
      if (!sub) return { ok: false, error: 'Select a valid subscriber.' };
      const id = makeId('tkt');
      const ref = makeRef(s.settings.ticketPrefix, s.tickets.map((t) => t.ref), 4001);
      const now = new Date().toISOString();
      const ticket: ServiceTicket = {
        ...input,
        id,
        ref,
        connectionId: sub.connectionId,
        status: input.scheduledDate ? 'scheduled' : 'open',
        linkedBoxId: input.linkedBoxId ?? sub.assignedBoxId,
        reportedAt: now,
        resolvedAt: null,
        archived: false,
        updatedAt: now,
      };
      commit((st) => ({
        tickets: [ticket, ...st.tickets],
        auditLog: [makeAudit(st, 'service_desk', 'TICKET_CREATE', ref, `Logged ${input.requestType} ticket for ${sub.alias}.`, ticket.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Ticket ${ref} created`, description: sub.alias });
      return { ok: true, id };
    },

    updateTicket: (id, patch) => {
      const s = get();
      const target = s.tickets.find((t) => t.id === id);
      if (!target) return { ok: false, error: 'Ticket not found.' };
      commit((st) => ({
        tickets: st.tickets.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t)),
        auditLog: [makeAudit(st, 'service_desk', 'TICKET_UPDATE', target.ref, `Updated service ticket ${target.ref}.`, target.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Updated ${target.ref}` });
      return { ok: true, id };
    },

    transitionTicketStatus: (id, status, visitNote) => {
      const s = get();
      const target = s.tickets.find((t) => t.id === id);
      if (!target) return { ok: false, error: 'Ticket not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        tickets: st.tickets.map((t) =>
          t.id === id
            ? {
                ...t,
                status,
                visitNote: visitNote !== undefined ? visitNote : t.visitNote,
                resolvedAt: status === 'resolved' || status === 'closed' ? now : null,
                updatedAt: now,
              }
            : t
        ),
        auditLog: [makeAudit(st, 'service_desk', 'STATUS_CHANGE', target.ref, `Changed ticket ${target.ref} status to ${status}.`, target.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `${target.ref} → ${status.replace('_', ' ')}` });
      return { ok: true, id };
    },

    toggleArchiveTicket: (id) => {
      const s = get();
      const target = s.tickets.find((t) => t.id === id);
      if (!target) return { ok: false, error: 'Ticket not found.' };
      commit((st) => ({
        tickets: st.tickets.map((t) => (t.id === id ? { ...t, archived: !t.archived, updatedAt: new Date().toISOString() } : t)),
      }));
      get().pushToast({ tone: 'info', title: `${target.archived ? 'Restored' : 'Archived'} ${target.ref}` });
      return { ok: true, id };
    },

    // 05. Billing
    createInvoice: (input) => {
      const s = get();
      const sub = s.subscribers.find((x) => x.id === input.subscriberId);
      if (!sub) return { ok: false, error: 'Select a valid subscriber.' };
      const pkg = s.packages.find((p) => p.id === sub.packageId);
      if (!pkg) return { ok: false, error: 'Subscriber package not found.' };
      if (input.cycleEnd < input.cycleStart) {
        return { ok: false, error: 'Cycle end date cannot be earlier than cycle start date.' };
      }
      const duplicate = s.invoices.find(
        (inv) =>
          inv.subscriberId === sub.id &&
          inv.cycleLabel.trim().toLowerCase() === input.cycleLabel.trim().toLowerCase() &&
          inv.status !== 'void' &&
          !inv.archived
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Invoice ${duplicate.ref} already exists for ${sub.alias} — ${input.cycleLabel} (one invoice per cycle).`,
        };
      }

      const lineItems = [
        {
          id: makeId('li'),
          description: `${pkg.name} (${pkg.version}) — ${pkg.billingInterval.replace('_', ' ')}`,
          quantity: 1,
          rate: pkg.price,
          amount: pkg.price,
        },
      ];

      const totals = computeInvoiceTotals({
        lineItems,
        extraFee: input.extraFee,
        discountAmount: input.discountAmount,
        taxRatePercent: input.taxRatePercent,
        amountPaid: 0,
      });

      const id = makeId('inv');
      const ref = makeRef(s.settings.invoicePrefix, s.invoices.map((i) => i.ref), 5001);
      const now = new Date().toISOString();
      const issueDate = now.slice(0, 10);
      const rawStatus: Invoice['status'] = input.asDraft ? 'draft' : 'posted';
      const status = deriveInvoiceStatus(
        { status: rawStatus, totalAmount: totals.totalAmount, amountPaid: 0, dueDate: input.dueDate },
        issueDate
      );

      const invoice: Invoice = {
        id,
        ref,
        branchId: sub.branchId,
        subscriberId: sub.id,
        subscriberAlias: sub.alias,
        connectionId: sub.connectionId,
        cycleLabel: input.cycleLabel.trim(),
        cycleStart: input.cycleStart,
        cycleEnd: input.cycleEnd,
        packageId: pkg.id,
        packageNameSnapshot: pkg.name,
        packageVersionSnapshot: pkg.version,
        baseRateSnapshot: pkg.price,
        lineItems,
        extraFee: totals.extraFee,
        discountAmount: totals.discountAmount,
        taxLabel: s.settings.defaultTaxLabel,
        taxRatePercent: totals.taxRatePercent,
        taxAmount: totals.taxAmount,
        subtotal: totals.subtotal,
        totalAmount: totals.totalAmount,
        amountPaid: 0,
        balance: totals.balance,
        issueDate,
        dueDate: input.dueDate,
        status,
        changeRequestNote: input.changeRequestNote,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      commit((st) => ({
        invoices: [invoice, ...st.invoices],
        auditLog: [
          makeAudit(st, 'billing', 'INVOICE_CREATE', ref, `Generated ${rawStatus} bill ${ref} (₹${totals.totalAmount}) for ${sub.alias}.`, sub.branchId),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Invoice ${ref} generated`, description: `${sub.alias} — ₹${totals.totalAmount}` });
      return { ok: true, id };
    },

    postDraftInvoice: (id) => {
      const s = get();
      const inv = s.invoices.find((i) => i.id === id);
      if (!inv || inv.status !== 'draft') return { ok: false, error: 'Only draft invoices can be posted.' };
      const today = new Date().toISOString().slice(0, 10);
      const nextStatus = deriveInvoiceStatus({ ...inv, status: 'posted' }, today);
      commit((st) => ({
        invoices: st.invoices.map((i) =>
          i.id === id ? { ...i, status: nextStatus, updatedAt: new Date().toISOString() } : i
        ),
        auditLog: [makeAudit(st, 'billing', 'INVOICE_POST', inv.ref, `Posted draft invoice ${inv.ref}.`, inv.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Posted ${inv.ref}` });
      return { ok: true, id };
    },

    voidInvoice: (id, reason) => {
      const s = get();
      const inv = s.invoices.find((i) => i.id === id);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status === 'void') return { ok: false, error: 'Invoice is already void.' };
      if (inv.amountPaid > 0) {
        return { ok: false, error: 'Reverse recorded collection receipts before voiding this invoice.' };
      }
      commit((st) => ({
        invoices: st.invoices.map((i) =>
          i.id === id
            ? { ...i, status: 'void', balance: 0, voidReason: reason.trim(), updatedAt: new Date().toISOString() }
            : i
        ),
        auditLog: [makeAudit(st, 'billing', 'INVOICE_VOID', inv.ref, `Voided ${inv.ref}: ${reason.trim()}`, inv.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'warning', title: `Voided invoice ${inv.ref}` });
      return { ok: true, id };
    },

    createPlanChangeRequest: (input) => {
      const s = get();
      const sub = s.subscribers.find((x) => x.id === input.subscriberId);
      const toPkg = s.packages.find((p) => p.id === input.toPackageId);
      if (!sub || !toPkg) return { ok: false, error: 'Select valid subscriber and target package.' };
      if (sub.packageId === toPkg.id) return { ok: false, error: 'Target package is the same as the current package.' };
      const fromPkg = s.packages.find((p) => p.id === sub.packageId);
      const today = new Date().toISOString().slice(0, 10);
      const prorationDelta = computeProrationDelta({
        fromPrice: fromPkg?.price ?? 0,
        toPrice: toPkg.price,
        cycleStart: today,
        cycleEnd: sub.renewalDate,
        effectiveDate: input.effectiveDate,
      });

      const req: PlanChangeRequest = {
        id: makeId('pcr'),
        subscriberId: sub.id,
        fromPackageId: sub.packageId,
        toPackageId: toPkg.id,
        effectiveDate: input.effectiveDate,
        prorationDelta,
        reason: input.reason,
        status: 'pending',
        requestedAt: new Date().toISOString(),
      };
      commit((st) => ({
        planChanges: [req, ...st.planChanges],
        auditLog: [makeAudit(st, 'billing', 'PLAN_CHANGE_REQUEST', sub.ref, `Requested plan change to ${toPkg.name} (est. proration ₹${prorationDelta}).`, sub.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'info', title: `Plan change queued for ${sub.alias}` });
      return { ok: true, id: req.id };
    },

    reviewPlanChange: (id, decision) => {
      const s = get();
      const req = s.planChanges.find((r) => r.id === id);
      if (!req || req.status !== 'pending') return { ok: false, error: 'Request already reviewed.' };
      const sub = s.subscribers.find((x) => x.id === req.subscriberId);
      const toPkg = s.packages.find((p) => p.id === req.toPackageId);
      const meta = getRoleMeta(s.currentRole);
      const now = new Date().toISOString();

      commit((st) => ({
        planChanges: st.planChanges.map((r) =>
          r.id === id ? { ...r, status: decision, reviewedBy: meta.label } : r
        ),
        subscribers:
          decision === 'approved' && toPkg
            ? st.subscribers.map((x) =>
                x.id === req.subscriberId
                  ? { ...x, packageId: toPkg.id, renewalCycle: toPkg.billingInterval, updatedAt: now }
                  : x
              )
            : st.subscribers,
        auditLog: [
          makeAudit(st, 'billing', 'PLAN_CHANGE_REVIEW', sub?.ref ?? req.subscriberId, `${decision === 'approved' ? 'Approved' : 'Rejected'} plan change to ${toPkg?.name ?? req.toPackageId}.`, sub?.branchId),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: decision === 'approved' ? 'success' : 'info', title: `Plan change ${decision}` });
      return { ok: true, id };
    },

    // 06. Collections & Reminders
    recordCollection: (input) => {
      const s = get();
      const inv = s.invoices.find((i) => i.id === input.invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status === 'void' || inv.status === 'draft') {
        return { ok: false, error: `Cannot record payment on a ${inv.status} invoice.` };
      }
      const amt = roundCurrency(input.amount);
      if (amt <= 0) return { ok: false, error: 'Amount must be greater than zero.' };
      if (amt > inv.balance + 0.01) {
        return { ok: false, error: `Amount ₹${amt} exceeds remaining balance ₹${inv.balance}.` };
      }
      const sub = s.subscribers.find((x) => x.id === inv.subscriberId);
      const id = makeId('col');
      const ref = makeRef('RCP', s.collections.map((c) => c.ref), 6001);
      const now = new Date().toISOString();

      const nextPaid = roundCurrency(Math.min(inv.totalAmount, inv.amountPaid + amt));
      const nextBalance = roundCurrency(inv.totalAmount - nextPaid);
      const nextInvStatus = deriveInvoiceStatus(
        { status: 'posted', totalAmount: inv.totalAmount, amountPaid: nextPaid, dueDate: inv.dueDate },
        input.receiptDate
      );

      const rec: CollectionRecord = {
        id,
        ref,
        branchId: inv.branchId,
        areaLabel: sub?.siteArea ?? 'General Area',
        collectorAlias: input.collectorAlias,
        invoiceId: inv.id,
        invoiceRef: inv.ref,
        subscriberId: inv.subscriberId,
        subscriberAlias: inv.subscriberAlias,
        amount: amt,
        mode: input.mode,
        receiptDate: input.receiptDate,
        note: input.note,
        status: 'recorded',
        createdAt: now,
      };

      commit((st) => ({
        collections: [rec, ...st.collections],
        invoices: st.invoices.map((i) =>
          i.id === inv.id
            ? { ...i, amountPaid: nextPaid, balance: nextBalance, status: nextInvStatus, updatedAt: now }
            : i
        ),
        subscribers:
          nextBalance <= 0 && sub?.status === 'overdue'
            ? st.subscribers.map((x) =>
                x.id === sub.id
                  ? {
                      ...x,
                      status: 'active',
                      renewalDate: computeNextRenewalDate(input.receiptDate, x.renewalCycle),
                      updatedAt: now,
                    }
                  : x
              )
            : st.subscribers,
        auditLog: [
          makeAudit(st, 'collections', 'PAYMENT_RECORDED', ref, `Recorded ₹${amt} (${input.mode}) against ${inv.ref}.`, inv.branchId),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Receipt ${ref} recorded`, description: `₹${amt} for ${inv.ref}` });
      return { ok: true, id };
    },

    reverseCollection: (id, reason) => {
      const s = get();
      const rec = s.collections.find((c) => c.id === id);
      if (!rec || rec.status === 'reversed') return { ok: false, error: 'Collection already reversed or not found.' };
      const inv = s.invoices.find((i) => i.id === rec.invoiceId);
      const now = new Date().toISOString();
      const nextPaid = inv ? roundCurrency(Math.max(0, inv.amountPaid - rec.amount)) : 0;
      const nextBalance = inv ? roundCurrency(inv.totalAmount - nextPaid) : 0;
      const nextInvStatus = inv
        ? deriveInvoiceStatus({ status: 'posted', totalAmount: inv.totalAmount, amountPaid: nextPaid, dueDate: inv.dueDate }, now.slice(0, 10))
        : 'posted';

      commit((st) => ({
        collections: st.collections.map((c) =>
          c.id === id ? { ...c, status: 'reversed', reversalReason: reason.trim() } : c
        ),
        invoices: inv
          ? st.invoices.map((i) =>
              i.id === inv.id ? { ...i, amountPaid: nextPaid, balance: nextBalance, status: nextInvStatus, updatedAt: now } : i
            )
          : st.invoices,
        auditLog: [
          makeAudit(st, 'collections', 'PAYMENT_REVERSED', rec.ref, `Reversed receipt ${rec.ref} (₹${rec.amount}): ${reason.trim()}`, rec.branchId),
          ...st.auditLog,
        ].slice(0, 120),
      }));
      get().pushToast({ tone: 'warning', title: `Reversed ${rec.ref}` });
      return { ok: true, id };
    },

    createReminderDraft: (input) => {
      const s = get();
      const sub = s.subscribers.find((x) => x.id === input.subscriberId);
      if (!sub) return { ok: false, error: 'Subscriber not found.' };
      const inv = input.invoiceId ? s.invoices.find((i) => i.id === input.invoiceId) : null;
      const id = makeId('rem');
      const ref = makeRef('MSG', s.reminders.map((r) => r.ref), 7001);
      const now = new Date().toISOString();
      const draft: ReminderDraft = {
        id,
        ref,
        branchId: sub.branchId,
        subscriberId: sub.id,
        subscriberAlias: sub.alias,
        invoiceId: inv?.id ?? null,
        invoiceRef: inv?.ref ?? null,
        channel: input.channel,
        eventType: input.eventType,
        recipientLabel: sub.contactLabel,
        message: input.message,
        status: 'draft',
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        reminders: [draft, ...st.reminders],
        auditLog: [makeAudit(st, 'communications', 'REMINDER_DRAFT', ref, `Drafted ${input.channel} reminder for ${sub.alias}.`, sub.branchId), ...st.auditLog].slice(0, 120),
      }));
      get().pushToast({ tone: 'success', title: `Draft ${ref} saved`, description: 'Local preview only — never sent externally.' });
      return { ok: true, id };
    },

    updateReminderStatus: (id, status, message) => {
      const s = get();
      const target = s.reminders.find((r) => r.id === id);
      if (!target) return { ok: false, error: 'Draft not found.' };
      commit((st) => ({
        reminders: st.reminders.map((r) =>
          r.id === id ? { ...r, status, message: message ?? r.message, updatedAt: new Date().toISOString() } : r
        ),
      }));
      get().pushToast({ tone: 'info', title: `${target.ref} → ${status.replace('_', ' ')}` });
      return { ok: true, id };
    },

    restoreBackup: (rawJson) => {
      try {
        const parsed = JSON.parse(rawJson);
        const checked = repository.validateBackup(parsed);
        if (!checked.ok) {
          return { ok: false, error: checked.error };
        }
        applyThemeClass(checked.state.settings.theme);
        repository.save(checked.state);
        set({ ...checked.state, activeBranchId: 'ALL' });
        get().pushToast({ tone: 'success', title: 'Backup restored successfully', description: 'All relationships validated.' });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON backup file.' };
      }
    },

    resetDemoData: () => {
      const fresh = repository.reset();
      applyThemeClass(fresh.settings.theme);
      set({ ...fresh, activeBranchId: 'ALL', currentRole: 'super_admin' });
      get().pushToast({ tone: 'info', title: 'Demo data reset to defaults' });
    },
  };
});
