# Miora — Personal Money Management Workspace

<div align="center">

**Know where your money goes. Your money, simplified.**

[![React Native](https://img.shields.io/badge/React_Native-Web-61DAFB?style=flat&logo=react&logoColor=white)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-Cross_Platform-000020?style=flat&logo=expo&logoColor=white)](https://expo.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?style=flat&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.x-646CFF?style=flat&logo=vite&logoColor=white)](https://vitejs.dev/)

</div>

---

## 📖 Overview

**Miora** is a production-quality, mobile-first personal money-management workspace designed to solve the single most important question in everyday personal finance:

> *"I have a finite amount of money this month — what is already committed, what have I protected for savings, and exactly how much can I **safely spend** today?"*

Unlike traditional retrospective expense trackers that simply categorize transactions after money is spent, Miora introduces a proactive **Safe-to-Spend** financial model that continuously computes your real-time disposable budget.

---

## ✨ Core Features

### 1. 🛡️ Safe-to-Spend Hero Engine
- **Formula**: `Safe to Spend = (Monthly Income + Rollover Surplus) - Protected Savings - Committed Recurring Bills - Current Month Expenses`.
- **Daily Safe Pace**: Automatically computes remaining daily spend budget based on days left in the current month.
- **Unspent Surplus Rollover**: Automatically carry forward unspent budget surplus from the previous month into your active safe-to-spend pool with an in-app toggle in Profile.

### 2. ⚡ Frictionless 1-Tap QuickSpend
- Accessible from anywhere via the central floating `+` FAB.
- Log expenses in less than 3 seconds with instant category tagging, merchant names, and payment method options (UPI, Cash, Card, Net Banking).
- Real-time Firestore snapshot synchronization updates all dashboard cards and category limit meters instantly.

### 3. 👥 Friends & Family Dues & Debt Tracker
- **Net Balance Overview**: Instant visual net balance card (positive green when net receivable, amber when net payable).
- **Lent vs. Borrowed Separation**: Track money given to friends/family (receivables) and money borrowed (payables).
- **Segmented Filter Tabs**: `Active`, `I Lent`, `I Borrowed`, and `Settled`.
- **1-Tap Settlement**: Mark dues settled or reopened with automatic remaining balance adjustments and audit timestamps.

### 4. 🏦 Loans & Recurring EMIs
- **Loan & EMI Mode**: Mark recurring expenses as loans with lender name (e.g., HDFC Bank, SBI).
- **Installment Progress Tracking**: Track total installment tenure and paid installments (e.g., `6 / 24 EMIs (25%)`) with integrated visual progress meters.
- **Flexible Frequency Cycles**: Supports **Monthly**, **Weekly**, **Yearly**, and telecom-specific **Every 28 Days** recharge cycles.

### 5. 📊 Interactive Visual Analytics
- **SVG Donut Chart**: Dynamic visual expense allocation by category.
- **Timeframe Filtering**: Analyze spending across *This Month*, *Last Month*, *Last 3 Months*, *This Year*, and *All Time*.
- **Payment Method Breakdown**: Track transactions by UPI, Debit/Credit Card, Cash, and Net Banking transfers.
- **Monthly Trend Charts & Day-of-Week Distribution**: Discover your peak spending weekdays and 6-month historical trajectory.
- **Top Merchants Leaderboard**: Highlight frequent merchants and cumulative expenditure.

### 6. 🎯 Savings Goals & Schedule Calendar
- **Milestone Goals**: Set specific target amounts and target completion dates for emergencies, gadgets, vacations, or investments.
- **Incremental Contributions**: Make one-time top-up contributions towards any goal with real-time percentage progress.
- **Interactive Calendar View**: Unified visual monthly schedule showing upcoming recurring bill dates and savings goal target milestones.

### 7. 🎨 Mobile-First Personalization & Skeleton Loading
- **Native iOS/Android Ergonomics**: Optimized touch targets ($\ge 44\text{px}$), safe-area insets, and a floating pill navigation bar.
- **Custom Categories**: Create, color-code, and assign icons to categories with custom monthly budget limits.
- **Multi-Currency Support**: Full support for USD (`$`), INR (`₹`), EUR (`€`), GBP (`£`), CAD (`C$`), AUD (`A$`), SGD (`S$`), AED (`AED`), NPR (`रू`), and more.
- **Skeleton UI**: Instant shimmer-skeleton placeholders for loading states.

---

## 🏗️ Architecture & Tech Stack

| Layer | Technology | Description |
| :--- | :--- | :--- |
| **Framework** | [React Native Web](https://necolas.github.io/react-native-web/) / [Expo](https://expo.dev/) | Cross-platform UI architecture supporting mobile and web seamlessly |
| **Language** | [TypeScript 5](https://www.typescriptlang.org/) | Strictly typed codebase with strict type-checking across all models and views |
| **Icons & Visuals** | [Lucide React Native](https://lucide.dev/) / [React Native SVG](https://github.com/software-mansion/react-native-svg) | Clean vector icons and performant SVG charting |
| **Database** | [Cloud Firestore](https://firebase.google.com/docs/firestore) | Real-time NoSQL database with offline caching and subcollection isolation |
| **Authentication** | [Firebase Auth](https://firebase.google.com/docs/auth) | Secure user authentication via Email/Password and Google OAuth |
| **Bundler** | [Vite 5](https://vitejs.dev/) | High-speed web bundler with compile-time environment variable bridging |

---

## 📁 Project Structure

```
Miora/
├── App.tsx                      # Root native entrypoint
├── app.json                     # Expo application manifest
├── firestore.rules              # Server-side Firestore security rules
├── firestore.indexes.json       # Firestore query index definitions
├── index.html                   # Web entrypoint HTML
├── package.json                 # Project dependencies & scripts
├── tsconfig.json                # TypeScript root configuration
├── vite.config.ts               # Vite web bundler with define bridge
└── src/
    ├── App.tsx                  # Core React Native application shell
    ├── main.tsx                 # Web mounting entrypoint
    ├── components/              # Reusable UI primitives & global components
    │   ├── AppShell.tsx         # Responsive frame & floating pill navigation
    │   ├── QuickSpend.tsx       # 1-tap rapid expense modal
    │   ├── skeletons/           # Shimmer skeleton loading components
    │   └── ui/                  # Button, Card, Input, Modal primitives
    ├── context/
    │   └── AuthContext.tsx      # Auth state, Google Sign-In, and user profile
    ├── hooks/
    │   └── useWorkspaceData.ts  # Real-time Firestore snapshot listeners & state
    ├── lib/                     # Pure business logic & utility modules
    │   ├── budget.ts            # Safe-to-spend & rollover algorithms
    │   ├── categories.ts        # Category presets, colors, & icon mapping
    │   ├── currencies.ts        # Multi-currency formatting & symbols
    │   ├── firebase.ts          # Firebase SDK initialization & helpers
    │   ├── format.ts            # Relative dates, greetings, initials
    │   └── notifications.ts     # In-app notification triggers
    ├── screens/                 # Active application views
    │   ├── ActivityScreen.tsx   # Transaction log, search & category filtering
    │   ├── AnalysisScreen.tsx   # Visual charts, payment breakdown, trends
    │   ├── AuthScreen.tsx       # Login, Registration & Google Auth
    │   ├── BudgetScreen.tsx     # Commitments, Category limits, Loans & EMIs
    │   ├── Dashboard.tsx        # Safe to spend hero, summary cards, quick stats
    │   ├── DebtsScreen.tsx      # Friends & Family Dues tracker
    │   ├── GoalsScreen.tsx      # Savings goals & schedule calendar view
    │   ├── Onboarding.tsx       # Step-by-step financial model setup
    │   └── ProfileScreen.tsx    # Preferences, rollover toggle, FAQ & support
    └── types/
        └── index.ts             # Authoritative TypeScript domain models
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v18.x or later recommended)
- **npm** or **yarn**
- A **Firebase Project** with **Authentication** (Email/Password & Google Sign-In) and **Cloud Firestore** enabled.

### 2. Clone & Install
```bash
git clone https://github.com/your-username/miora.git
cd miora
npm install
```

### 3. Configure Environment Variables
Copy the example environment file:
```bash
cp .env.example .env
```

Populate the Firebase configuration variables with your credentials from the [Firebase Console](https://console.firebase.google.com/) (*Project Settings $\rightarrow$ General $\rightarrow$ Your apps*):

```env
EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key_here
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
```

> **Note**: In `vite.config.ts`, Vite's `loadEnv` and `define` bridge inject these `process.env.EXPO_PUBLIC_FIREBASE_*` variables at compile time, allowing identical configuration across web and native targets.

---

## 🔒 Security & Firestore Rules Deployment

### Security Model
Firebase Web API keys are public client identifiers. The authoritative security perimeter is enforced directly by **Cloud Firestore Security Rules** (`firestore.rules`). 

All user data is partitioned under `users/{uid}/{subcollection}/{document=**}` and is restricted strictly to the authenticated owner:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      
      match /{subcollection}/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

### Deploying Security Rules & Indexes
```bash
# Authenticate with Firebase
firebase login

# Set your active project
firebase use your-firebase-project-id

# Deploy Firestore Security Rules & Indexes
firebase deploy --only firestore:rules,firestore:indexes
```

---

## 🛠️ Available Scripts

```bash
# Start the local development server (with Hot Module Replacement)
npm run dev

# Run TypeScript typecheck without emitting files
npm run typecheck

# Run ESLint check
npm run lint

# Build optimized production web bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 📄 License

This project is licensed under the MIT License.
