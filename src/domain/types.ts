export const SCHEMA_VERSION = 1;

export type DemoRole =
  | 'super_admin'
  | 'business_admin'
  | 'cable_operator'
  | 'connection_coordinator'
  | 'support_agent'
  | 'field_technician'
  | 'billing_user'
  | 'employee';

export type ModuleKey =
  | 'dashboard'
  | 'catalogue'
  | 'subscribers'
  | 'inventory'
  | 'service_desk'
  | 'billing'
  | 'collections'
  | 'assistant'
  | 'communications'
  | 'reports'
  | 'settings';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'archive'
  | 'export'
  | 'configure';

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  areaLabel: string;
  contactLabel: string;
  collectorLeadAlias: string;
  active: boolean;
}

export type ChannelCategory =
  | 'Regional'
  | 'News'
  | 'Movies'
  | 'Sports'
  | 'Entertainment'
  | 'Kids'
  | 'Infotainment'
  | 'Music'
  | 'HD Add-on';

export interface Channel {
  id: string;
  ref: string;
  label: string;
  category: ChannelCategory;
  language: string;
  genreCode: string;
  hdFlag: boolean;
  standalonePrice: number;
  active: boolean;
  archived: boolean;
  notes: string;
  updatedAt: string;
}

export type BillingInterval = 'monthly' | 'quarterly' | 'half_yearly' | 'annual';

export interface PackageVersion {
  version: string;
  price: number;
  channelIds: string[];
  billingInterval: BillingInterval;
  changeNote: string;
  effectiveFrom: string;
  recordedBy: string;
  recordedAt: string;
}

export interface CablePackage {
  id: string;
  ref: string;
  packageCode: string;
  name: string;
  tier: 'Basic' | 'Family' | 'Sports' | 'Premium HD' | 'Regional Combo' | 'Add-on';
  channelIds: string[];
  price: number;
  billingInterval: BillingInterval;
  version: string;
  active: boolean;
  archived: boolean;
  description: string;
  branchScope: string | 'ALL';
  history: PackageVersion[];
  updatedAt: string;
}

export type SubscriberStatus =
  | 'active'
  | 'pending_activation'
  | 'suspended'
  | 'overdue'
  | 'disconnected';

