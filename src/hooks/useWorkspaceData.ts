import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, type ReactNode } from 'react';
import { onSnapshot, query, orderBy, limit, type QueryDocumentSnapshot, getDocs } from 'firebase/firestore';
import { userCollection } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import type { Transaction, Category, RecurringExpense, Goal, Debt } from '@/types';

function snapToDoc<T>(doc: QueryDocumentSnapshot): T {
  return { id: doc.id, ...(doc.data() as Omit<T, 'id'>) } as unknown as T;
}

type WorkspaceContextValue = {
  categories: Category[];
  transactions: Transaction[];
  recurring: RecurringExpense[];
  goals: Goal[];
  debts: Debt[];
  loading: boolean;
  refresh: () => Promise<void>;
  refreshTransactions: () => Promise<void>;
  refreshCategories: () => Promise<void>;
  refreshRecurring: () => Promise<void>;
  refreshGoals: () => Promise<void>;
  refreshDebts: () => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [rawCategories, setRawCategories] = useState<Category[]>([]);
  const [rawTransactions, setRawTransactions] = useState<Transaction[]>([]);
  const [rawRecurring, setRawRecurring] = useState<RecurringExpense[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);

  // Real-time Firestore subscriptions for instantaneous cross-screen sync
  useEffect(() => {
    if (!user) {
      setRawCategories([]);
      setRawTransactions([]);
      setRawRecurring([]);
      setGoals([]);
      setDebts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const uid = user.uid;

    let loadedCount = 0;
    const checkLoaded = () => {
      loadedCount++;
      if (loadedCount >= 5) {
        setLoading(false);
      }
    };

    // 1. Categories listener
    const unsubCats = onSnapshot(
      query(userCollection(uid, 'categories'), orderBy('sort_order')),
      (snap) => {
        const cats = snap.docs.map((d) => snapToDoc<Category>(d));
        setRawCategories(cats);
        checkLoaded();
      },
      (err) => {
        console.error('WorkspaceProvider categories listener error:', err);
        checkLoaded();
      }
    );

    // 2. Transactions listener (real-time updates on QuickSpend, add, edit, delete)
    const unsubTxns = onSnapshot(
      query(userCollection(uid, 'transactions'), orderBy('date', 'desc'), limit(500)),
      (snap) => {
        const txns = snap.docs.map((d) => snapToDoc<Transaction>(d));
        setRawTransactions(txns);
        checkLoaded();
      },
      (err) => {
        console.error('WorkspaceProvider transactions listener error:', err);
        checkLoaded();
      }
    );

    // 3. Recurring expenses / Loans listener
    const unsubRec = onSnapshot(
      query(userCollection(uid, 'recurring'), orderBy('next_due_date')),
      (snap) => {
        const rec = snap.docs.map((d) => snapToDoc<RecurringExpense>(d));
        setRawRecurring(rec);
        checkLoaded();
      },
      (err) => {
        console.error('WorkspaceProvider recurring listener error:', err);
        checkLoaded();
      }
    );

    // 4. Goals listener
    const unsubGoals = onSnapshot(
      query(userCollection(uid, 'goals'), orderBy('created_at')),
      (snap) => {
        const gList = snap.docs.map((d) => snapToDoc<Goal>(d));
        setGoals(gList);
        checkLoaded();
      },
      (err) => {
        console.error('WorkspaceProvider goals listener error:', err);
        checkLoaded();
      }
    );

    // 5. Debts & Dues listener (Friends & Family)
    const unsubDebts = onSnapshot(
      query(userCollection(uid, 'debts'), orderBy('created_at', 'desc')),
      (snap) => {
        const dList = snap.docs.map((d) => snapToDoc<Debt>(d));
        setDebts(dList);
        checkLoaded();
      },
      (err) => {
        console.error('WorkspaceProvider debts listener error:', err);
        checkLoaded();
      }
    );

    return () => {
      unsubCats();
      unsubTxns();
      unsubRec();
      unsubGoals();
      unsubDebts();
    };
  }, [user]);

  // Enrich transactions and recurring items with category objects
  const catMap = useMemo(() => {
    const map: Record<string, Category> = {};
    rawCategories.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [rawCategories]);

  const transactions = useMemo(() => {
    return rawTransactions.map((t) => {
      return {
        ...t,
        category: t.category_id ? catMap[t.category_id] ?? null : null,
      };
    });
  }, [rawTransactions, catMap]);

  const recurring = useMemo(() => {
    return rawRecurring.map((r) => {
      return {
        ...r,
        category: r.category_id ? catMap[r.category_id] ?? null : null,
      };
    });
  }, [rawRecurring, catMap]);

  const refresh = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    const [catsSnap, txnsSnap, recSnap, goalsSnap, debtsSnap] = await Promise.all([
      getDocs(query(userCollection(uid, 'categories'), orderBy('sort_order'))),
      getDocs(query(userCollection(uid, 'transactions'), orderBy('date', 'desc'), limit(500))),
      getDocs(query(userCollection(uid, 'recurring'), orderBy('next_due_date'))),
      getDocs(query(userCollection(uid, 'goals'), orderBy('created_at'))),
      getDocs(query(userCollection(uid, 'debts'), orderBy('created_at', 'desc'))),
    ]);
    setRawCategories(catsSnap.docs.map((d) => snapToDoc<Category>(d)));
    setRawTransactions(txnsSnap.docs.map((d) => snapToDoc<Transaction>(d)));
    setRawRecurring(recSnap.docs.map((d) => snapToDoc<RecurringExpense>(d)));
    setGoals(goalsSnap.docs.map((d) => snapToDoc<Goal>(d)));
    setDebts(debtsSnap.docs.map((d) => snapToDoc<Debt>(d)));
  }, [user]);

  const refreshTransactions = useCallback(async () => {
    if (!user) return;
    const snap = await getDocs(query(userCollection(user.uid, 'transactions'), orderBy('date', 'desc'), limit(500)));
    setRawTransactions(snap.docs.map((d) => snapToDoc<Transaction>(d)));
  }, [user]);

  const refreshCategories = useCallback(async () => {
    if (!user) return;
    const snap = await getDocs(query(userCollection(user.uid, 'categories'), orderBy('sort_order')));
    setRawCategories(snap.docs.map((d) => snapToDoc<Category>(d)));
  }, [user]);

  const refreshRecurring = useCallback(async () => {
    if (!user) return;
    const snap = await getDocs(query(userCollection(user.uid, 'recurring'), orderBy('next_due_date')));
    setRawRecurring(snap.docs.map((d) => snapToDoc<RecurringExpense>(d)));
  }, [user]);

  const refreshGoals = useCallback(async () => {
    if (!user) return;
    const snap = await getDocs(query(userCollection(user.uid, 'goals'), orderBy('created_at')));
    setGoals(snap.docs.map((d) => snapToDoc<Goal>(d)));
  }, [user]);

  const refreshDebts = useCallback(async () => {
    if (!user) return;
    const snap = await getDocs(query(userCollection(user.uid, 'debts'), orderBy('created_at', 'desc')));
    setDebts(snap.docs.map((d) => snapToDoc<Debt>(d)));
  }, [user]);

  const value = useMemo(
    () => ({
      categories: rawCategories,
      transactions,
      recurring,
      goals,
      debts,
      loading,
      refresh,
      refreshTransactions,
      refreshCategories,
      refreshRecurring,
      refreshGoals,
      refreshDebts,
    }),
    [rawCategories, transactions, recurring, goals, debts, loading, refresh, refreshTransactions, refreshCategories, refreshRecurring, refreshGoals, refreshDebts]
  );

  return React.createElement(WorkspaceContext.Provider, { value }, children);
}

export function useWorkspaceData() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspaceData must be used within a WorkspaceProvider');
  }
  return ctx;
}
