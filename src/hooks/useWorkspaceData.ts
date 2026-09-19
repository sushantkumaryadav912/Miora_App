import { useCallback, useEffect, useState } from 'react';
import { getDocs, query, orderBy, limit, type QueryDocumentSnapshot } from 'firebase/firestore';
import { userCollection } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import type { Transaction, Category, RecurringExpense, Goal } from '@/types';

/** Helper — converts a Firestore DocumentSnapshot to a typed object with an id field */
function snapToDoc<T>(doc: QueryDocumentSnapshot): T {
  return { id: doc.id, ...(doc.data() as Omit<T, 'id'>) } as unknown as T;
}

export function useWorkspaceData() {
  const { user, profile } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recurring, setRecurring] = useState<RecurringExpense[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      const uid = user.uid;

      const [catsSnap, txnsSnap, recSnap, goalsSnap] = await Promise.all([
        getDocs(query(userCollection(uid, 'categories'), orderBy('sort_order'))),
        getDocs(query(userCollection(uid, 'transactions'), orderBy('date', 'desc'), limit(500))),
        getDocs(query(userCollection(uid, 'recurring'), orderBy('next_due_date'))),
        getDocs(query(userCollection(uid, 'goals'), orderBy('created_at'))),
      ]);

      const cats: Category[] = catsSnap.docs.map((d) => snapToDoc<Category>(d));

      // Enrich transactions with category data
      const catMap: Record<string, Category> = {};
      cats.forEach((c) => { catMap[c.id] = c; });

      const txns: Transaction[] = txnsSnap.docs.map((d) => {
        const t = snapToDoc<Transaction>(d);
        if (t.category_id) t.category = catMap[t.category_id] ?? null;
        return t;
      });

      const recItems: RecurringExpense[] = recSnap.docs.map((d) => {
        const r = snapToDoc<RecurringExpense>(d);
        if (r.category_id) r.category = catMap[r.category_id] ?? null;
        return r;
      });

      const goalItems: Goal[] = goalsSnap.docs.map((d) => snapToDoc<Goal>(d));

      setCategories(cats);
      setTransactions(txns);
      setRecurring(recItems);
      setGoals(goalItems);
    } catch (err) {
      console.error('useWorkspaceData: loadAll error', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll, profile?.onboarding_completed]);

  const refreshTransactions = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    const catsSnap = await getDocs(userCollection(uid, 'categories'));
    const cats: Category[] = catsSnap.docs.map((d) => snapToDoc<Category>(d));
    const catMap: Record<string, Category> = {};
    cats.forEach((c) => { catMap[c.id] = c; });

    const snap = await getDocs(query(userCollection(uid, 'transactions'), orderBy('date', 'desc'), limit(500)));
    const txns: Transaction[] = snap.docs.map((d) => {
      const t = snapToDoc<Transaction>(d);
      if (t.category_id) t.category = catMap[t.category_id] ?? null;
      return t;
    });
    setTransactions(txns);
  }, [user]);

  const refreshCategories = useCallback(async () => {
    if (!user) return;
    const snap = await getDocs(query(userCollection(user.uid, 'categories'), orderBy('sort_order')));
    setCategories(snap.docs.map((d) => snapToDoc<Category>(d)));
  }, [user]);

  const refreshRecurring = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    const catsSnap = await getDocs(userCollection(uid, 'categories'));
    const cats: Category[] = catsSnap.docs.map((d) => snapToDoc<Category>(d));
    const catMap: Record<string, Category> = {};
    cats.forEach((c) => { catMap[c.id] = c; });

    const snap = await getDocs(query(userCollection(uid, 'recurring'), orderBy('next_due_date')));
    const recItems: RecurringExpense[] = snap.docs.map((d) => {
      const r = snapToDoc<RecurringExpense>(d);
      if (r.category_id) r.category = catMap[r.category_id] ?? null;
      return r;
    });
    setRecurring(recItems);
  }, [user]);

  const refreshGoals = useCallback(async () => {
    if (!user) return;
    const snap = await getDocs(query(userCollection(user.uid, 'goals'), orderBy('created_at')));
    setGoals(snap.docs.map((d) => snapToDoc<Goal>(d)));
  }, [user]);

  return {
    categories,
    transactions,
    recurring,
    goals,
    loading,
    refresh: loadAll,
    refreshTransactions,
    refreshCategories,
    refreshRecurring,
    refreshGoals,
  };
}