export interface Subscriber {
  id: string;
  ref: string;
  alias: string;
  branchId: string;
  siteArea: string;
  areaCode: string;
  connectionId: string;
  packageId: string;
  startDate: string;
  renewalDate: string;
  renewalCycle: BillingInterval;
  status: SubscriberStatus;
  contactLabel: string;
  assignedBoxId: string | null;
  collectorAlias: string;
  depositHeld: number;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BoxCondition = 'new' | 'good' | 'fair' | 'faulty' | 'refurbished';
export type BoxStatus = 'in_stock' | 'assigned' | 'returned' | 'faulty' | 'retired';

export interface BoxMovement {
  id: string;
  date: string;
  type: 'received' | 'assigned' | 'returned' | 'replaced' | 'marked_faulty' | 'restored' | 'retired';
  subscriberId?: string | null;
  subscriberAlias?: string;
  note: string;
  actor: string;
}

export interface SetTopBox {
  id: string;
  ref: string;
  deviceId: string;
  model: string;
  serialPlaceholder: string;
  branchId: string;
  receivedDate: string;
  condition: BoxCondition;
  assignedSubscriberId: string | null;
  issueDate: string | null;
  returnDate: string | null;
  status: BoxStatus;
  supplier: string;
  purchaseValue: number;
  archived: boolean;
  history: BoxMovement[];
  updatedAt: string;
}

export type TicketRequestType =
  | 'new_installation'
  | 'no_signal'
  | 'box_replacement'
  | 'package_change'
  | 'relocation'
  | 'disconnection_return'
  | 'billing_query';

export type TicketStatus =
  | 'open'
  | 'scheduled'
  | 'in_progress'
  | 'on_hold'
  | 'resolved'
  | 'closed'
  | 'cancelled';

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface ServiceTicket {
  id: string;
  ref: string;
  branchId: string;
  subscriberId: string;
  connectionId: string;
  requestType: TicketRequestType;
  priority: TicketPriority;
  scheduledDate: string;
  slotLabel: string;
  technicianAlias: string;
  reportedComplaint: string;
  status: TicketStatus;
  visitNote: string;
  linkedBoxId?: string | null;
  reportedAt: string;
  resolvedAt?: string | null;
  archived: boolean;
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export type InvoiceStatus =
  | 'draft'
  | 'posted'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'void';

export interface PlanChangeRequest {
  id: string;
  subscriberId: string;
  fromPackageId: string;
  toPackageId: string;
  effectiveDate: string;
  prorationDelta: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reviewedBy?: string;
}

export interface Invoice {
  id: string;
  ref: string;
  branchId: string;
  subscriberId: string;
  subscriberAlias: string;
  connectionId: string;
  cycleLabel: string;
  cycleStart: string;
  cycleEnd: string;
  packageId: string;
  packageNameSnapshot: string;
  packageVersionSnapshot: string;
  baseRateSnapshot: number;
  lineItems: InvoiceLineItem[];
  extraFee: number;
  discountAmount: number;
  taxLabel: string;
  taxRatePercent: number;
  taxAmount: number;
  subtotal: number;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  changeRequestNote?: string;
  voidReason?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CollectionMode = 'cash_demo' | 'upi_demo' | 'bank_demo' | 'cheque_demo';

export interface CollectionRecord {
  id: string;
  ref: string;
  branchId: string;
  areaLabel: string;
  collectorAlias: string;
  invoiceId: string;
  invoiceRef: string;
  subscriberId: string;
  subscriberAlias: string;
  amount: number;
  mode: CollectionMode;
  receiptDate: string;
  note: string;
  status: 'recorded' | 'reversed';
  reversalReason?: string;
  createdAt: string;
}

export type ReminderChannel = 'whatsapp_demo' | 'sms_demo' | 'email_demo';

export interface ReminderDraft {
  id: string;
  ref: string;
  branchId: string;
  subscriberId: string;
  subscriberAlias: string;
  invoiceId?: string | null;
  invoiceRef?: string | null;
  channel: ReminderChannel;
  eventType: 'renewal_due' | 'overdue_notice' | 'ticket_scheduled' | 'box_return' | 'welcome_demo';
  recipientLabel: string;
  message: string;
  status: 'draft' | 'reviewed' | 'simulated_sent';
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorRole: DemoRole;
  actorLabel: string;
  branchId: string | 'ALL';
  module: ModuleKey;
  action: string;
  entityRef: string;
  summary: string;
}

export interface AppSettings {
  companyName: string;
  productName: string;
  tagline: string;
  logoUrl: string;
  websiteUrl: string;
  gstinDemoPlaceholder: string;
  defaultTaxLabel: string;
  defaultTaxRatePercent: number;
  currencySymbol: string;
  currencyCode: string;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  workingHours: string;
  invoicePrefix: string;
  ticketPrefix: string;
  boxPrefix: string;
  subscriberPrefix: string;
  defaultCycleDays: number;
  reminderTemplateRenewal: string;
  reminderTemplateOverdue: string;
  reminderTemplateTicket: string;
  invoiceFooterNote: string;
  theme: 'light' | 'dark';
}

export interface CableCastState {
  schemaVersion: number;
  branches: Branch[];
  channels: Channel[];
  packages: CablePackage[];
  subscribers: Subscriber[];
  boxes: SetTopBox[];
  tickets: ServiceTicket[];
  invoices: Invoice[];
  planChanges: PlanChangeRequest[];
  collections: CollectionRecord[];
  reminders: ReminderDraft[];
  auditLog: AuditEntry[];
  settings: AppSettings;
  lastSavedAt: string;
}
