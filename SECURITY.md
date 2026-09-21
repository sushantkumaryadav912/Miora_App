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

```json
{
  "firestore": {
    "rules": "firestore.rules"
  },
  "storage": {
    "rules": "storage.rules"
  }
}
```

### Deployment Commands

To deploy security rules to your active Firebase project:

```bash
# Authenticate (if not already logged in)
firebase login

# Select target project environment
firebase use <project-id-or-alias>

# Deploy both Firestore and Storage rules
firebase deploy --only firestore:rules,storage

# Or deploy individually
firebase deploy --only firestore:rules
firebase deploy --only storage
```

---

## 5. Active vs. Inactive Backend Reference
## 5. Exclusively Firebase Backend

- **Active Backend**: Firebase (Cloud Firestore, Firebase Authentication, Firebase Storage) is the active and operational backend for Miora.
- **Inactive Reference**: The Supabase schema located at `supabase/migrations/20260919175959_miora_schema.sql` is **inactive** and not connected to the running application. It is preserved solely as an architectural reference for data modeling, ownership structures, and workspace RLS logic.
Miora is built entirely on **Firebase** (Cloud Firestore, Firebase Authentication, and Firebase Storage). All server-side authorization, database persistence, and file storage are natively handled by Firebase services and guarded by `firestore.rules` and `storage.rules`. No legacy backend systems or external database dependencies exist.

