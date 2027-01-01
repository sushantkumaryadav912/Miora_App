# Security & Audit Summary

> Last updated: 2027-01-01 · Project: `miora-67ffd`

## Implemented Security Controls

1. **Hardened Firestore Rules ([firestore.rules](../firestore.rules)) — Deployed Live**
   - Default deny on all unmatched paths.
   - Removed broad `allow read, write: if isOwner(uid);` overrides that previously bypassed field-level validation.
   - Enforces `affectedKeys().hasOnly(...)` whitelists, non-negative numbers, and enum checks on `users/{uid}`, `categories`, `transactions`, `recurring`, `goals`, `debts`, and `support_tickets`.
   - Allows omitted `payment_method` safely on transaction creation.
   - Restricts `workspaces/{workspaceId}/members` writes to workspace owners (`get(...).data.ownerId == request.auth.uid`), preventing self-join privilege escalation.
2. **Hardened Storage Rules ([storage.rules](../storage.rules))**
   - Closed the `isOwner(request.auth.uid)` bypass on `workspaces/{workspaceId}/...` (now owner-only).
3. **Secret Hygiene**
   - Removed `EXPO_PUBLIC_GITHUB_CLIENT_SECRET` from `src/screens/AuthScreen.tsx`, `.env`, `.env.example`, and all 3 profiles in `eas.json`.
   - Verified `git grep CLIENT_SECRET` returns **0** matches.
   - `.env` is gitignored and confirmed **not** tracked by Git.
   - Cloudinary uploads use an **unsigned preset** — no API secret ships in client code.
4. **Media & Transport Hardening**
   - [Avatar.tsx](../src/components/ui/Avatar.tsx) rejects cleartext `http://` URLs.
   - [SlideToConfirm.tsx](../src/components/SlideToConfirm.tsx) + [ProfileScreen.tsx](../src/screens/ProfileScreen.tsx) require typing `DELETE`, full slide gesture, and fresh login verification (`deleteUser(user)`) **before** wiping Firestore data.
5. **Dependencies**
   - Restored `expo` to `^58.0.0`, aligned `vite` to `^5.4.21`, removed unused server-side `cloudinary` Node SDK.
   - Safe `npm audit fix` reduced advisories from **24 → 10**. The remaining 10 are non-runtime/transitive (`react-native-svg` CSS selector parser with no upstream fix, dev-only `esbuild`/`vite`, and build-time `@expo/fingerprint` `minimatch`).

## Remaining Manual / Future Actions

1. **Rotate the old GitHub OAuth Client Secret** in GitHub Developer Settings (previously stored in `.env` and `eas.json`).
2. **Enable Firebase App Check** (Play Integrity on Android, DeviceCheck on iOS, reCAPTCHA on Web) before public launch.
3. **Backend / Cloud Functions (Future):**
   - Server-side GitHub OAuth code→token exchange.
   - Signed Cloudinary asset deletion when avatars are replaced or accounts are deleted.
   - Server-side push notifications & optional LLM recap generation.
4. **Optional:** Add `@firebase/rules-unit-testing` tests against the local Firestore Emulator.

## Known Architectural Drawbacks / Trade-offs

| Area | Trade-off |
|---|---|
| Manual-only logging | Zero bank/SMS permissions needed, but relies on user habit to log transactions. |
| No backend server | Lower cost & simpler ops, but cannot hold secrets, run signed Cloudinary deletes, or send server-triggered pushes. |
| Unsigned Cloudinary preset | Simple client uploads, but `cloud_name` and preset name are visible in requests (mitigate via Cloudinary Console format/size limits). |
| Local 11 PM notifications | Works offline on Android/iOS, but not reliable on web. |
| Isolated multi-currency | Zero FX error or API dependency, but no combined cross-currency net-worth total. |
