import { z } from 'zod';

export const channelSchema = z.object({
  label: z.string().trim().min(2, 'Channel label is required (min 2 chars)').max(60),
  category: z.enum([
    'Regional',
    'News',
    'Movies',
    'Sports',
    'Entertainment',
    'Kids',
    'Infotainment',
    'Music',
    'HD Add-on',
  ]),
  language: z.string().trim().min(2, 'Language is required').max(30),
  genreCode: z.string().trim().min(2, 'Genre code is required').max(12),
  hdFlag: z.boolean(),
  standalonePrice: z.number().min(0, 'Price cannot be negative').max(5000, 'Price exceeds demo bound'),
  active: z.boolean(),
  notes: z.string().max(240).default(''),
});

export const packageSchema = z.object({
  packageCode: z.string().trim().min(2, 'Package code is required').max(20),
  name: z.string().trim().min(2, 'Package name is required').max(60),
  tier: z.enum(['Basic', 'Family', 'Sports', 'Premium HD', 'Regional Combo', 'Add-on']),
  channelIds: z.array(z.string()).min(1, 'Select at least one channel'),
  price: z.number().min(0, 'Price cannot be negative').max(25000, 'Price exceeds demo bound'),
  billingInterval: z.enum(['monthly', 'quarterly', 'half_yearly', 'annual']),
  version: z.string().trim().min(1, 'Version label is required').max(16),
  active: z.boolean(),
  description: z.string().max(300).default(''),
  changeNote: z.string().max(180).optional(),
});

export const subscriberSchema = z.object({
  alias: z.string().trim().min(2, 'Subscriber alias is required').max(60),
  branchId: z.string().min(1, 'Select a branch'),
  siteArea: z.string().trim().min(2, 'Site/area is required').max(60),
  areaCode: z.string().trim().min(2, 'Area code is required').max(16),
  connectionId: z.string().trim().min(3, 'Connection ID is required').max(24),
  packageId: z.string().min(1, 'Select a package'),
  startDate: z.string().min(8, 'Start date is required'),
  renewalCycle: z.enum(['monthly', 'quarterly', 'half_yearly', 'annual']),
  status: z.enum(['active', 'pending_activation', 'suspended', 'overdue', 'disconnected']),
  contactLabel: z
    .string()
    .trim()
    .min(5, 'Enter a fictional contact label (e.g., DEMO-9000-1001 or alias@demo.local)')
    .max(60),
  collectorAlias: z.string().trim().min(2, 'Collector alias is required').max(40),
  depositHeld: z.number().min(0, 'Deposit cannot be negative').max(20000),
  notes: z.string().max(300).default(''),
});

export const boxSchema = z.object({
  deviceId: z.string().trim().min(3, 'Device ID is required').max(24),
  model: z.string().trim().min(2, 'Model is required').max(40),
  serialPlaceholder: z.string().trim().min(4, 'Serial placeholder is required').max(32),
  branchId: z.string().min(1, 'Select a branch'),
  receivedDate: z.string().min(8, 'Received date is required'),
  condition: z.enum(['new', 'good', 'fair', 'faulty', 'refurbished']),
  status: z.enum(['in_stock', 'assigned', 'returned', 'faulty', 'retired']),
  supplier: z.string().trim().min(2, 'Supplier alias is required').max(60),
  purchaseValue: z.number().min(0, 'Value cannot be negative').max(25000),
});

export const ticketSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  subscriberId: z.string().min(1, 'Subscriber is required'),
  requestType: z.enum([
    'new_installation',
    'no_signal',
    'box_replacement',
    'package_change',
    'relocation',
    'disconnection_return',
    'billing_query',
  ]),
  priority: z.enum(['low', 'normal', 'high', 'urgent']),
  scheduledDate: z.string().min(8, 'Scheduled date is required'),
  slotLabel: z.string().min(2, 'Select a slot'),
  technicianAlias: z.string().trim().min(2, 'Technician alias is required').max(50),
  reportedComplaint: z.string().trim().min(4, 'Describe the reported complaint').max(300),
  visitNote: z.string().max(400).default(''),
});

export const invoiceCreateSchema = z.object({
  subscriberId: z.string().min(1, 'Select a subscriber'),
  cycleLabel: z.string().trim().min(3, 'Cycle label is required (e.g., Dec 2026)').max(40),
  cycleStart: z.string().min(8, 'Cycle start date is required'),
  cycleEnd: z.string().min(8, 'Cycle end date is required'),
  dueDate: z.string().min(8, 'Due date is required'),
  extraFee: z.number().min(0).max(10000),
  discountAmount: z.number().min(0).max(10000),
  taxRatePercent: z.number().min(0).max(50),
  changeRequestNote: z.string().max(200).optional(),
});

export const collectionSchema = z.object({
  invoiceId: z.string().min(1, 'Select an invoice'),
  amount: z.number().positive('Amount must be greater than zero'),
  mode: z.enum(['cash_demo', 'upi_demo', 'bank_demo', 'cheque_demo']),
  collectorAlias: z.string().trim().min(2, 'Collector alias is required').max(50),
  receiptDate: z.string().min(8, 'Receipt date is required'),
  note: z.string().max(200).default(''),
});
