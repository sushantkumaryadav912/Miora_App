# Miora Security & Authorization Architecture

## 1. Authoritative Server-Side Authorization

In Miora, client-side checks and UI restrictions are strictly convenience layers. The **Firestore Security Rules** (`firestore.rules`) and **Firebase Storage Security Rules** (`storage.rules`) form the **authoritative server-side authorization layer**.

> [!IMPORTANT]
> Security rules are enforced directly by the Firebase infrastructure on every read and write request. These rules **must be deployed to each Firebase environment** (development, staging, production) before any application client connects.

---

## 2. Firestore Security Model (`firestore.rules`)

### Default-Deny Posture
All access is denied by default via:
```javascript
match /{document=**} {
  allow read, write: if false;
}
```

### User Ownership Isolation (V1 Model)
The current application stores user profile information and financial records partitioned by user UID:
- `users/{uid}`
- `users/{uid}/categories/{categoryId}`
- `users/{uid}/transactions/{transactionId}`
- `users/{uid}/recurring/{recurringId}`
- `users/{uid}/goals/{goalId}`
- `users/{uid}/support_tickets/{ticketId}`

Access is permitted **only** when the user is authenticated and their UID matches the path owner segment:
```javascript
function isAuthenticated() {
  return request.auth != null;
}

function isOwner(uid) {
  return isAuthenticated() && request.auth.uid == uid;
}

match /users/{uid} {
  allow read, write: if isOwner(uid);

  match /{subcollection}/{document=**} {
    allow read, write: if isOwner(uid);
  }
}
```
Cross-user reads or writes are rejected at the database engine level.

### Workspace Membership Extensibility (V2 Model)
To support multi-user shared workspaces in the future, `firestore.rules` incorporates workspace helper functions based on the ownership and membership patterns established in `supabase/migrations/20260919175959_miora_schema.sql`:
To support multi-user shared workspaces in the future, `firestore.rules` incorporates forward-compatible workspace helper functions:
- `isWorkspaceMember(workspaceId)`: checks for direct ownership or membership in `workspaces/{workspaceId}/members/{uid}`.
- `isWorkspaceOwner(workspaceId)`: verifies workspace creation and administrative ownership.

This allows child resources under `workspaces/{workspaceId}/**` to extend access to authorized workspace members without rewriting core security primitives.

---

## 3. Storage Security Model (`storage.rules`)

### Default-Deny Posture
All reads and writes to Cloud Storage are denied by default:
```javascript
match /{allPaths=**} {
  allow read, write: if false;
}
```

### Path-Scoped Ownership
Storage paths directly mirror the user scoping established in Firestore:
- `users/{uid}/{allPaths=**}`: Only the authenticated user whose `request.auth.uid` matches `{uid}` can upload, read, update, or delete files (e.g., profile avatars, receipt scans, UPI screenshot attachments).
- `workspaces/{workspaceId}/{allPaths=**}`: Extensible path for shared workspace attachments.

---

## 4. Deployment Configuration (`firebase.json`)

The repository root includes `firebase.json` linking the rules to Firebase services:
The repository root includes `firebase.json` linking the rules and indexes to Firebase services:

```json
{
  "firestore": {
    "rules": "firestore.rules"
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  },
  "storage": {
    "rules": "storage.rules"
  }
}
```

### Environment & Project Configuration (`.firebaserc`)
The `.firebaserc` file contains the Firebase project alias configuration:
```json
{
  "projects": {
    "default": "YOUR_FIREBASE_PROJECT_ID"
  }
}
```
> [!IMPORTANT]
> Maintainers must replace `YOUR_FIREBASE_PROJECT_ID` with the actual Firebase project ID for each deployment environment (e.g. via `firebase use <project-id>` or editing `.firebaserc`).

### Deployment Commands

To deploy security rules to your active Firebase project:
To deploy security rules and indexes to your active Firebase project:

```bash
# Authenticate (if not already logged in)
firebase login

# Select target project environment
# Set or switch active project
firebase use <project-id-or-alias>

# Deploy both Firestore and Storage rules
firebase deploy --only firestore:rules,storage

# Or deploy individually
firebase deploy --only firestore:rules
firebase deploy --only storage
# Deploy rules and indexes
firebase deploy --only firestore:rules,firestore:indexes,storage
```

---

## 5. Active vs. Inactive Backend Reference
## 5. Exclusively Firebase Backend

- **Active Backend**: Firebase (Cloud Firestore, Firebase Authentication, Firebase Storage) is the active and operational backend for Miora.
- **Inactive Reference**: The Supabase schema located at `supabase/migrations/20260919175959_miora_schema.sql` is **inactive** and not connected to the running application. It is preserved solely as an architectural reference for data modeling, ownership structures, and workspace RLS logic.
Miora is built entirely on **Firebase** (Cloud Firestore, Firebase Authentication, and Firebase Storage). All server-side authorization, database persistence, and file storage are natively handled by Firebase services and guarded by `firestore.rules` and `storage.rules`. No legacy backend systems or external database dependencies exist.

---

## 6. Secret Exposure Prevention & Automated Scanning

To prevent sensitive credentials and private keys from being accidentally committed:
- **`.gitignore` Enforcements**: Explicitly ignores `.env`, `.env*.local`, `credentials.json`, `google-services.json`, `GoogleService-Info.plist`, `*.keystore`, `*.jks`, `*.p12`, and `*.mobileprovision` generated during `expo prebuild` or `eas credentials`.
- **Pre-Commit Secret Scan**: An automated secret verification script is registered in `package.json`:
  ```bash
  npm run check:secrets
  ```
  Developers and CI pipelines must run `npm run check:secrets` to confirm no credentials or secret files are tracked in Git.

---

## 7. Dependency Pin Integrity

All project dependencies have been verified against the official npm registry (`registry.npmjs.org`):
- `typescript` `~6.0.3` (verified published release)
- `@types/node` `^26.6.2` (verified published release)
- `react` / `react-dom` `19.2.3` (verified published release)
- `react-native` `0.86.3` (verified published release)
- `expo` `~57.0.0` (verified published release)

Install-time scripts remain guarded by the `allowScripts` allowlist in `package.json`.

---

## 8. Web Client Content Security Policy & PII Protection

### Content Security Policy (CSP)
A strict `Content-Security-Policy` meta header is enforced in `index.html`:
- **`script-src 'self'`**: Execution is strictly restricted to the application's own origin; no untrusted third-party scripts or inline executable blocks are permitted.
- **`connect-src`**: Whitelists only Firebase Authentication endpoints (`identitytoolkit.googleapis.com`, `securetoken.googleapis.com`), Firestore (`firestore.googleapis.com`), Firebase Realtime / WebChannel endpoints, and Firebase Storage.
- **`frame-src`**: Whitelists `accounts.google.com` and Firebase auth domains to support Google Sign-In popups and redirect flows.
- **`style-src` / `font-src`**: Restricts stylesheets to `'self'`, `'unsafe-inline'` (for React Native Web style injection), and Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`).

### Production Error Logging & PII Sanitization
In `src/context/AuthContext.tsx`:
- Verbose error dumps are gated behind `isDev` (`__DEV__`).
- In production builds, error logs are sanitized to output only error codes or generic descriptions, preventing accidental exposure of tokens, email addresses, or user personal identifiers in browser or device logs.

