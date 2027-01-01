# Features

This document describes every major feature currently implemented in Miora.

## 1. Daily Budget Engine (Dynamic Recalculation)

Implemented in [src/lib/budget.ts](../src/lib/budget.ts).

### Two Automatic Budgeting Modes

| Condition | Mode | Formula |
|---|---|---|
| `monthly_amount === 0` | **Balance Mode** | `safeToSpend = max(0, currentBalance − protectedMoney − committedMoney)` |
| `monthly_amount > 0` & salary credited | **Income Mode** | `safeToSpend = monthlyTotal + rolloverAmount − protectedMoney − committedMoney − spent` |
| `monthly_amount > 0` & before `salary_day` | **Pre-Salary Mode** | Uses `currentBalance` spread across `daysUntilSalary` until payday |

- **Why:** If you have no salary yet (e.g., living off savings/allowance in January), set `monthly_amount` to `0` so Miora budgets from your liquid balance. Once your monthly salary starts (e.g., ₹40,000 in February), Miora switches to **Income Mode** so accumulated savings sitting in your bank account never inflate your daily cap.
- **Overspend recalculation:** If today's spending exceeds `todayDailyBudget`, Miora immediately shows the overspent delta and the **new recalculated daily cap starting tomorrow** (`tomorrowDailyBudget`).
- **Split-bill accuracy:** Uses `user_share` (not the gross bill) when calculating personal spending and balances.

## 2. Accounts & Balance Breakdown

Implemented in [src/lib/accounts.ts](../src/lib/accounts.ts), [Onboarding.tsx](../src/screens/Onboarding.tsx), [Dashboard.tsx](../src/screens/Dashboard.tsx), and [ProfileScreen.tsx](../src/screens/ProfileScreen.tsx).

- **Cash in hand:** Updates on `cash` transactions.
- **Bank & UPI:** Single combined bucket (UPI deducts from bank). Supports **multiple named bank accounts** (`bank_accounts`) during onboarding.
- **App Wallets & Wallet-UPI:** Presets for **FamPay**, **Paytm Wallet**, **Amazon Pay**, **PhonePe Wallet**, plus **+ Custom Wallet** for any app/wallet worldwide. Each wallet can carry its own ISO currency code.
- **Credit Card:** Tracks `limit`, `capPercent` (default **30%** safe utilization cap), `used`, `% used`, visual safe-cap marker bar, and expandable **"Where spent"** breakdown (by category + recent card transactions).

## 3. Primary + Secondary Currency System

- **Onboarding:** Choose a **Primary currency** (single-select) and optionally toggle **Secondary currencies** ON. A pop-up asks how many secondary currencies you want (default `1`), then creates **one identical separate balance screen per selected secondary currency**.
- **Strict isolation:** `budget.ts` and `accounts.ts` never add different currencies together (e.g., `INR + NPR + USD`).
- **Dashboard:** Debit/credit card hero displays **only the primary currency**; secondary currencies sit in a **collapsed-by-default** card below primary accounts.
- **QuickSpend:** When secondary currencies are configured, a toggle bar (`INR (Primary)` | `NPR` | `USD`...) lets you switch the transaction currency in one tap (defaulting to primary).
- **Emergency Fund currency choice:** During onboarding with secondary currencies enabled, asks whether your emergency fund should be in **Primary**, a **Secondary** currency, or **Multiple** currencies. Monthly savings and categories stay in the primary currency.
- **Profile management:** Edit Financial Model includes a **Secondary Currencies** toggle + count stepper modal to add/remove/edit secondary accounts anytime.

## 4. QuickSpend (Manual Logging)

Implemented in [src/components/QuickSpend.tsx](../src/components/QuickSpend.tsx).

- Modes: **Expense**, **Income**, **Split**, **Lend / Borrow**.
- Payment methods: **UPI / Bank**, **Cash**, **Wallet**, **Credit Card**.
- Optional **Mood / impulse purchase** flag (`is_mood_purchase`).
- **Live impact preview:** Shows remaining amount left today—or the recalculated `/day` cap for remaining days—before saving.
- **Credit Card preview:** Shows `% used` change and warns if a purchase crosses the 30% safe cap or total limit.

## 5. Streaks, Bad Decisions Fund & 11 PM Nightly Report

- **Streaks:** Count consecutive days staying under the daily budget starting **only on or after `profile.created_at`** (new accounts start at `0`, never pre-signup days).
- **Bad Decisions Fund:** Cumulative daily overspend for the current month + count of mood purchases.
- **11 PM Nightly Behavior Report:**
  - Real daily repeating local notification via `expo-notifications` (default `23:00` / 11 PM; configurable in **Profile → Notifications** to `9 PM`, `10 PM`, `11 PM`, or `12 AM`).
  - Zero-spend check-in copy: `"Psst... still keeping secrets? 😏"` — nudges you to log or keep your streak alive.
  - In-app report card ([NightlyReportModal.tsx](../src/components/NightlyReportModal.tsx)) showing spent vs. cap, delta, recalculated tomorrow cap, top leak, mood purchases, and category breakdown.

## 6. Rule-Based Smart Nudges

Implemented in [src/lib/nudges.ts](../src/lib/nudges.ts) (100% offline, deterministic — zero LLM latency/cost):
- Overspend + dynamic recalculation alert
- Repeated-merchant habit detection (3+ days or 4+ txns in 7 days)
- 7-day mood/impulse purchase total
- Daily spend spike (> 1.3× recent daily average)
- Category over monthly budget limit
- Streak reinforcement (3+ consecutive days under budget)

## 7. Profile Customization & Safe Account Deletion

- **Avatars ([Avatar.tsx](../src/components/ui/Avatar.tsx)):**
  - Upload a photo to **Cloudinary** (unsigned preset, face-centered `c_thumb,g_face,h_256,w_256/f_auto/q_auto`).
  - Pick from **14 gaming/character icons** (`Gamer`, `Knight`, `Royal`, `Blaze`, `Rocket`, `Ghost`, `Bolt`, `Guard`, `Magic`, `Champ`, `Sniper`, `Rogue`, `Star`, `Gem`).
  - Or use colored **initials**.
- **Slide-to-Delete ([SlideToConfirm.tsx](../src/components/SlideToConfirm.tsx)):**
  - Requires typing `DELETE` first.
  - Releasing before 92% of the track springs back and **cancels** deletion.
  - Verifies recent sign-in (`lastSignInTime`) **before** wiping Firestore, then permanently deletes the Auth account via `deleteUser(user)` (never silently signs out on error).
