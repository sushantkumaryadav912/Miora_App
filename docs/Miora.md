# Miora — Personal Money Management SaaS

## 1. Product Overview

Build a production-quality, mobile-first personal finance SaaS application called **Miora**.

Miora is not a traditional expense tracker. It is a **personal money-management workspace** designed around one core problem:

> Users receive a finite amount of money each month and need to know where it goes, what is already committed, how much remains available, and whether they can safely spend more.

The application should make expense recording extremely frictionless.

The user should be able to:

- Manually enter an expense.
- Record an expense from a home-screen widget.
- Use voice input such as: "Spent 250 on Amazon for a phone cable."
- Upload a screenshot of a Google Pay/UPI payment confirmation.
- Upload or photograph a physical/digital receipt or bill.
- Have OCR/data extraction identify the amount, merchant, date, payment method and other useful information.
- Automatically categorize the transaction.
- Confirm/edit the extracted information before saving.
- Continue using the app completely offline.
- Have locally created transactions synchronize automatically when internet connectivity returns.

The application must be designed as a **multi-user SaaS platform** from day one.

Every user has their own isolated financial workspace and configuration.

---

# 2. Brand

## Working product name

**Miora**

The architecture and UI should make the brand name easy to replace with **Wallo** later.

Suggested positioning:

> **Miora — Know where your money goes.**

Alternative tagline:

> **Your money. Simplified.**

The branding should feel:

- Modern
- Minimal
- Trustworthy
- Premium
- Friendly
- Global
- Suitable for India, North America, Europe and Asian markets
- Not overly "banking"
- Not overly corporate
- Not stereotypically Indian
- Not limited to UPI or INR

Do not put "AI" in the product name.

AI/OCR should be presented as capabilities of Miora.

---

# 3. Product Philosophy

The most important principle:

> **Recording an expense should take less than 3 seconds whenever possible.**

The user should not have to navigate through multiple screens every time they spend money.

The application should prioritize:

1. Speed
2. Clarity
3. Offline reliability
4. Accurate financial records
5. Simple budgeting
6. Low cognitive load
7. Privacy and security

Avoid unnecessary animations, excessive charts, complicated accounting terminology and bloated navigation.

---

# 4. Core Financial Model

Miora should support different types of users.

Examples:

### Student

Monthly allowance:

₹10,000

### Salaried user

Monthly income:

₹60,000

### Variable-income user

Income changes every month.

The user can select their preferred financial model during onboarding.

The initial implementation should focus on:

**Monthly allowance/budget management.**

---

# 5. Main Financial Concept

Every month has:

### Total Money

The total amount available for the month.

Example:

₹10,000

### Protected Money

Money reserved for:

- Savings
- Emergency fund
- Goals

Example:

₹3,000

### Committed Money

Money already expected to be spent:

- Subscriptions
- Recharge
- Bills
- Planned travel
- Recurring expenses

Example:

₹1,500

### Safe to Spend

The amount that can reasonably be spent without breaking the user's plan.

Example:

₹5,500

The dashboard should clearly distinguish these numbers.

---

# 6. Safe Daily Spending

Miora should calculate an optional dynamic daily spending allowance.

Example:

Remaining safe-to-spend:

₹5,500

Days remaining:

11

Safe daily spending:

₹500/day

If the user spends ₹750:

The app should update the calculation.

Do not tell the user what they should or should not buy.

Instead, provide factual information:

> You spent ₹750 today.
>
> Your remaining safe daily spending target is now ₹475/day.

This is an informational tool, not a financial advisor.

---

# 7. Multi-User SaaS Architecture

Miora must be designed as a multi-user SaaS application.

Every authenticated user receives an isolated workspace.

Conceptually:

```text
Miora
│
├── User A
│   └── Personal Workspace
│       ├── Budgets
│       ├── Transactions
│       ├── Categories
│       ├── Recurring Expenses
│       ├── Goals
│       └── Settings
│
├── User B
│   └── Personal Workspace
│
└── User C
    └── Personal Workspace
```

Do not hard-code the application around a single user.

The data architecture should support future shared workspaces/family budgets.

---

# 8. Future Workspace Architecture

The underlying architecture should eventually support:

```text
User
  ↓
Workspace
  ↓
Members
  ↓
Budgets
  ↓
Transactions
```

For V1, automatically create one personal workspace for each user.

Later, shared spaces can support:

- Couples
- Families
- Roommates
- Group trips

Do not implement shared workspaces in V1 unless required for the core application, but keep the architecture extensible.

---

# 9. Technology Stack

## Mobile

- React Native
- Expo
- TypeScript
- Expo Router

Use Expo as the application framework.

Do not assume Expo Go is sufficient for every native capability.

The production application should support **Expo Development Builds / EAS Build** where native functionality such as widgets or biometric integrations requires it.

## State Management

Use:

- Zustand

Keep application state modular.

## Local Database

Use:

- SQLite

The application must be offline-first.

SQLite is the local source of truth for transactional operations.

