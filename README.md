# Miora
# Miora — Personal Money Management

[![Open in Bolt](https://bolt.new/static/open-in-bolt.svg)](https://bolt.new/~/sb1-d67iztap)
Miora is a production-quality, mobile-first personal money management application built with React Native / Expo and Cloud Firestore.

---

## 1. Setup & Environment Configuration

### Prerequisites
- Node.js (LTS recommended)
- npm or yarn
- Firebase Project with Firebase Authentication (Email/Password, Google Sign-In) and Cloud Firestore enabled.

### Environment Setup
1. Copy the example environment file to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Populate the `EXPO_PUBLIC_FIREBASE_*` configuration variables with your project credentials from the Firebase Console (*Project Settings -> General -> Your apps*):
   ```env
   EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key_here
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
   ```

### Vite Web Build & Environment Define Bridge
The web application is built and served using **Vite**. Because client-side web builds do not have a native Node.js runtime, `vite.config.ts` uses Vite's `loadEnv` and a `define` bridge to replace `process.env.EXPO_PUBLIC_FIREBASE_*` references at build time with their values from `.env`. This allows `src/lib/firebase.ts` to use identical variable names across Expo Metro (native) and Vite (web) builds without branching.

---

## 2. Server-Side Security & Rules Deployment

### Security Philosophy: Web API Keys vs. Security Rules
In Firebase architecture, **Firebase Web API keys are public client identifiers**, not secret passwords. Because client code runs on user devices and browsers, API keys are inherently inspectable.

The **authoritative access-control boundary is Cloud Firestore Security Rules** (`firestore.rules`) and Storage Rules (`storage.rules`). All authorization, ownership scoping, and data integrity checks are enforced directly on Google's servers by the database engine.

### Deploying Firestore Rules
To deploy security rules and indexes to your Firebase environment:

1. **Configure Target Project**:
   Ensure `.firebaserc` contains your real Firebase project ID before deployment:
   ```json
   {
     "projects": {
       "default": "your-actual-firebase-project-id"
     }
   }
   ```
   Or select your project using the Firebase CLI:
   ```bash
   firebase use <your-project-id>
   ```

2. **Deploy Security Rules**:
   Deploy Firestore Security Rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

   To deploy rules and indexes together:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## 3. Development Scripts

```bash
# Start local development server
npm run dev

# Run secret scanning audit
npm run check:secrets

# Run TypeScript typecheck
npm run typecheck

# Build web application bundle
npm run build
```
