import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useSettings } from './use-settings';
import { advancePayment, splitShare, toISODate, toMonthly } from '@/lib/format';
import { convert } from '@/lib/rates';
import { ensurePermissions, syncReminders } from '@/lib/notifications';
import { maybeAskForReview } from '@/lib/review';
import {
  loadCancellations,
  loadSubscriptions,
  saveCancellations,
  saveSubscriptions,
} from '@/lib/storage';
import { updateNextChargeWidget } from '@/widget/update';
import type { Cancellation, Subscription } from '@/lib/types';

export type SubscriptionInput = Omit<Subscription, 'id'>;

export type UndoInfo = { key: 'cancelled' | 'deleted'; name: string };

type Ctx = {
  subscriptions: Subscription[];
  cancellations: Cancellation[];
  loading: boolean;
  monthlySpend: number;
  yearlySpend: number;
  monthlySaved: number;
  add: (input: SubscriptionInput) => void;
  update: (id: string, patch: Partial<SubscriptionInput>) => void;
  remove: (id: string) => void;
  toggleUnused: (id: string) => void;
  markUsedToday: (id: string) => void;
  cancelAndSave: (id: string) => void;
  getById: (id: string) => Subscription | undefined;
  pendingUndo: UndoInfo | null;
  undo: () => void;
  dismissUndo: () => void;
  replaceAll: (subs: Subscription[], cancels: Cancellation[]) => void;
  clearHistory: () => void;
};

const SubscriptionContext = createContext<Ctx | null>(null);

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { currency: base } = useSettings();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [cancellations, setCancellations] = useState<Cancellation[]>([]);
  const [loading, setLoading] = useState(true);
  const hydrated = useRef(false);

  const [pendingUndo, setPendingUndo] = useState<UndoInfo | null>(null);
  const undoPayload = useRef<{ sub: Subscription; index: number; cancellation?: boolean } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearUndo = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
    undoPayload.current = null;
    setPendingUndo(null);
  };

  const queueUndo = (info: UndoInfo, payload: { sub: Subscription; index: number; cancellation?: boolean }) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoPayload.current = payload;
    setPendingUndo(info);
    undoTimer.current = setTimeout(() => {
      undoTimer.current = null;
      undoPayload.current = null;
      setPendingUndo(null);
    }, 5000);
  };

  useEffect(() => {
    (async () => {
      const [subs, cancels] = await Promise.all([loadSubscriptions(), loadCancellations()]);
      const rolled = subs.map((s) => ({
        ...s,
        nextPayment: advancePayment(s.nextPayment, s.cycle),
      }));
      setSubscriptions(rolled);
      setCancellations(cancels);
      setLoading(false);
      hydrated.current = true;
      ensurePermissions().then(() => syncReminders(rolled, base));
    })();
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    saveSubscriptions(subscriptions);
    syncReminders(subscriptions, base);
  }, [subscriptions, base]);

  useEffect(() => {
    if (!hydrated.current) return;
    updateNextChargeWidget(subscriptions, base);
  }, [subscriptions, base]);

  useEffect(() => {
    if (!hydrated.current) return;
    saveCancellations(cancellations);
  }, [cancellations]);

  const api = useMemo<Ctx>(() => {
    const update: Ctx['update'] = (id, patch) =>
      setSubscriptions((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const next = { ...s, ...patch };
          if (typeof patch.price === 'number' && patch.price !== s.price) {
            next.priceHistory = [
              ...(s.priceHistory ?? []),
              { price: s.price, changedAt: toISODate(new Date()) },
            ].slice(-10);
          }
          return next;
        })
      );

    const monthlySpend = subscriptions.reduce(
      (sum, s) => sum + convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? base, base),
      0
    );

    return {
      subscriptions,
      cancellations,
      loading,
      monthlySpend,
      yearlySpend: monthlySpend * 12,
      monthlySaved: cancellations.reduce((sum, c) => sum + c.monthlySaved, 0),
      add: (input) =>
        setSubscriptions((prev) => [
          ...prev,
          { ...input, id: newId(), addedAt: input.addedAt ?? toISODate(new Date()) },
        ]),
      update,
      remove: (id) => {
        const index = subscriptions.findIndex((s) => s.id === id);
        const target = index >= 0 ? subscriptions[index] : undefined;
        if (target) queueUndo({ key: 'deleted', name: target.name }, { sub: target, index });
        setSubscriptions((prev) => prev.filter((s) => s.id !== id));
      },
      toggleUnused: (id) =>
        setSubscriptions((prev) =>
          prev.map((s) => (s.id === id ? { ...s, unused: !s.unused } : s))
        ),
      markUsedToday: (id) => update(id, { lastUsed: toISODate(new Date()), unused: false }),
      cancelAndSave: (id) => {
        const index = subscriptions.findIndex((s) => s.id === id);
        const target = index >= 0 ? subscriptions[index] : undefined;
        if (!target) return;
        queueUndo({ key: 'cancelled', name: target.name }, { sub: target, index, cancellation: true });
        setCancellations((cs) => [
          {
            id: target.id,
            name: target.name,
            monthlySaved: convert(
              toMonthly(splitShare(target.price, target.splitWith), target.cycle),
              target.currency ?? base,
              base
            ),
            cancelledAt: toISODate(new Date()),
          },
          ...cs,
        ]);
        setSubscriptions((prev) => prev.filter((s) => s.id !== id));
        maybeAskForReview();
      },
      getById: (id) => subscriptions.find((s) => s.id === id),
      pendingUndo,
      undo: () => {
        const p = undoPayload.current;
        if (!p) return;
        setSubscriptions((prev) => {
          const next = [...prev];
          next.splice(Math.min(p.index, next.length), 0, p.sub);
          return next;
        });
        if (p.cancellation) {
          setCancellations((cs) => {
            const i = cs.findIndex((c) => c.id === p.sub.id);
            if (i < 0) return cs;
            const next = [...cs];
            next.splice(i, 1);
            return next;
          });
        }
        clearUndo();
      },
      dismissUndo: clearUndo,
      replaceAll: (subs, cancels) => {
        clearUndo();
        setSubscriptions(subs);
        setCancellations(cancels);
      },
      clearHistory: () => {
        clearUndo();
        setCancellations([]);
      },
    };
  }, [subscriptions, cancellations, loading, pendingUndo, base]);

  return <SubscriptionContext.Provider value={api}>{children}</SubscriptionContext.Provider>;
}

export function useSubscriptions(): Ctx {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscriptions must be used within SubscriptionProvider');
  return ctx;
}