## Cloud Backend

Use Firebase:

- Firebase Authentication
- Cloud Firestore
- Firebase Storage
- Firebase Analytics
- Firebase Crashlytics where supported

Do not introduce a traditional Node.js/Express backend unless genuinely required.

> [!NOTE]
> **Active Backend Architecture**: Firebase/Firestore is the active backend for Miora. The Supabase schema in `supabase/migrations/` is not wired into the app and is retained strictly as an inactive reference for data modeling and security rules logic.
> **Active Backend Architecture**: Miora has completely switched to Firebase (Cloud Firestore, Firebase Authentication, Firebase Storage) as its sole cloud backend. No external or legacy database dependencies are wired into the app.
> **Backend Migration**: The project moved from Supabase to Firebase/Firestore as its cloud backend. Firestore Security Rules replace the former Postgres Row-Level Security (RLS) policies for server-side access control.

## Authentication

Firebase Authentication with:

- Google Sign-In
- Persistent authentication state
- Optional biometric app lock

## Security

Use:

- Firebase Security Rules
- Secure local storage for sensitive credentials/settings
- Device biometric authentication
- No plaintext sensitive credentials
- No financial data exposed publicly

## OCR / Document Processing

Support:

- UPI screenshot OCR
- Receipt OCR
- Bill OCR

The implementation can use a suitable OCR service/library compatible with Expo production builds.

Do not assume that every OCR capability works inside Expo Go.

The OCR pipeline should return structured transaction data.

## Notifications

Use Expo Notifications where appropriate.

---

# 10. Offline-First Architecture

Offline functionality is a core requirement.

The application must work without internet access for:

- Viewing previously synchronized data
- Creating transactions
- Editing transactions
- Viewing the current budget
- Viewing categories
- Viewing recent transactions
- Recording quick expenses

Architecture:

```text
User
 ↓
React Native UI
 ↓
Local SQLite Database
 ↓
Immediate UI Update
 ↓
Sync Queue
 ↓
Internet Available?
 ├── No → Keep queued locally
 └── Yes
      ↓
   Firestore
```

Never require an internet connection simply to record a transaction.

---

# 11. Transaction Synchronization

Every locally created transaction should have a synchronization state:

```text
pending
synced
failed
```

Example:

User records:

₹250 — Amazon

while offline.

Immediately display:

> Saved locally

When connectivity returns:

> Synced

If synchronization fails:

> Sync pending

The application must retry safely.

Avoid duplicate transactions.

Use unique transaction IDs generated locally.

Synchronization should be idempotent.

---

# 12. Authentication Flow

## First launch

Display splash screen.

Then determine:

1. Is the user authenticated?
2. Is the user onboarding complete?
3. Is app lock enabled?
4. Is biometric authentication required?

Flow:

```text
Splash
 ↓
Check local session
 ↓
Authenticated?
 ├── No → Login
 └── Yes
      ↓
   App lock enabled?
      ├── Yes → Biometric/PIN
      └── No
           ↓
       Onboarding complete?
           ├── No → Onboarding
           └── Yes → Dashboard
```

Do not force the user to sign in every time the application opens.

Firebase should maintain the authenticated session.

---

# 13. Biometric App Lock

Support device authentication using:

- Fingerprint
- Face authentication
- Device passcode fallback where appropriate

Flow:

```text
Open Miora
 ↓
Biometric prompt
 ↓
Successful
 ↓
Dashboard
```

If biometric authentication fails:

Allow the appropriate device authentication fallback.

The user should be able to enable/disable app lock in Settings.

Do not implement custom biometric storage.

Use the operating system's secure biometric APIs.

---

# 14. Splash Screen

The splash screen should be minimal and premium.

Display:

```text
Miora

Know where your money goes.
```

Use a simple Miora logo.

Animation:

- Logo fades/scales in subtly
- Background remains clean
- Avoid long loading animations

The splash screen should perform only lightweight initialization.

Do not block startup waiting for a cloud request.

Initialize:

- Local database
- Authentication state
- Local settings
- Sync status

Then route to the correct screen.

---

# 15. Authentication Screens

## Welcome

Display:

```text
Welcome to Miora

Know where your money goes.

[ Continue with Google ]

Already have an account?
```

Keep authentication extremely simple.

Future authentication options may include:

- Email/password
- Apple Sign-In
- Other OAuth providers

but Google should be supported initially.

---

# 16. Onboarding

After first login, create the user's personal workspace.

## Step 1 — Name

Ask:

> What should we call you?

Use the Google account name as the default.

Allow editing.

---

## Step 2 — Currency

Ask:

> What currency do you use?

Default based on locale but allow manual selection.

Initial support:

- INR
- USD
- EUR
- GBP
- CAD
- AUD
- SGD
- AED
- NPR

Architecture should support additional currencies later.

Do not hard-code INR into the application.

---

## Step 3 — Monthly Money

Ask:

> How much money do you normally have available each month?

Example:

