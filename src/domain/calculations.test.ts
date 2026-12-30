import { describe, expect, it } from 'vitest';
import {
  computeInvoiceTotals,
  computeNextRenewalDate,
  computeProrationDelta,
  deriveInvoiceStatus,
  roundCurrency,
  safeCsvCell,
} from './calculations';
import { validateStateIntegrity } from '../data/repository';
import { createSeedState } from '../data/seed';
import { can } from './permissions';

describe('LEO CableCast domain calculations', () => {
  it('computes invoice totals with GST-style tax and rounding', () => {
    const res = computeInvoiceTotals({
      lineItems: [{ id: '1', description: 'Gold HD', quantity: 1, rate: 549, amount: 549 }],
      extraFee: 25,
      discountAmount: 24,
      taxRatePercent: 18,
      amountPaid: 200,
    });
    expect(res.subtotal).toBe(550);
    expect(res.taxAmount).toBe(99);
    expect(res.totalAmount).toBe(649);
    expect(res.balance).toBe(449);
  });

  it('caps discount so subtotal never goes negative', () => {
    const res = computeInvoiceTotals({
      lineItems: [{ id: '1', description: 'Basic', quantity: 1, rate: 199, amount: 199 }],
      discountAmount: 500,
      taxRatePercent: 18,
    });
    expect(res.subtotal).toBe(0);
    expect(res.totalAmount).toBe(0);
  });

  it('derives overdue, partially_paid, paid, and void statuses accurately', () => {
    expect(deriveInvoiceStatus({ status: 'void', totalAmount: 500, amountPaid: 0, dueDate: '2026-12-01' }, '2026-12-30')).toBe('void');
    expect(deriveInvoiceStatus({ status: 'posted', totalAmount: 500, amountPaid: 500, dueDate: '2026-12-01' }, '2026-12-30')).toBe('paid');
    expect(deriveInvoiceStatus({ status: 'posted', totalAmount: 500, amountPaid: 200, dueDate: '2026-12-01' }, '2026-12-30')).toBe('overdue');
    expect(deriveInvoiceStatus({ status: 'posted', totalAmount: 500, amountPaid: 200, dueDate: '2027-01-10' }, '2026-12-30')).toBe('partially_paid');
  });

  it('computes proration delta for mid-cycle upgrade', () => {
    const delta = computeProrationDelta({
      fromPrice: 299,
      toPrice: 549,
      cycleStart: '2026-12-01',
      cycleEnd: '2026-12-31',
      effectiveDate: '2026-12-16',
    });
    expect(delta).toBe(roundCurrency(((549 - 299) / 30) * 15));
  });

  it('computes next renewal date accurately', () => {
    expect(computeNextRenewalDate('2026-12-01', 'monthly')).toBe('2026-12-31');
  });

  it('escapes CSV cells with commas and quotes', () => {
    expect(safeCsvCell('Adyar, "East"')).toBe('"Adyar, ""East"""');
  });
});

describe('Seed integrity and RBAC matrix', () => {
  it('validates the seeded demo dataset cleanly', () => {
    const seed = createSeedState();
    const res = validateStateIntegrity(seed);
    expect(res.ok).toBe(true);
  });

  it('rejects corrupted backup payloads safely', () => {
    const res = validateStateIntegrity({ foo: 'bar' });
    expect(res.ok).toBe(false);
  });

  it('enforces demo role permissions', () => {
    expect(can('super_admin', 'settings', 'configure')).toBe(true);
    expect(can('field_technician', 'billing', 'create')).toBe(false);
    expect(can('billing_user', 'billing', 'approve')).toBe(true);
    expect(can('employee', 'catalogue', 'archive')).toBe(false);
  });
});
