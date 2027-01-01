# Architecture

Miora is a standalone, **manual-first** personal finance app built with a shared **React Native / Expo** codebase targeting **Android, iOS (Expo Go SDK 58 / EAS Build)** and **Web (Vite + `react-native-web`)**.

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile Runtime | Expo `^58.0.0`, React Native `0.88.2`, React `19.3.0` |
| Web Bundler | Vite `^5.4.21` + `react-native-web` (`manualChunks` splitting) |
| Navigation & Chrome | Custom floating pill tab bar ([AppShell.tsx](../src/components/AppShell.tsx)) with `react-native-safe-area-context` |
| Graphics & Icons | `react-native-svg` `15.16.0`, `lucide-react-native` |
| Authentication | Firebase Authentication (Email/Password, Google OAuth via `expo-auth-session`, GitHub OAuth note in SECURITY.md) |
| Database | Cloud Firestore (per-user subcollections under `users/{uid}`) |
| Media Hosting | Cloudinary unsigned REST upload (`EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` + `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`) |
| Local Notifications | `expo-notifications` `~58.1.12` (11 PM daily behavior report) |
| Media Picker | `expo-image-picker` `~58.0.10` |
| Styling / Tokens | Centralized tokens in [theme.ts](../src/lib/theme.ts) (`colors`, `radius`, `spacing`, `fontSize`, `shadow`) |

## Project Structure

```text
src/
├── App.tsx                       # Root navigation, auth gate, Android hardware back stack
├── context/
│   └── AuthContext.tsx           # Firebase Auth session, sign-in/up, profile state & updateProfile
├── hooks/
│   └── useWorkspaceData.ts       # Firestore loaders for transactions, recurring, categories, debts, goals
├── types/
│   └── index.ts                  # Shared TypeScript domain types
├── lib/
│   ├── accounts.ts               # Live Cash, Bank & UPI, Wallet, Credit Card & secondary-currency math
│   ├── assets-registry.web.ts    # Minimal web shim for react-native-svg >= 15.16 on Vite
│   ├── budget.ts                 # Daily budget engine, Balance vs Income modes, streaks, Bad Decisions Fund
│   ├── categories.ts             # Default categories, Lucide icon map, color palette
│   ├── cloudinary.ts             # Unsigned image upload & f_auto/q_auto avatar delivery URL builder
│   ├── currencies.ts             # Supported ISO currencies & Intl formatting helpers
│   ├── firebase.ts               # Firebase app, Auth persistence, Firestore db, Storage export
│   ├── format.ts                 # Date/time formatting & days-remaining helpers
│   ├── notifications.ts          # 11 PM repeating local notification scheduling & cancellation
│   ├── nudges.ts                 # Deterministic offline rule-based smart nudges
│   ├── report.ts                 # Daily behavior report & playful zero-spend check-in builder
│   └── theme.ts                  # 8pt spacing, 4-step font scale, color & shadow tokens
├── components/
│   ├── AppShell.tsx              # App-wide ambient SVG watermark (matching logo) & floating tab bar
│   ├── NightlyReportModal.tsx    # In-app 11 PM daily report card
│   ├── QuickSpend.tsx            # Expense / Income / Split / Lend modal with live impact preview
│   ├── SlideToConfirm.tsx        # PanResponder slide-to-delete confirmation control
│   └── ui/                       # Avatar, Button, Card, Input, Modal
└── screens/
    ├── ActivityScreen.tsx        # Search, filter pills, hero total card, grouped transactions
    ├── AnalysisScreen.tsx        # Time-range charts (This Week..All Time), category & merchant breakdowns
    ├── AuthScreen.tsx            # Sign in / Sign up, OAuth triggers, Terms & Privacy viewer
    ├── BudgetScreen.tsx          # Category budgets & recurring/EMI management
    ├── Dashboard.tsx             # Debit/credit card hero, stats, 7-day strip, accounts, card usage
    ├── DebtsScreen.tsx           # Friends & Family dues (lent/borrowed/settled)
    ├── GoalsScreen.tsx           # Savings goals & scrollable-pill Schedule Calendar
    ├── Onboarding.tsx            # Multi-step setup (primary/secondary currencies, payment sources popup)
    └── ProfileScreen.tsx         # Avatar upload/icons, financial model, secondary currencies, slide-to-delete
```

## Design System Highlights

- **4-step type scale (`src/lib/theme.ts`):** `12px` (caption/meta), `15px` (body/rows/buttons), `20px` (headings/titles), `40px` (primary financial hero numbers).
- **8-point spacing grid:** Consistent `4 / 8 / 12 / 16 / 20 / 24 / 32` spacing across screens and modals.
- **Platform-aware surfaces:** Web uses translucent frosted glass (`backdropFilter: blur(...)`), while Android/iOS use clean opaque `#FFFFFF` cards with hairline borders so Android `elevation` never creates inner-box shadow artifacts.
- **Ambient brand watermark:** `AppShell.tsx` renders a non-obstructive low-opacity SVG ribbon `"M"` + lowercase `miora` watermark matching [public/icon.png](../public/icon.png) using `#6D6BF8 → #5BC8FA → #6EE7B7` gradients.

## Explicitly Deferred (Not Yet Built)

- Auto transaction tracking (Account Aggregator / SMS parsing)
- Monetization / subscription tiers
- LLM-generated conversational summaries
- Multi-language UI localization / tone toggle
- Backend Cloud Functions (signed Cloudinary destroys, server-side GitHub OAuth token exchange, server push cron)