```text
₹10,000
```

Allow:

- Monthly amount
- Variable amount
- Custom amount

---

## Step 4 — Budget Categories

Provide sensible defaults:

- Food
- Transport
- Shopping
- Bills
- Health
- Education
- Entertainment
- Savings
- Emergency
- Miscellaneous

Allow users to:

- Add
- Delete
- Rename
- Reorder
- Assign icons
- Assign colors

---

## Step 5 — Recurring Expenses

Ask:

> Do you have recurring expenses?

Examples:

- Mobile recharge
- Streaming subscriptions
- Cloud storage
- Software subscriptions
- Rent
- Memberships

Allow:

- Amount
- Frequency
- Start date
- Next due date
- Category

---

## Step 6 — Savings

Ask:

> How much would you like to protect for savings each month?

Allow zero.

---

## Step 7 — Emergency Fund

Ask:

> Do you want to maintain an emergency reserve?

Allow:

- Enable/disable
- Target amount
- Current amount
- Monthly contribution

---

## Step 8 — Finish

Show:

```text
Your Miora setup is ready.

Monthly money       ₹10,000
Protected           ₹3,000
Recurring           ₹1,200
Available           ₹5,800

Let's go.
```

Button:

**Open Miora**

---

# 17. Main Navigation

Use a simple bottom navigation system.

Recommended:

```text
Home
Activity
Budget
Goals
Profile
```

The central Quick Spend action should be visually prominent.

Possible navigation:

```text
Home       Activity       +       Budget       Profile
```

The `+` action should open Quick Spend.

Goals can be accessible from Budget initially if reducing navigation complexity is preferred.

---

# 18. Dashboard

The Dashboard is the most important screen.

Example:

```text
Good evening

September

₹10,000
Monthly allowance

₹6,420
Safe to spend

₹3,580
Spent

₹521/day
Safe daily spending
```

Then:

### Budget overview

```text
Food
₹1,240 / ₹2,000

Transport
₹620 / ₹1,000

Shopping
₹850 / ₹1,000

Bills
₹499 / ₹700

Health
₹210 / ₹500
```

Then:

### Recent activity

```text
₹250
Amazon
Shopping
Today

₹120
Food
Today

₹299
Mobile Recharge
Yesterday
```

Primary CTA:

**+ Spend**

---

# 19. Quick Spend

This is the core feature.

Opening Quick Spend should be extremely fast.

Screen:

```text
How much?

₹ 250
```

Then optional:

```text
What was it for?

Amazon
Phone cable
```

Category suggestion:

```text
Shopping
```

Payment method:

```text
UPI
```

Button:

**Save Expense**

The user should be able to save an expense with only an amount if desired.

---

# 20. Voice Expense Entry

Support voice input.

Example:

> "Spent 250 on Amazon for a phone cable."

Parse into:

```text
Amount: ₹250
Merchant: Amazon
Description: Phone cable
Category: Shopping
```

Display confirmation:

```text
₹250

Amazon
Shopping

Phone cable

[Confirm] [Edit]
```

Do not silently save uncertain AI/OCR results.

If information is ambiguous, ask a concise follow-up.

Example:

> What category should ₹250 Amazon be recorded under?

---

# 21. UPI Screenshot Capture

This should be a major feature for the Indian market while remaining extensible internationally.

User workflow:

```text
Payment completed in Google Pay
 ↓
Take screenshot
 ↓
Open/share screenshot to Miora
 ↓
OCR
 ↓
Extract transaction
 ↓
Show confirmation
 ↓
Save
```

Support screenshots from:

- Google Pay
- PhonePe
- Paytm
- Banking apps
- Other UPI apps

Do not depend on one specific payment provider.

---

# 22. UPI OCR Extraction

Extract where possible:

- Amount
- Merchant
- Date
- Time
- Payment method
- UPI ID
- Transaction/reference ID
- Bank/account information only when necessary and safe

Do not store unnecessary sensitive banking information.

Example:

```text
Screenshot

₹427 paid to ABC Store

↓ OCR

Amount: ₹427
Merchant: ABC Store
Payment: UPI
Date: 19 Sep 2026
Reference: XXXXX
```

Then:

```text
Category: Food
```

The user can edit everything before confirming.

---

# 23. Receipt/Bill Scanner

Allow:

- Camera capture
- Gallery upload
- PDF/image upload where supported

Examples:

- Restaurant bills
- Amazon invoices
- Flipkart invoices
- Grocery receipts
- Medicine bills
- Petrol receipts
- Electronics purchases
- Travel receipts

OCR should extract:

- Merchant
- Date
- Total
- Tax
- Currency
- Items
- Quantity
- Optional item prices

Example:

```text
ABC Restaurant

Pizza             ₹250
Drink              ₹80
Tax                ₹33

Total              ₹363
```

Create a proposed transaction:

```text
Amount: ₹363
Merchant: ABC Restaurant
Category: Food
Date: Today
```

User confirms before saving.

---

# 24. Receipt Attachments

