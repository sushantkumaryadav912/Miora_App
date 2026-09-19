/*
# Miora — Core Schema

Creates the foundational tables for the Miora personal finance SaaS.

1. New Tables
- `profiles` — user display name, currency, onboarding status
- `workspaces` — personal (V1) or shared (future) financial workspace
- `workspace_members` — links users to workspaces
- `categories` — user-defined budget categories with icon, color, budget limit
- `transactions` — expense/income/transfer records with merchant, amount, source, sync status
- `recurring_expenses` — recurring commitments (subscriptions, bills, etc.)
- `goals` — savings goals with target and current amounts

2. Relationships
- profiles.id references auth.users(id)
- workspaces.owner_id references auth.users(id)
- workspace_members links users to workspaces
- categories, transactions, recurring_expenses, goals all reference workspace_id

3. Security
- RLS enabled on every table
- Owner-scoped policies: users can only access data in workspaces they belong to
- workspace_members used as membership check for child tables
*/

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  photo_url text,
  currency text NOT NULL DEFAULT 'USD',
  monthly_amount numeric NOT NULL DEFAULT 0,
  savings_amount numeric NOT NULL DEFAULT 0,
  emergency_target numeric NOT NULL DEFAULT 0,
  emergency_current numeric NOT NULL DEFAULT 0,
  emergency_monthly numeric NOT NULL DEFAULT 0,
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Workspaces table
CREATE TABLE IF NOT EXISTS workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Personal',
  type text NOT NULL DEFAULT 'personal' CHECK (type IN ('personal', 'shared')),
  default_currency text NOT NULL DEFAULT 'USD',
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Workspace members
CREATE TABLE IF NOT EXISTS workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, user_id)
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  icon text NOT NULL DEFAULT 'circle',
  color text NOT NULL DEFAULT '#64748b',
  budget_limit numeric NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Transactions
CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  type text NOT NULL DEFAULT 'expense' CHECK (type IN ('expense', 'income', 'transfer')),
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  merchant text,
  description text,
  date timestamptz NOT NULL DEFAULT now(),
  payment_method text CHECK (payment_method IN ('cash', 'upi', 'card', 'bank', 'other')),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'voice', 'widget', 'upi_screenshot', 'receipt')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Recurring expenses
CREATE TABLE IF NOT EXISTS recurring_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  frequency text NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  next_due_date date NOT NULL DEFAULT CURRENT_DATE,
  is_paused boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Goals
CREATE TABLE IF NOT EXISTS goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  target_amount numeric NOT NULL DEFAULT 0,
  current_amount numeric NOT NULL DEFAULT 0,
  target_date date,
  monthly_contribution numeric NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '#0ea5e9',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_transactions_workspace_date ON transactions(workspace_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_workspace_category ON transactions(workspace_id, category_id);
CREATE INDEX IF NOT EXISTS idx_categories_workspace ON categories(workspace_id);
CREATE INDEX IF NOT EXISTS idx_recurring_workspace ON recurring_expenses(workspace_id);
CREATE INDEX IF NOT EXISTS idx_goals_workspace ON goals(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON workspace_members(user_id);

-- ============ RLS ============

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE recurring_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;

-- Profiles: user can only access their own profile
DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "delete_own_profile" ON profiles;
CREATE POLICY "delete_own_profile" ON profiles FOR DELETE
  TO authenticated USING (auth.uid() = id);

-- Workspaces: user can access workspaces they are a member of
DROP POLICY IF EXISTS "select_member_workspaces" ON workspaces;
CREATE POLICY "select_member_workspaces" ON workspaces FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = workspaces.id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_own_workspaces" ON workspaces;
CREATE POLICY "insert_own_workspaces" ON workspaces FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "update_own_workspaces" ON workspaces;
CREATE POLICY "update_own_workspaces" ON workspaces FOR UPDATE
  TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "delete_own_workspaces" ON workspaces;
CREATE POLICY "delete_own_workspaces" ON workspaces FOR DELETE
  TO authenticated USING (auth.uid() = owner_id);

-- Workspace members: user can see memberships in their workspaces, can insert self
DROP POLICY IF EXISTS "select_workspace_members" ON workspace_members;
CREATE POLICY "select_workspace_members" ON workspace_members FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_workspace_members" ON workspace_members;
CREATE POLICY "insert_workspace_members" ON workspace_members FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_workspace_members" ON workspace_members;
CREATE POLICY "delete_workspace_members" ON workspace_members FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- Categories: scoped through workspace membership
DROP POLICY IF EXISTS "select_member_categories" ON categories;
CREATE POLICY "select_member_categories" ON categories FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = categories.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_member_categories" ON categories;
CREATE POLICY "insert_member_categories" ON categories FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = categories.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_member_categories" ON categories;
CREATE POLICY "update_member_categories" ON categories FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = categories.workspace_id AND workspace_members.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = categories.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_member_categories" ON categories;
CREATE POLICY "delete_member_categories" ON categories FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = categories.workspace_id AND workspace_members.user_id = auth.uid())
  );

-- Transactions: scoped through workspace membership
DROP POLICY IF EXISTS "select_member_transactions" ON transactions;
CREATE POLICY "select_member_transactions" ON transactions FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = transactions.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_member_transactions" ON transactions;
CREATE POLICY "insert_member_transactions" ON transactions FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = transactions.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_member_transactions" ON transactions;
CREATE POLICY "update_member_transactions" ON transactions FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = transactions.workspace_id AND workspace_members.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = transactions.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_member_transactions" ON transactions;
CREATE POLICY "delete_member_transactions" ON transactions FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = transactions.workspace_id AND workspace_members.user_id = auth.uid())
  );

-- Recurring expenses: scoped through workspace membership
DROP POLICY IF EXISTS "select_member_recurring" ON recurring_expenses;
CREATE POLICY "select_member_recurring" ON recurring_expenses FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = recurring_expenses.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_member_recurring" ON recurring_expenses;
CREATE POLICY "insert_member_recurring" ON recurring_expenses FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = recurring_expenses.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_member_recurring" ON recurring_expenses;
CREATE POLICY "update_member_recurring" ON recurring_expenses FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = recurring_expenses.workspace_id AND workspace_members.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = recurring_expenses.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_member_recurring" ON recurring_expenses;
CREATE POLICY "delete_member_recurring" ON recurring_expenses FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = recurring_expenses.workspace_id AND workspace_members.user_id = auth.uid())
  );

-- Goals: scoped through workspace membership
DROP POLICY IF EXISTS "select_member_goals" ON goals;
CREATE POLICY "select_member_goals" ON goals FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = goals.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "insert_member_goals" ON goals;
CREATE POLICY "insert_member_goals" ON goals FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = goals.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_member_goals" ON goals;
CREATE POLICY "update_member_goals" ON goals FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = goals.workspace_id AND workspace_members.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = goals.workspace_id AND workspace_members.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_member_goals" ON goals;
CREATE POLICY "delete_member_goals" ON goals FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = goals.workspace_id AND workspace_members.user_id = auth.uid())
  );

-- Auto-create profile + personal workspace on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  ws_id uuid;
BEGIN
  INSERT INTO profiles (id, display_name, email, currency)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', 'New User'), NEW.email, 'USD')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO workspaces (name, type, default_currency, owner_id)
  VALUES ('Personal', 'personal', 'USD', NEW.id)
  RETURNING id INTO ws_id;

  INSERT INTO workspace_members (workspace_id, user_id, role)
  VALUES (ws_id, NEW.id, 'owner')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();