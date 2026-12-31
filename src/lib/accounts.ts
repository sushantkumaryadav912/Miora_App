import type { Category, Profile, Transaction, WalletAccount } from '@/types';
import { getPersonalAmount } from './budget';

export type WalletBalanceSummary = WalletAccount & {
  currency: string;
  openingBalance: number;
  currentBalance: number;
  isForeignCurrency: boolean;
};

export type CreditCardCategoryItem = {
  id: string;
  name: string;
  color: string;
  amount: number;
  percentage: number;
};

export type CreditCardSummary = {
  limit: number;
  capPercent: number;
  safeCapAmount: number;
  used: number;
  percentUsed: number;
  remainingTotal: number;
  remainingSafe: number;
  isOverSafeCap: boolean;
  isOverLimit: boolean;
  categoryBreakdown: CreditCardCategoryItem[];
  recentTxns: Transaction[];
};

export type AccountBalancesSummary = {
  cash: number;
  bankUpi: number;
  bankAccounts: { id: string; name: string; balance: number }[];
  wallets: WalletBalanceSummary[];
  totalWallets: number;
  totalLiquid: number;
  creditCard: CreditCardSummary;
  hasBreakdownConfigured: boolean;
};

export function calculateAccountBalances(
  profile: Profile,
  transactions: Transaction[],
  categories: Category[] = []
): AccountBalancesSummary {
  const hasExplicitCash = typeof profile.cash_balance === 'number';
  const hasExplicitBankUpi = typeof profile.bank_upi_balance === 'number';
  const hasBreakdownConfigured =
    hasExplicitCash ||
    hasExplicitBankUpi ||
    (profile.wallet_balances?.length ?? 0) > 0 ||
    (profile.credit_card_limit ?? 0) > 0;

  // Backwards compatibility: fall back to current_balance as bank/UPI if not split yet
  const openingCash = profile.cash_balance ?? 0;
  const bankAccounts = profile.bank_accounts ?? [];
  const hasMultipleBanks = bankAccounts.length > 0;
  const openingBankUpi = hasMultipleBanks
    ? bankAccounts.reduce((s, b) => s + (b.balance || 0), 0)
    : hasExplicitBankUpi
    ? profile.bank_upi_balance ?? 0
    : hasExplicitCash
    ? 0
    : profile.current_balance ?? 0;

  let cash = openingCash;
  let bankUpi = openingBankUpi;

  const walletMap = new Map<string, WalletBalanceSummary>();
  (profile.wallet_balances ?? []).forEach((w) => {
    const walletCurrency = w.currency || profile.currency;
    walletMap.set(w.id, {
      ...w,
      currency: walletCurrency,
      openingBalance: w.balance || 0,
      currentBalance: w.balance || 0,
      isForeignCurrency: walletCurrency !== profile.currency,
    });
  });

  const creditLimit = Math.max(0, profile.credit_card_limit ?? 0);
  const capPercent = Math.min(100, Math.max(1, profile.credit_card_cap_percent ?? 30));
  const safeCapAmount = (creditLimit * capPercent) / 100;
  let creditUsed = Math.max(0, profile.credit_card_used ?? 0);

  const cardExpenses: Transaction[] = [];

  transactions.forEach((t) => {
    const txnCurrency = t.currency || profile.currency;
    const method = t.payment_method ?? 'other';
    const isIncome = t.type === 'income';
    const isExpense = t.type === 'expense';
    const amt = isExpense ? getPersonalAmount(t) : t.amount || 0;

    // Only apply primary-currency transactions to Cash / Bank & UPI / Credit Card
    if (method === 'cash') {
      if (txnCurrency === profile.currency) {
        cash += isIncome ? amt : isExpense ? -amt : 0;
      }
    } else if (method === 'upi' || method === 'bank') {
      if (txnCurrency === profile.currency) {
        bankUpi += isIncome ? amt : isExpense ? -amt : 0;
      }
    } else if (method === 'wallet') {
      let target: WalletBalanceSummary | undefined;
      if (t.wallet_id && walletMap.has(t.wallet_id)) {
        target = walletMap.get(t.wallet_id);
      } else if (t.wallet_name) {
        const lower = t.wallet_name.trim().toLowerCase();
        target = Array.from(walletMap.values()).find(
          (w) => w.name.trim().toLowerCase() === lower
        );
      } else if (walletMap.size === 1) {
        target = Array.from(walletMap.values())[0];
      }
      if (target && txnCurrency === target.currency) {
        target.currentBalance += isIncome ? amt : isExpense ? -amt : 0;
      }
    } else if (method === 'card') {
      if (txnCurrency === profile.currency) {
        if (isExpense) {
          creditUsed += amt;
          cardExpenses.push(t);
        } else if (isIncome) {
          creditUsed = Math.max(0, creditUsed - amt);
        }
      }
    }
  });

  const wallets = Array.from(walletMap.values());
  // Only sum primary-currency wallets into totalLiquid so mixed currencies are never naively added
  const totalWallets = wallets
    .filter((w) => !w.isForeignCurrency)
    .reduce((sum, w) => sum + w.currentBalance, 0);
  const totalLiquid = cash + bankUpi + totalWallets;

  const catLookup = new Map(categories.map((c) => [c.id, c]));
  const cardCatMap = new Map<string, { id: string; name: string; color: string; amount: number }>();

  cardExpenses.forEach((t) => {
    const cat = t.category_id ? catLookup.get(t.category_id) : undefined;
    const key = cat ? cat.id : 'uncategorized';
    const entry = cardCatMap.get(key) ?? {
      id: key,
      name: cat ? cat.name : 'Other',
      color: cat ? cat.color : '#8E8E93',
      amount: 0,
    };
    entry.amount += getPersonalAmount(t);
    cardCatMap.set(key, entry);
  });

  const totalCardSpentFromTxns = cardExpenses.reduce((sum, t) => sum + getPersonalAmount(t), 0);
  const categoryBreakdown: CreditCardCategoryItem[] = Array.from(cardCatMap.values())
    .map((item) => ({
      ...item,
      percentage: totalCardSpentFromTxns > 0 ? Math.round((item.amount / totalCardSpentFromTxns) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const recentTxns = [...cardExpenses]
    .sort((a, b) => (b.date > a.date ? 1 : -1))
    .slice(0, 5);

  const percentUsed = creditLimit > 0 ? (creditUsed / creditLimit) * 100 : 0;

  return {
    cash,
    bankUpi,
    bankAccounts,
    wallets,
    totalWallets,
    totalLiquid,
    creditCard: {
      limit: creditLimit,
      capPercent,
      safeCapAmount,
      used: creditUsed,
      percentUsed,
      remainingTotal: Math.max(0, creditLimit - creditUsed),
      remainingSafe: safeCapAmount - creditUsed,
      isOverSafeCap: creditLimit > 0 && creditUsed > safeCapAmount + 0.01,
      isOverLimit: creditLimit > 0 && creditUsed > creditLimit + 0.01,
      categoryBreakdown,
      recentTxns,
    },
    hasBreakdownConfigured,
  };
}

export type SecondaryCurrencySummary = {
  currency: string;
  cash: number;
  bankUpi: number;
  wallets: WalletBalanceSummary[];
  totalLiquid: number;
  creditLimit: number;
  creditCapPercent: number;
  creditUsed: number;
  creditPercentUsed: number;
  monthlyIncome: number;
  spentTotal: number;
  incomeTotal: number;
};

/**
 * Computes completely isolated account balances for a single secondary currency.
 */
export function calculateSecondaryCurrencyBalances(
  profile: Profile,
  currencyCode: string,
  transactions: Transaction[]
): SecondaryCurrencySummary {
  const cfg = profile.secondary_accounts?.[currencyCode];
  let cash = cfg?.cash_balance ?? 0;
  let bankUpi = cfg?.bank_upi_balance ?? 0;
  let creditUsed = cfg?.credit_card_used ?? 0;
  const creditLimit = Math.max(0, cfg?.credit_card_limit ?? 0);
  const creditCapPercent = Math.min(100, Math.max(1, cfg?.credit_card_cap_percent ?? 30));

  const walletMap = new Map<string, WalletBalanceSummary>();
  (cfg?.wallet_balances ?? []).forEach((w) => {
    walletMap.set(w.id, {
      ...w,
      currency: currencyCode,
      openingBalance: w.balance || 0,
      currentBalance: w.balance || 0,
      isForeignCurrency: true,
    });
  });

  let spentTotal = 0;
  let incomeTotal = 0;

  transactions.forEach((t) => {
    if ((t.currency || profile.currency) !== currencyCode) return;
    const isIncome = t.type === 'income';
    const isExpense = t.type === 'expense';
    const amt = isExpense ? getPersonalAmount(t) : t.amount || 0;
    const method = t.payment_method ?? 'other';

    if (isExpense) spentTotal += amt;
    if (isIncome) incomeTotal += amt;

    if (method === 'cash') {
      cash += isIncome ? amt : isExpense ? -amt : 0;
    } else if (method === 'upi' || method === 'bank') {
      bankUpi += isIncome ? amt : isExpense ? -amt : 0;
    } else if (method === 'wallet') {
      const target =
        (t.wallet_id && walletMap.get(t.wallet_id)) ||
        (walletMap.size === 1 ? Array.from(walletMap.values())[0] : undefined);
      if (target) {
        target.currentBalance += isIncome ? amt : isExpense ? -amt : 0;
      }
    } else if (method === 'card') {
      if (isExpense) creditUsed += amt;
      if (isIncome) creditUsed = Math.max(0, creditUsed - amt);
    }
  });

  const wallets = Array.from(walletMap.values());
  const totalWallets = wallets.reduce((s, w) => s + w.currentBalance, 0);
  const totalLiquid = cash + bankUpi + totalWallets;
  const creditPercentUsed = creditLimit > 0 ? (creditUsed / creditLimit) * 100 : 0;

  return {
    currency: currencyCode,
    cash,
    bankUpi,
    wallets,
    totalLiquid,
    creditLimit,
    creditCapPercent,
    creditUsed,
    creditPercentUsed,
    monthlyIncome: cfg?.monthly_amount ?? 0,
    spentTotal,
    incomeTotal,
  };
}
