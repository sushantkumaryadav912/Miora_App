# Data Model

All user data lives in **Cloud Firestore** under `users/{uid}` and its child subcollections. TypeScript definitions live in [src/types/index.ts](../src/types/index.ts).

## Firestore Hierarchy

```text
users/{uid}                           # Profile document
├── categories/{categoryId}           # Spending categories & monthly limits
├── transactions/{transactionId}      # Expenses, income, splits, transfers
├── recurring/{recurringId}           # Bills, subscriptions, EMI loans
├── goals/{goalId}                    # Savings goals
├── debts/{debtId}                    # Peer lent / borrowed records
└── support_tickets/{ticketId}        # In-app help & support submissions
```

## Profile (`users/{uid}`)

Key fields:

| Field | Type | Notes |
|---|---|---|
| `display_name` | `string` | User's display name |
| `email` | `string` | Account email |
| `photo_url` | `string \| null` | Encoded as `#hex` (initials), `icon:<key>:<hex>` (gaming icon), or `https://res.cloudinary.com/...` (photo) |
| `currency` | `string` | Primary ISO currency code (e.g. `INR`, `USD`, `EUR`) |
| `secondary_currencies` | `string[]?` | Optional extra ISO currency codes (e.g. `['NPR', 'USD']`) |
| `secondary_accounts` | `Record<string, CurrencyAccountConfig>?` | Isolated account configs per secondary currency |
| `current_balance` | `number?` | Opening total liquid balance in primary currency (`cash + bank/UPI + primary wallets`) |
| `cash_balance` | `number?` | Opening physical cash balance |
| `bank_upi_balance` | `number?` | Opening combined Bank & UPI balance |
| `bank_accounts` | `BankAccount[]?` | Optional named multiple bank/UPI accounts (`{ id, name, balance }`) |
| `wallet_balances` | `WalletAccount[]?` | Optional app wallets (`{ id, name, balance, currency? }`) |
| `credit_card_limit` | `number?` | Total credit card limit |
| `credit_card_cap_percent` | `number?` | Safe utilization cap percent (default `30`) |
| `credit_card_used` | `number?` | Opening credit card balance already used |
| `monthly_amount` | `number` | Monthly salary/income (`0` activates **Balance Mode**) |
| `salary_day` | `number?` | Day of month salary is credited (`1–31`) |
| `savings_amount` | `number` | Protected monthly savings (primary currency) |
| `emergency_target` | `number` | Primary currency emergency target |
| `emergency_monthly` | `number` | Primary currency monthly emergency contribution |
| `emergency_currencies` | `string[]?` | Currencies chosen for emergency fund |
| `emergency_targets` | `Record<string, { target: number; monthly: number }>?` | Per-currency emergency targets |
| `rollover_enabled` | `boolean?` | Enables unspent surplus rollover |
| `initial_rollover_amount` | `number?` | First-month rollover seed |
| `rollover_seed_set` | `boolean?` | True once seed is confirmed |
| `nightly_report_enabled` | `boolean?` | Enables 11 PM report notification |
| `nightly_report_hour` | `number?` | Notification hour `0–23` (default `23`) |
| `streak_count` | `number?` | Persisted streak field |
| `last_check_in_date` | `string?` | Local `YYYY-MM-DD` of last check-in |
| `onboarding_completed` | `boolean` | Gates access to main app shell |

## Transaction (`users/{uid}/transactions/{id}`)

| Field | Type | Notes |
|---|---|---|
| `user_id` | `string` | Owner Firebase UID (immutable in rules) |
| `amount` | `number` | Non-negative transaction amount |
| `currency` | `string` | ISO code (`INR`, `NPR`, `USD`, etc.) |
| `type` | `'expense' \| 'income' \| 'transfer'` | Movement type |
| `category_id` | `string \| null` | Optional reference to `categories/{id}` |
| `merchant` / `description` | `string \| null` | Merchant or source label |
| `date` | `string` | ISO timestamp |
| `payment_method` | `'cash' \| 'upi' \| 'card' \| 'bank' \| 'wallet' \| 'other' \| null` | Optional |
| `wallet_id` / `wallet_name` | `string \| null` | Set when `payment_method === 'wallet'` |
| `source` | `'manual' \| 'voice' \| 'widget' \| 'upi_screenshot' \| 'receipt'` | Origin |
| `is_split` / `user_share` / `split_shares` | optional | Tracks personal net expense on shared bills |
| `is_mood_purchase` | `boolean?` | Manual impulse-buy flag |

## Avatar Encoding (`photo_url`)

| Kind | Format | Example |
|---|---|---|
| Initials | `#RRGGBB` | `#007AFF` |
| Gaming / Character Icon | `icon:<key>:<#RRGGBB>` | `icon:crown:#5856D6` |
| Uploaded Photo | `https://res.cloudinary.com/...` | `.../image/upload/c_thumb,g_face,h_256,w_256/f_auto/q_auto/v.../avatar-...` |

> Cleartext `http://` URLs are rejected by [Avatar.tsx](../src/components/ui/Avatar.tsx).
