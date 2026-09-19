import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Transaction, Category, RecurringExpense, Goal, Workspace } from '@/types';

export function useWorkspaceData() {
  const { user, profile } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recurring, setRecurring] = useState<RecurringExpense[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data: wsMember } = await supabase
      .from('workspace_members')
      .select('workspace_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!wsMember) {
      setLoading(false);
      return;
    }

    const { data: ws } = await supabase
      .from('workspaces')
      .select('*')
      .eq('id', wsMember.workspace_id)
      .maybeSingle();

    if (!ws) {
      setLoading(false);
      return;
    }
    setWorkspace(ws as Workspace);

    const [cats, txns, rec, gls] = await Promise.all([
      supabase.from('categories').select('*').eq('workspace_id', ws.id).order('sort_order'),
      supabase.from('transactions').select('*, category:categories(*)').eq('workspace_id', ws.id).order('date', { ascending: false }).limit(500),
      supabase.from('recurring_expenses').select('*, category:categories(*)').eq('workspace_id', ws.id).order('next_due_date'),
      supabase.from('goals').select('*').eq('workspace_id', ws.id).order('created_at'),
    ]);

    setCategories((cats.data as Category[]) ?? []);
    setTransactions((txns.data as Transaction[]) ?? []);
    setRecurring((rec.data as RecurringExpense[]) ?? []);
    setGoals((gls.data as Goal[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll, profile?.onboarding_completed]);

  const refreshTransactions = useCallback(async () => {
    if (!workspace) return;
    const { data } = await supabase
      .from('transactions')
      .select('*, category:categories(*)')
      .eq('workspace_id', workspace.id)
      .order('date', { ascending: false })
      .limit(500);
    setTransactions((data as Transaction[]) ?? []);
  }, [workspace]);

  const refreshCategories = useCallback(async () => {
    if (!workspace) return;
    const { data } = await supabase
      .from('categories')
      .select('*')
      .eq('workspace_id', workspace.id)
      .order('sort_order');
    setCategories((data as Category[]) ?? []);
  }, [workspace]);

  const refreshRecurring = useCallback(async () => {
    if (!workspace) return;
    const { data } = await supabase
      .from('recurring_expenses')
      .select('*, category:categories(*)')
      .eq('workspace_id', workspace.id)
      .order('next_due_date');
    setRecurring((data as RecurringExpense[]) ?? []);
  }, [workspace]);

  const refreshGoals = useCallback(async () => {
    if (!workspace) return;
    const { data } = await supabase
      .from('goals')
      .select('*')
      .eq('workspace_id', workspace.id)
      .order('created_at');
    setGoals((data as Goal[]) ?? []);
  }, [workspace]);

  return {
    workspace,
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
