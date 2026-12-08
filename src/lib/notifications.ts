import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { LoanWithDetails, PersonWithSummary } from './types';
import { formatCurrency } from './finance';

export async function syncRepaymentNotifications(
  loans: LoanWithDetails[],
  people: PersonWithSummary[]
) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return;

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }

    const personMap = new Map(people.map((p) => [p.person_id, p.full_name]));
    const now = new Date();
    const notifications: {
      id: number;
      title: string;
      body: string;
      schedule: { at: Date };
    }[] = [];

    let idx = 1000;
    for (const loan of loans) {
      const personName = personMap.get(loan.person_id) ?? 'Borrower';
      for (const inst of loan.instalments) {
        if (inst.remainingAmount <= 0) continue;

        const [y, m, d] = inst.scheduled_date.split('-').map(Number);
        const notifyAt = new Date(y, m - 1, d, 9, 0, 0);
        if (notifyAt <= now) continue;

        notifications.push({
          id: idx++,
          title: 'Ledgerly Repayment Due Today',
          body: `There is a repayment today from ${personName} for ${formatCurrency(
            inst.remainingAmount,
            loan.currency_code
          )}.`,
          schedule: { at: notifyAt },
        });
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch (err) {
    console.error('Notification sync error:', err);
  }
}