Allow users to attach the original:

- Screenshot
- Receipt image
- Invoice

to a transaction.

Store attachments in Firebase Storage.

Do not put large images directly into Firestore.

Store only the Storage reference/path in Firestore.

---

# 25. Automatic Categorization

Use a combination of:

1. Merchant history
2. User-defined rules
3. Keyword matching
4. OCR data
5. AI classification when needed

Example:

If user repeatedly records:

Amazon → Electronics

then future Amazon transactions can automatically suggest:

> Shopping → Electronics

The user should be able to override the category.

---

# 26. Merchant Memory

Miora should learn user preferences.

Example:

```text
Amazon
→ Shopping

Swiggy
→ Food

Uber
→ Transport

Apollo Pharmacy
→ Health
```

This should be user-specific.

Do not globally assume that every merchant belongs to one category.

---

# 27. Activity / Transaction History

Display transactions chronologically.

Group by:

- Today
- Yesterday
- This week
- Earlier

Each transaction displays:

- Merchant/title
- Amount
- Category
- Date/time
- Payment method
- Source

Possible source indicators:

- Manual
- Voice
- Screenshot
- Receipt
- Widget

---

# 28. Transaction Detail

Tapping a transaction opens:

```text
₹427

ABC Store

Food

19 Sep 2026
8:42 PM

Payment method
UPI

Source
Google Pay screenshot

Notes
Dinner

Attachment
receipt.png
```

Actions:

- Edit
- Delete
- Change category
- Add note
- View attachment

---

# 29. Budget Screen

Display:

```text
September Budget

₹10,000 total

Protected
₹3,000

Committed
₹1,200

Available
₹5,800
```

Then category budgets.

Each category:

```text
Food
₹1,240 / ₹2,000
62%
```

Use clear visual indicators.

Avoid excessive red warnings.

---

# 30. Budget Creation/Edit

Allow users to:

- Set monthly total
- Set category limits
- Allocate savings
- Allocate emergency funds
- Set recurring expenses
- Carry over selected amounts if desired

Prevent accidental allocations exceeding the total budget.

If allocations exceed the budget, show a clear validation message.

---

# 31. Recurring Expenses

Screen:

```text
Recurring

YouTube Premium
₹129 / month

Mobile Recharge
₹299 / month

Cloud Storage
₹130 / month
```

Actions:

- Add
- Edit
- Pause
- Delete

Recurring expenses should contribute to committed money.

---

# 32. Goals

Users can create goals.

Example:

```text
New Laptop

₹25,000 / ₹80,000

31%
```

Other examples:

- Trip
- Emergency fund
- New phone
- Education
- Savings
- Personal goal

Allow:

- Goal name
- Target amount
- Current amount
- Target date
- Contribution amount

---

# 33. Emergency Fund

Separate from normal spending.

Example:

```text
Emergency Fund

₹4,500 / ₹10,000

45%
```

Transactions can optionally be marked as funded from the emergency reserve.

Do not mix emergency fund balance into normal safe-to-spend calculations unless the user explicitly configures it that way.

---

# 34. Reports / Insights

Provide useful but simple analytics.

Examples:

### Spending by category

```text
Food          31%
Shopping      20%
Transport     15%
Bills         12%
Other         22%
```

### Monthly comparison

```text
August    ₹8,420
September ₹7,210
```

### Top merchants

```text
Amazon
Swiggy
Uber
```

### Spending trend

Show daily/weekly/monthly spending.

Avoid overwhelming dashboards with too many charts.

---

# 35. Financial Insights

Generate factual observations.

Examples:

> Food spending is ₹320 higher than your monthly target.

> You have ₹5,800 of safe-to-spend money remaining.

> Three recurring expenses totaling ₹558 are scheduled this month.

> Shopping represents 22% of this month's recorded spending.

Do not present the system as a professional financial advisor.

---

# 36. Search and Filtering

Activity should support:

- Search merchant
- Search description
- Category filter
- Date range
- Amount range
- Payment method
- Source

Examples:

> Show all Amazon transactions.

> Show food expenses this month.

> Show expenses above ₹1,000.

---

# 37. Home-Screen Widget

A major feature.

Android home-screen widget should provide:

```text
Miora

₹6,420
Safe to spend

₹521/day

[ + Spend ]
```

The widget should allow quick access to expense entry.

Where technically supported, provide widget actions/shortcuts.

Do not make the entire product dependent on lock-screen functionality because OS/device capabilities vary.

---

# 38. Lock-Screen / Quick Access

Explore platform-supported functionality for:

- App shortcuts
- Android quick settings
- Lock-screen shortcuts where supported
- Notification actions
- Home-screen widgets

The goal is:

> User can record a transaction almost immediately after paying.

If a platform limitation prevents direct lock-screen interaction, provide the closest supported native shortcut rather than breaking the application.

---

# 39. Share-to-Miora

Support Android sharing where practical.

Example:

