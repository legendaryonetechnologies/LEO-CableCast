import type { DemoRole, ModuleKey, PermissionAction } from './types';

export interface RoleMeta {
  role: DemoRole;
  label: string;
  shortLabel: string;
  persona: string;
  description: string;
}

export const DEMO_ROLES: RoleMeta[] = [
  {
    role: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    persona: 'Demo Administrator',
    description: 'Full cross-branch access to all modules, approvals, exports, and settings.',
  },
  {
    role: 'business_admin',
    label: 'Business Admin',
    shortLabel: 'Biz Admin',
    persona: 'M. Karthikeyan (Demo)',
    description: 'Manages branch operations, pricing packages, approvals, billing, and reports.',
  },
  {
    role: 'cable_operator',
    label: 'Cable Operator',
    shortLabel: 'Operator',
    persona: 'R. Senthil (Demo)',
    description: 'Maintains channel/package catalogue, STB inventory, and daily connections.',
  },
  {
    role: 'connection_coordinator',
    label: 'Connection Coordinator',
    shortLabel: 'Coordinator',
    persona: 'P. Divya (Demo)',
    description: 'Onboards subscribers, allocates STBs, and coordinates installation slots.',
  },
  {
    role: 'support_agent',
    label: 'Support Agent',
    shortLabel: 'Support',
    persona: 'K. Anitha (Demo)',
    description: 'Logs service desk tickets, schedules technicians, and drafts local reminders.',
  },
  {
    role: 'field_technician',
    label: 'Field Technician Demo',
    shortLabel: 'Technician',
    persona: 'S. Murugan (Demo)',
    description: 'Views assigned service desk slots and records manual visit notes.',
  },
  {
    role: 'billing_user',
    label: 'Billing User',
    shortLabel: 'Billing',
    persona: 'V. Lakshmi (Demo)',
    description: 'Generates cycle bills, approves plan changes, records collections, and exports reports.',
  },
  {
    role: 'employee',
    label: 'Employee (Read-mostly)',
    shortLabel: 'Employee',
    persona: 'T. Arun (Demo)',
    description: 'Read-oriented overview across operational records and local assistant.',
  },
];

type Matrix = Record<DemoRole, Partial<Record<ModuleKey, PermissionAction[]>>>;

const ALL: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'archive', 'export', 'configure'];
const CRUD_EXP: PermissionAction[] = ['view', 'create', 'edit', 'archive', 'export'];
const VIEW_CREATE_EDIT: PermissionAction[] = ['view', 'create', 'edit'];
const VIEW_ONLY: PermissionAction[] = ['view'];

export const PERMISSION_MATRIX: Matrix = {
  super_admin: {
    dashboard: ALL,
    catalogue: ALL,
    subscribers: ALL,
    inventory: ALL,
    service_desk: ALL,
    billing: ALL,
    collections: ALL,
    assistant: ALL,
    communications: ALL,
    reports: ALL,
    settings: ALL,
  },
  business_admin: {
    dashboard: ['view', 'export'],
    catalogue: ALL,
    subscribers: ALL,
    inventory: ALL,
    service_desk: ALL,
    billing: ALL,
    collections: ALL,
    assistant: ['view'],
    communications: CRUD_EXP,
    reports: ['view', 'export'],
    settings: ['view', 'edit', 'configure'],
  },
  cable_operator: {
    dashboard: ['view'],
    catalogue: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    subscribers: CRUD_EXP,
    inventory: CRUD_EXP,
    service_desk: VIEW_CREATE_EDIT,
    billing: VIEW_ONLY,
    collections: ['view', 'export'],
    assistant: ['view'],
    communications: VIEW_CREATE_EDIT,
    reports: ['view', 'export'],
    settings: VIEW_ONLY,
  },
  connection_coordinator: {
    dashboard: ['view'],
    catalogue: VIEW_ONLY,
    subscribers: ['view', 'create', 'edit', 'export'],
    inventory: ['view', 'create', 'edit'],
    service_desk: ['view', 'create', 'edit'],
    billing: VIEW_ONLY,
    collections: VIEW_ONLY,
    assistant: ['view'],
    communications: VIEW_CREATE_EDIT,
    reports: ['view'],
  },
  support_agent: {
    dashboard: ['view'],
    catalogue: VIEW_ONLY,
    subscribers: VIEW_ONLY,
    inventory: VIEW_ONLY,
    service_desk: ['view', 'create', 'edit', 'approve'],
    billing: VIEW_ONLY,
    collections: VIEW_ONLY,
    assistant: ['view'],
    communications: ['view', 'create', 'edit'],
    reports: ['view'],
  },
  field_technician: {
    dashboard: ['view'],
    subscribers: VIEW_ONLY,
    inventory: ['view', 'edit'],
    service_desk: ['view', 'edit'],
    assistant: ['view'],
  },
  billing_user: {
    dashboard: ['view', 'export'],
    catalogue: VIEW_ONLY,
    subscribers: VIEW_ONLY,
    inventory: VIEW_ONLY,
    service_desk: VIEW_ONLY,
    billing: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    collections: ['view', 'create', 'edit', 'approve', 'export'],
    assistant: ['view'],
    communications: ['view', 'create', 'edit'],
    reports: ['view', 'export'],
    settings: VIEW_ONLY,
  },
  employee: {
    dashboard: ['view'],
    catalogue: VIEW_ONLY,
    subscribers: VIEW_ONLY,
    inventory: VIEW_ONLY,
    service_desk: VIEW_ONLY,
    billing: VIEW_ONLY,
    collections: VIEW_ONLY,
    assistant: ['view'],
    reports: ['view'],
  },
};

export function can(role: DemoRole, module: ModuleKey, action: PermissionAction = 'view'): boolean {
  const allowed = PERMISSION_MATRIX[role]?.[module];
  return Array.isArray(allowed) && allowed.includes(action);
}

export function getRoleMeta(role: DemoRole): RoleMeta {
  return DEMO_ROLES.find((r) => r.role === role) ?? DEMO_ROLES[0];
}
