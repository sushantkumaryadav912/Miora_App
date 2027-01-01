# Setup & Deployment

## 1. Prerequisites

- Node.js 18+ & npm
- **Expo Go for SDK 58** on Android/iOS (for mobile development)
- Firebase project (`miora-67ffd`) with **Authentication** and **Cloud Firestore** enabled
- Cloudinary account with an **unsigned** upload preset

## 2. Install & Run Locally

```bash
npm install

# Web (Vite dev server)
npm run dev

# Mobile (Expo Go SDK 58 — clear cache after SDK/env changes)
npx expo start -c
```

## 3. Environment Variables (`.env`)

Copy `.env.example` to `.env` and fill in your values. **Never put any secret (like a GitHub client secret or Cloudinary API secret) in `EXPO_PUBLIC_*` variables** — those values are bundled in plain text into the client app.

```env
# Firebase (public client identifiers)
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=miora-67ffd.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=miora-67ffd
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=miora-67ffd.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...

# OAuth Client IDs (optional — public IDs only, NO secrets)
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=...
EXPO_PUBLIC_GITHUB_CLIENT_ID=...

# Cloudinary (unsigned upload — NO API secret)
EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=aqijeiwf
EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=miora_avatars
```

### Cloudinary Preset Setup
In **Cloudinary Console → Settings → Upload → Upload presets**:
- **Preset name:** `miora_avatars`
- **Signing mode:** `Unsigned`
- **Asset folder:** `miora/avatars` (Dynamic folder mode)
- **Allowed formats:** `jpg, jpeg, png, webp`
- Recommended: set a max image file size (e.g., 5 MB) and optional incoming cap (`c_limit,w_1024,h_1024`).

## 4. Verification & Build Commands

```bash
npm run typecheck     # tsc --noEmit -p tsconfig.app.json
npm run lint          # eslint .
npm run build         # Vite production web build (code-split via manualChunks)
```

Web output is written to `dist/` with separate chunks (`index`, `rn-web`, `react-vendor`, `icons`, `firebase`).

## 5. Deploy Firestore Security Rules

```bash
firebase login --reauth
firebase deploy --only firestore:rules
```

*(Note: `.firebaserc` points to `miora-67ffd`. Firebase Storage is not currently initialized on the project because profile photos use Cloudinary.)*

## 6. EAS Native Builds (`eas.json`)

All 3 profiles (`development`, `preview`, `production`) include the required public Firebase, Google/GitHub client IDs, and Cloudinary variables (with **no** client secrets).

```bash
eas build --platform android --profile preview
```