```text
Google Pay screenshot
 ↓
Share
 ↓
Miora
 ↓
OCR
 ↓
Transaction confirmation
```

Also support:

```text
Gallery
 ↓
Share
 ↓
Miora
```

This can make the screenshot workflow much faster than opening Miora manually.

---

# 40. Settings

Settings should contain:

### Account

- Name
- Email
- Profile image

### Financial

- Currency
- Monthly budget
- Categories
- Recurring expenses

### Security

- Biometric lock
- Device authentication
- Session/account management

### Notifications

- Budget reminders
- Recurring expense reminders
- Monthly summaries

### Data

- Export transactions
- Import data
- Delete account
- Data management

### Appearance

- Light
- Dark
- System default

---

# 41. Data Export

Allow users to export transactions.

Initially support:

- CSV

Future:

- PDF
- JSON

Users must always be able to retrieve their own financial data.

---

# 42. Firebase Data Model

Design the Firestore model around workspaces.

Conceptually:

```text
users/{userId}

workspaces/{workspaceId}

workspaces/{workspaceId}/members/{userId}

workspaces/{workspaceId}/budgets/{budgetId}

workspaces/{workspaceId}/transactions/{transactionId}

workspaces/{workspaceId}/categories/{categoryId}

workspaces/{workspaceId}/recurring/{recurringId}

workspaces/{workspaceId}/goals/{goalId}

workspaces/{workspaceId}/attachments/{attachmentId}
```

User profile:

