import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import type { BillingInterval, Invoice, InvoiceLineItem } from './types';

export function roundCurrency(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function formatINR(amount: number, symbol = '₹'): string {
  const rounded = roundCurrency(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(rounded));
  return `${rounded < 0 ? '-' : ''}${symbol}${formatted}`;
}

export function formatDisplayDate(iso: string | null | undefined, pattern = 'dd MMM yyyy'): string {
  if (!iso) return '—';
  const parsed = parseISO(iso);
  if (!isValid(parsed)) return iso;
  return format(parsed, pattern);
}

export function intervalToDays(interval: BillingInterval): number {
  switch (interval) {
    case 'monthly':
      return 30;
    case 'quarterly':
      return 90;
    case 'half_yearly':
      return 180;
    case 'annual':
      return 365;
  }
}

export function intervalLabel(interval: BillingInterval): string {
  switch (interval) {
    case 'monthly':
      return 'Monthly';
    case 'quarterly':
      return 'Quarterly';
    case 'half_yearly':
      return 'Half-Yearly';
    case 'annual':
      return 'Annual';
  }
}

export function computeNextRenewalDate(startDateIso: string, interval: BillingInterval): string {
  const parsed = parseISO(startDateIso);
  if (!isValid(parsed)) return startDateIso;
  return format(addDays(parsed, intervalToDays(interval)), 'yyyy-MM-dd');
}

export function computeInvoiceTotals(params: {
  lineItems: InvoiceLineItem[];
  extraFee?: number;
  discountAmount?: number;
  taxRatePercent?: number;
  amountPaid?: number;
}) {
  const linesTotal = roundCurrency(
    params.lineItems.reduce((sum, item) => sum + roundCurrency(item.quantity * item.rate), 0)
  );
  const extraFee = Math.max(0, roundCurrency(params.extraFee ?? 0));
  const rawDiscount = Math.max(0, roundCurrency(params.discountAmount ?? 0));
  const grossBeforeDiscount = roundCurrency(linesTotal + extraFee);
  const discountAmount = Math.min(rawDiscount, grossBeforeDiscount);
  const subtotal = roundCurrency(grossBeforeDiscount - discountAmount);
  const taxRatePercent = Math.max(0, Math.min(100, Number(params.taxRatePercent ?? 0)));
  const taxAmount = roundCurrency((subtotal * taxRatePercent) / 100);
  const totalAmount = roundCurrency(subtotal + taxAmount);
  const amountPaid = Math.max(0, Math.min(totalAmount, roundCurrency(params.amountPaid ?? 0)));
  const balance = roundCurrency(totalAmount - amountPaid);

  return {
    linesTotal,
    extraFee,
    discountAmount,
    subtotal,
    taxRatePercent,
    taxAmount,
    totalAmount,
    amountPaid,
    balance,
  };
}

export function computeProrationDelta(params: {
  fromPrice: number;
  toPrice: number;
  cycleStart: string;
  cycleEnd: string;
  effectiveDate: string;
}): number {
  const start = parseISO(params.cycleStart);
  const end = parseISO(params.cycleEnd);
  const eff = parseISO(params.effectiveDate);
  if (!isValid(start) || !isValid(end) || !isValid(eff)) return roundCurrency(params.toPrice - params.fromPrice);
  const totalDays = Math.max(1, differenceInCalendarDays(end, start));
  const remainingDays = Math.max(0, Math.min(totalDays, differenceInCalendarDays(end, eff)));
  const dailyDiff = (params.toPrice - params.fromPrice) / totalDays;
  return roundCurrency(dailyDiff * remainingDays);
}

export function deriveInvoiceStatus(
  invoice: Pick<Invoice, 'status' | 'totalAmount' | 'amountPaid' | 'dueDate'>,
  todayIso: string = format(new Date(), 'yyyy-MM-dd')
): Invoice['status'] {
  if (invoice.status === 'void' || invoice.status === 'draft') return invoice.status;
  const balance = roundCurrency(invoice.totalAmount - invoice.amountPaid);
  if (balance <= 0) return 'paid';
  if (invoice.amountPaid > 0 && balance > 0) {
    return invoice.dueDate < todayIso ? 'overdue' : 'partially_paid';
  }
  return invoice.dueDate < todayIso ? 'overdue' : 'posted';
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function makeRef(prefix: string, existingRefs: string[], startNumber = 1001): string {
  let max = startNumber - 1;
  for (const ref of existingRefs) {
    const match = ref.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}-${max + 1}`;
}

export function safeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [headers.map(safeCsvCell).join(','), ...rows.map((r) => r.map(safeCsvCell).join(','))];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
