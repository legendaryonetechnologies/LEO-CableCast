import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from './useAppStore';

describe('End-to-end Section 5 cable operator workflow', () => {
  beforeEach(() => {
    useAppStore.getState().resetDemoData();
  });

  it('completes catalogue -> subscriber -> STB -> bill -> payment -> ticket -> return journey atomically', () => {
    const store = useAppStore.getState;

    // 1. Create fictional channel
    const chRes = store().createChannel({
      label: 'Test Kaveri HD',
      category: 'Regional',
      language: 'Tamil',
      genreCode: 'REG-HD',
      hdFlag: true,
      standalonePrice: 25,
      active: true,
      notes: 'Workflow test channel',
    });
    expect(chRes.ok).toBe(true);

    // 2. Create package referencing new channel
    const pkgRes = store().createPackage({
      packageCode: 'TEST-PK',
      name: 'Test Family HD',
      tier: 'Family',
      channelIds: [chRes.id!],
      price: 300,
      billingInterval: 'monthly',
      version: 'v1.0',
      active: true,
      description: 'Workflow test bouquet',
      branchScope: 'ALL',
      changeNote: 'Initial test release',
    });
    expect(pkgRes.ok).toBe(true);

    // 3. Create pending subscriber
    const subRes = store().createSubscriber({
      alias: 'Test Residency 9A',
      branchId: 'br-adyar',
      siteArea: 'Adyar Test Lane',
      areaCode: 'ADY-09',
      connectionId: 'CC-TEST-901',
      packageId: pkgRes.id!,
      startDate: '2026-12-30',
      renewalCycle: 'monthly',
      status: 'pending_activation',
      contactLabel: 'DEMO-9000-9901',
      collectorAlias: 'R. Senthil',
      depositHeld: 500,
      notes: 'E2E test account',
    });
    expect(subRes.ok).toBe(true);

    // Duplicate connection ID must be blocked
    const dupSub = store().createSubscriber({
      alias: 'Dup Residency',
      branchId: 'br-adyar',
      siteArea: 'Adyar Test Lane',
      areaCode: 'ADY-09',
      connectionId: 'CC-TEST-901',
      packageId: pkgRes.id!,
      startDate: '2026-12-30',
      renewalCycle: 'monthly',
      status: 'pending_activation',
      contactLabel: 'DEMO-9000-9902',
      collectorAlias: 'R. Senthil',
      depositHeld: 500,
      notes: '',
    });
    expect(dupSub.ok).toBe(false);

    // 4. Intake a new STB and assign to subscriber (auto-activates subscriber)
    const boxRes = store().createBox({
      deviceId: 'CC-STB-991',
      model: 'CastBox HD-420',
      serialPlaceholder: 'DEMO-SN-991',
      branchId: 'br-adyar',
      receivedDate: '2026-12-30',
      condition: 'new',
      status: 'in_stock',
      supplier: 'Deccan Digital Hardware (Demo)',
      purchaseValue: 1850,
    });
    expect(boxRes.ok).toBe(true);

    const assignRes = store().assignBoxToSubscriber(boxRes.id!, subRes.id!, 'Test activation');
    expect(assignRes.ok).toBe(true);
    expect(store().subscribers.find((s) => s.id === subRes.id)?.status).toBe('active');
    expect(store().boxes.find((b) => b.id === boxRes.id)?.assignedSubscriberId).toBe(subRes.id);

    // Cannot double-assign the same box
    const doubleAssign = store().assignBoxToSubscriber(boxRes.id!, 'sub-08', 'Should fail');
    expect(doubleAssign.ok).toBe(false);

    // 5. Generate cycle bill (300 + 18% GST = 354)
    const invRes = store().createInvoice({
      subscriberId: subRes.id!,
      cycleLabel: 'Jan 2027',
      cycleStart: '2027-01-01',
      cycleEnd: '2027-01-31',
      dueDate: '2027-01-15',
      extraFee: 0,
      discountAmount: 0,
      taxRatePercent: 18,
    });
    expect(invRes.ok).toBe(true);
    const inv = store().invoices.find((i) => i.id === invRes.id)!;
    expect(inv.totalAmount).toBe(354);
    expect(inv.balance).toBe(354);

    // Duplicate cycle bill must be blocked
    const dupInv = store().createInvoice({
      subscriberId: subRes.id!,
      cycleLabel: 'Jan 2027',
      cycleStart: '2027-01-01',
      cycleEnd: '2027-01-31',
      dueDate: '2027-01-15',
      extraFee: 0,
      discountAmount: 0,
      taxRatePercent: 18,
    });
    expect(dupInv.ok).toBe(false);

    // 6. Record collection receipt settling the invoice
    const colRes = store().recordCollection({
      invoiceId: invRes.id!,
      amount: 354,
      mode: 'upi_demo',
      collectorAlias: 'R. Senthil',
      receiptDate: '2026-12-30',
      note: 'Full test payment',
    });
    expect(colRes.ok).toBe(true);
    const paidInv = store().invoices.find((i) => i.id === invRes.id)!;
    expect(paidInv.status).toBe('paid');
    expect(paidInv.balance).toBe(0);

    // Overpayment must be blocked
    const overPay = store().recordCollection({
      invoiceId: invRes.id!,
      amount: 10,
      mode: 'cash_demo',
      collectorAlias: 'R. Senthil',
      receiptDate: '2026-12-30',
      note: 'Should fail',
    });
    expect(overPay.ok).toBe(false);

    // 7. Log service ticket and resolve it
    const tktRes = store().createTicket({
      branchId: 'br-adyar',
      subscriberId: subRes.id!,
      requestType: 'disconnection_return',
      priority: 'normal',
      scheduledDate: '2026-12-30',
      slotLabel: '02:00 PM – 04:00 PM',
      technicianAlias: 'S. Murugan',
      reportedComplaint: 'Collect STB upon test closure',
      visitNote: 'Scheduled demo pickup',
    });
    expect(tktRes.ok).toBe(true);
    expect(store().transitionTicketStatus(tktRes.id!, 'resolved', 'Collected unit').ok).toBe(true);

    // 8. Return STB from subscriber
    const retRes = store().returnBoxFromSubscriber(boxRes.id!, 'good', 'Returned cleanly');
    expect(retRes.ok).toBe(true);
    expect(store().boxes.find((b) => b.id === boxRes.id)?.status).toBe('returned');
    expect(store().subscribers.find((s) => s.id === subRes.id)?.assignedBoxId).toBeNull();
  });
});