```typescript
UserProfile {
  id: string;
  displayName: string;
  email: string;
  photoURL?: string;
  defaultCurrency: string;
  onboardingCompleted: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

Workspace:

```typescript
Workspace {
  id: string;
  name: string;
  type: "personal" | "shared";
  defaultCurrency: string;
  ownerId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

Transaction:

```typescript
Transaction {
  id: string;
  workspaceId: string;
  userId: string;

  amount: number;
  currency: string;

  type: "expense" | "income" | "transfer";

  categoryId?: string;
  merchant?: string;
  description?: string;

  date: Timestamp;

  paymentMethod?:
    | "cash"
    | "upi"
    | "card"
    | "bank"
    | "other";

  source:
    | "manual"
    | "voice"
    | "widget"
    | "upi_screenshot"
    | "receipt";

  syncStatus:
    | "pending"
    | "synced"
    | "failed";

  attachmentIds?: string[];

  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

---

# 43. Firebase Security

Security is critical because this is financial information.

### Server-Side Authorization Layer

The Firebase security rules (`firestore.rules` and `storage.rules`) defined in `firebase.json` constitute the **authoritative server-side authorization layer**. UI and client validations exist solely for user experience; the database and storage engines enforce access control on every operation.

> [!IMPORTANT]
> The security rules are the authoritative server-side authorization layer and **must be deployed to each Firebase environment** (development, staging, production) via `firebase deploy --only firestore:rules,storage`.

- **Firestore Rules (`firestore.rules`)**:
  - Denies all reads and writes by default.
  - Grants access to `users/{uid}` and all child subcollections (`categories`, `transactions`, `recurring`, `goals`, etc.) only when `request.auth != null && request.auth.uid == uid`.
  - Implements extensible workspace membership functions inspired by `supabase/migrations/20260919175959_miora_schema.sql` to support future shared workspaces.
  - Implements extensible workspace membership functions to support future shared workspaces.
  - Replaces former Postgres Row-Level Security (RLS) policies with declarative Firestore rules.
- **Storage Rules (`storage.rules`)**:
  - Denies all reads and writes by default.
  - Enforces path-scoping to `users/{uid}/**`, ensuring users can only read and write their own assets.

> [!NOTE]
> See [SECURITY.md](../SECURITY.md) for full deployment commands and architectural specifications. Note that Firebase/Firestore is the active backend; the Supabase schema in `supabase/migrations/` is not wired into the app and is retained strictly as an inactive architectural reference.
> See [SECURITY.md](../SECURITY.md) for full deployment commands and architectural specifications. Miora has completely transitioned to Firebase as its cloud backend.
> See [SECURITY.md](../SECURITY.md) for full deployment commands and architectural specifications. The project moved from Supabase to Firebase/Firestore, and Firestore Security Rules now enforce server-side access control.

A user must only be able to access:

- Their own profile
- Workspaces they belong to
- Transactions belonging to their workspace
- Their own settings

Never rely solely on UI restrictions.

Backend security rules must enforce ownership.

Firebase Storage rules must also enforce workspace/user access.

---

# 44. Local SQLite Model

Mirror the necessary transactional data locally.

Tables should include:

```text
users
workspaces
categories
budgets
transactions
recurring_expenses
goals
sync_queue
attachments
```

Transactions should include:

```text
local_id
remote_id
workspace_id
amount
currency
category_id
merchant
description
date
payment_method
source
sync_status
created_at
updated_at
```

The application should be usable even when Firestore is unavailable.

---

# 45. Sync Engine

Implement a dedicated synchronization layer.

Responsibilities:

- Detect connectivity
- Queue local writes
- Upload pending records
- Download remote changes
- Resolve conflicts
- Retry failures
- Prevent duplicates
- Update local sync state

Prefer deterministic conflict handling.

For V1, use:

> Last-write-wins for editable non-critical metadata.

Transactions should be append-oriented wherever possible.

Never create duplicate transactions because of a retry.

---

# 46. Error Handling

The application must gracefully handle:

- No internet
- Firebase unavailable
- OCR failure
- Invalid screenshot
- Unsupported receipt
- Camera permission denied
- Storage upload failure
- Authentication failure
- Biometric failure
- Sync conflict

Never show raw technical errors to users.

Instead:

> We couldn't read this receipt. Try a clearer image.

or:

> Saved locally. We'll sync it when you're back online.

---

# 47. Permissions

Request permissions only when required.

Examples:

Camera:

> Used to scan receipts.

Photos:

> Used to select payment screenshots and receipts.

Microphone:

> Used for voice expense entry.

Notifications:

> Used for reminders and budget updates.

Explain why each permission is required before requesting it.

Do not request every permission on first launch.

---

# 48. Visual Design

Use a premium, minimal financial-app aesthetic.

Design principles:

- Clean typography
- Large readable numbers
- Spacious layout
- Rounded cards
- Subtle shadows
- Minimal borders
- Strong visual hierarchy
- Consistent iconography
- Accessible contrast
- Light and dark themes

Avoid:

- Excessive gradients
- Neon colors
- Excessive glassmorphism
- Overloaded dashboards
- Huge decorative illustrations
- Gamification that trivializes financial information

---

# 49. Color System

Create a consistent design system.

Suggested semantic colors:

- Primary: Miora brand color
- Success: positive balance/sync
- Warning: budget approaching limit
- Error: failed action
- Neutral: normal information

Do not rely only on color to communicate meaning.

Use:

- Icons
- Text
- Labels
- Progress indicators

for accessibility.

---

# 50. Typography

Use a modern sans-serif font.

Prioritize:

- Large monetary figures
- Clear transaction amounts
- Readable labels
- Strong hierarchy

Currency amounts should be visually dominant.

---

# 51. Animations

Keep animations subtle.

Use animation for:

- Screen transitions
- Saving a transaction
- Sync status
- Progress updates
- Receipt scanning

Avoid long animations.

The app should feel fast.

---

# 52. Empty States

Every empty screen needs a useful state.

Example:

### No transactions

> Nothing here yet.
>
> Record your first expense and Miora will start building your money timeline.

Button:

**+ Record Expense**

### No goals

> Planning something?
>
> Create a savings goal.

---

# 53. First-Run Experience

The complete first-run experience should be:

```text
Launch
 ↓
Splash
 ↓
Welcome
 ↓
Google Sign-In
 ↓
Create Personal Workspace
 ↓
Currency
 ↓
Monthly Money
 ↓
Categories
 ↓
Recurring Expenses
 ↓
Savings
 ↓
Emergency Fund
 ↓
Setup Complete
 ↓
Dashboard
```

---

# 54. Returning User Experience

```text
Open Miora
 ↓
Splash
 ↓
Restore Firebase session
 ↓
Check app lock
 ↓
Biometric authentication
 ↓
Load local SQLite state
 ↓
Dashboard immediately
 ↓
Background synchronization
```

Do not wait for cloud synchronization before displaying the dashboard.

---

# 55. Core User Journey

The most important user journey:

```text
User buys something
 ↓
Payment completed
 ↓
User takes screenshot
 ↓
Share screenshot to Miora
 ↓
OCR extracts information
 ↓
Miora suggests category
 ↓
User confirms
 ↓
Transaction saved locally
 ↓
Budget immediately updated
 ↓
If online → sync to Firestore
 ↓
Dashboard updated
```

Alternative:

```text
User taps widget
 ↓
₹250
 ↓
Amazon
 ↓
Save
 ↓
Done
```

Alternative:

```text
User taps microphone
 ↓
"Spent 250 on Amazon for a phone cable"
 ↓
Miora parses
 ↓
Confirm
 ↓
Done
```

---

# 56. Monthly Reset

At the beginning of a new month:

Miora should create a new budget period.

Show:

```text
October is ready.

Monthly allowance
₹10,000

Recurring commitments
₹1,200

Protected
₹3,000

Available
₹5,800
```

Previous month's transactions remain historical.

Allow optional rollover configuration.

---

# 57. Notifications

Optional notifications:

### Recurring expense

> Your ₹299 mobile recharge is due tomorrow.

### Budget

> Food spending has reached 80% of your monthly Food budget.

### Monthly summary

> September is complete.
>
> You spent ₹8,420 of ₹10,000.

Notifications must be configurable.

Do not spam the user.

---

# 58. Privacy

Financial information is sensitive.

Principles:

- Collect only required information.
- Do not sell user financial data.
- Do not expose transaction data to other users.
- Secure cloud data.
- Secure local data.
- Allow account deletion.
- Allow data export.
- Minimize stored payment identifiers.
- Avoid storing full banking credentials.

Receipt images should only be stored when the user chooses to retain them.

---

# 59. AI Architecture

AI should enhance the application, not become a dependency for basic functionality.

Use deterministic logic first.

Examples:

```text
Amount extraction
→ OCR

Merchant extraction
→ OCR + rules

Category
→ Merchant history + rules

Ambiguous classification
→ AI
```

The app must still work without AI.

Core expense tracking must remain functional even if an AI service is unavailable.

---

# 60. AI Features for Later Versions

Potential future capabilities:

### Natural-language transaction entry

> "Spent 350 on dinner yesterday."

### Spending questions

> "How much did I spend on food this month?"

### Budget explanation

> "Why is my safe-to-spend amount lower this month?"

### Receipt understanding

> "What did I buy from this receipt?"

### Subscription detection

> "You appear to have recurring payments to these merchants."

These should be future enhancements after the core application is stable.

---

# 61. Internationalization

Although the initial use case is India, the architecture must be international.

Do not hard-code:

- INR
- ₹
- UPI
- Indian date formats
- Indian number formats

Support configurable:

- Currency
- Currency symbol
- Decimal rules
- Date format
- Number format
- Locale
- Time zone

UPI screenshot scanning is an India-focused feature, not the entire product identity.

---

# 62. Application Architecture

Use a modular project structure.

Suggested structure:

```text
src/
├── app/
│   ├── auth/
│   ├── onboarding/
│   ├── dashboard/
│   ├── activity/
│   ├── budget/
│   ├── goals/
│   ├── profile/
│   └── transaction/
│
├── components/
│   ├── ui/
│   ├── budget/
│   ├── transaction/
│   ├── charts/
│   └── scanner/
│
├── features/
│   ├── auth/
│   ├── budgets/
│   ├── transactions/
│   ├── categories/
│   ├── recurring/
│   ├── goals/
│   ├── scanner/
│   ├── voice/
│   └── sync/
│
├── database/
│   ├── sqlite/
│   ├── migrations/
│   └── repositories/
│
├── services/
│   ├── firebase/
│   ├── ocr/
│   ├── storage/
│   ├── notifications/
│   └── analytics/
│
├── store/
│
├── hooks/
│
├── utils/
│
├── types/
│
└── constants/
```

Keep business logic separate from UI components.

---

# 63. Development Priorities

Do not attempt to build every advanced feature simultaneously.

## Phase 1 — Foundation

Build:

- Expo application
- TypeScript
- Navigation
- Design system
- Firebase configuration
- Google Authentication
- SQLite
- Basic user/workspace creation
- Security rules

## Phase 2 — Core Finance

Build:

- Monthly budget
- Categories
- Transactions
- Quick Spend
- Activity
- Dashboard
- Safe-to-spend calculation

## Phase 3 — Offline

Build:

- SQLite persistence
- Sync queue
- Firestore synchronization
- Offline transaction creation
- Conflict handling
- Sync indicators

## Phase 4 — Advanced Capture

Build:

- Camera
- Screenshot upload
- OCR
- Receipt scanning
- UPI parsing
- Transaction confirmation
- Receipt attachments

## Phase 5 — Convenience

Build:

- Voice entry
- Merchant memory
- Automatic categorization
- Home-screen widget
- Share-to-Miora
- App shortcuts

## Phase 6 — Financial Intelligence

Build:

- Recurring expenses
- Savings goals
- Emergency fund
- Reports
- Insights
- Monthly summaries

## Phase 7 — SaaS Expansion

Prepare:

- Subscription plans
- Usage limits
- Shared workspaces
- Family budgets
- Web dashboard
- Advanced integrations

---

# 64. MVP Definition

The first production-capable MVP should include:

### Authentication

- Google Sign-In
- Persistent sessions
- Biometric app lock

### Financial setup

- Monthly allowance
- Currency
- Categories
- Basic budget allocation

### Expenses

- Manual expense
- Quick Spend
- Transaction history
- Edit/delete

### Budget

- Total allowance
- Spent
- Remaining
- Safe-to-spend
- Category budgets
- Daily safe spending

### Offline

- SQLite
- Offline transactions
- Automatic sync

### Firebase

- Auth
- Firestore
- Storage

### UI

- Splash
- Login
- Onboarding
- Dashboard
- Activity
- Budget
- Profile

Do not delay the MVP waiting for AI/OCR/widget functionality.

---

# 65. V1.1

Add:

- UPI screenshot OCR
- Receipt scanning
- Attachments
- Automatic categorization
- Recurring expenses
- Goals
- Emergency fund

---

# 66. V1.2

Add:

- Voice expense entry
- Home-screen widgets
- Share-to-Miora
- Advanced insights
- Export
- Notifications

---

# 67. V2

Add:

- Web dashboard
- Shared workspaces
- Family budgets
- Subscription plans
- More financial integrations
- Bank/payment integrations where legally and technically appropriate
- Advanced AI assistant

---

# 68. Important Product Constraints

Do not:

- Require internet for basic expense entry.
- Require login every time the app opens.
- Make AI mandatory for normal operation.
- Store sensitive credentials insecurely.
- Automatically trust OCR results without user confirmation.
- Build the entire system around Google Pay.
- Hard-code Indian currency into the core architecture.
- Overcomplicate the initial dashboard.
- Create a traditional backend unnecessarily.
- Make lock-screen access a hard dependency.

---

# 69. Performance Requirements

The application should feel instant.

Target behavior:

- Dashboard should render from local data immediately.
- Expense entry should update local state immediately.
- Offline transaction creation should not wait for a server.
- Synchronization should happen in the background.
- Images should be compressed before upload where appropriate.
- Large receipt images should not block the UI.

Use loading skeletons only where necessary.

---

# 70. Accessibility

Support:

- Dynamic text sizing
- Screen readers
- High contrast
- Large touch targets
- Semantic labels
- Non-color-only status indicators

Money values should always remain readable.

---

# 71. Testing

Implement testing for:

### Unit tests

- Budget calculations
- Safe-to-spend calculations
- Daily spending calculations
- Category allocation
- Recurring expense calculations
- Transaction parsing

### Integration tests

- Firebase authentication
- SQLite operations
- Sync engine
- Offline → online synchronization

### UI tests

- Login
- Onboarding
- Quick Spend
- Transaction editing
- Budget navigation

### OCR tests

Maintain sample UPI screenshots and receipts for parser testing.

---

# 72. Example End-to-End Scenario

User receives:

₹10,000

Setup:

```text
Savings       ₹2,000
Emergency     ₹1,000
Bills           ₹700
Food          ₹2,000
Travel        ₹1,000
Shopping      ₹1,000
Miscellaneous ₹2,300
```

User buys something on Amazon.

They pay:

₹850

They share the Google Pay screenshot with Miora.

Miora extracts:

```text
₹850
Amazon
UPI
19 Sep 2026
```

Miora suggests:

```text
Shopping
```

User confirms.

Miora immediately updates:

```text
Shopping
₹850 / ₹1,000
```

Dashboard:

```text
Monthly allowance     ₹10,000
Spent                  ₹850
Protected             ₹3,000
Committed               ₹700
Safe to spend         ₹5,450
```

The transaction is saved locally.

If offline:

```text
Saved locally
Waiting for sync
```

When internet returns:

```text
Synced
```

---

# 73. Product Success Metric

The primary product success metric should not simply be:

> Number of transactions recorded.

A better metric is:

> **How quickly and reliably can a user record a real-world expense?**

Secondary metrics:

- Daily active users
- Weekly retention
- Percentage of expenses captured
- OCR confirmation rate
- Offline sync success rate
- Budget setup completion
- Recurring expense usage
- Widget usage
- Monthly active users

---

# 74. Final UX Principle

Every major screen should answer one simple question.

### Dashboard

> How much money do I have available?

### Activity

> Where did my money go?

### Budget

> What am I spending too much/too little on?

### Goals

> What am I saving for?

### Quick Spend

> How do I record this payment immediately?

### Scanner

> Can Miora turn this screenshot/receipt into a transaction?

### Profile

> How is my Miora account configured?

---

# 75. Final Product Definition

Miora is a **mobile-first, offline-first, multi-user personal finance SaaS platform**.

Its core workflow is:

```text
Receive money
      ↓
Create monthly financial plan
      ↓
Allocate money
      ↓
Spend normally
      ↓
Capture payment/receipt
      ↓
Miora extracts the transaction
      ↓
User confirms
      ↓
Transaction recorded
      ↓
Budget immediately recalculated
      ↓
Safe-to-spend updated
      ↓
Data synchronized securely
```

The product should feel less like accounting software and more like a **personal financial operating system**.

The single most important experience is:

> **Pay → Capture → Confirm → Done.**

Build the product around that experience.

---

# 76. Implementation Instruction for Bolt

Build the application incrementally rather than generating an enormous amount of disconnected UI.

Start with:

1. Project setup
2. Design system
3. Firebase configuration
4. Authentication
5. SQLite/local data layer
6. Workspace creation
7. Onboarding
8. Dashboard
9. Transactions
10. Budget calculations
11. Offline synchronization

Then implement:

12. OCR
13. Receipt scanning
14. UPI screenshot parsing
15. Attachments
16. Recurring expenses
17. Goals
18. Emergency fund
19. Voice input
20. Widgets
21. Share-to-Miora
22. Reports
23. Notifications

All screens must use the same design system and data architecture.

Do not use mock data in the final application where real Firebase/local data is expected.

Use environment variables for Firebase/API configuration.

Keep secrets out of source control.

Create clean, maintainable, typed code.

The final result should be a polished production-oriented SaaS application rather than a static prototype.