# Miora — Full Security, Encryption, Offline & APK Hardening Assessment

> **Date:** 2027-01-01 · **Project:** `miora-67ffd` · **Scope:** Codebase, Firebase Rules, Encryption, Offline Sync, and Android APK Anti-Tampering

---

## 1. Executive Summary

| Check | Status | Verdict |
|---|---|---|
| **Firestore Security Rules** | Deployed live (`miora-67ffd`) | ✅ **Hardened** — default deny, strict ownership, field whitelists, no self-join escalation |
| **Client Secrets Hygiene** | Verified (`git grep CLIENT_SECRET` = 0) | ✅ **Fixed in repo** — still **rotate** old GitHub secret on GitHub.com |
| **Encryption in Transit** | HTTPS/TLS everywhere; `http://` blocked | ✅ **Strong** |
| **Encryption at Rest (Cloud)** | Google Cloud (Firestore) + Cloudinary | ✅ **Strong** (AES-256 managed encryption) |
| **Encryption on Device** | `AsyncStorage` (Auth tokens only) | ⚠️ **Not encrypted** (Android `allowBackup` now set to `false`) |
| **Offline Persistence & Sync** | Web: IndexedDB enabled · Native: Memory only | ⚠️ **Partial** — native loses unsynced writes if app is killed offline |
| **APK Anti-Tampering** | `allowBackup: false` set; App Check not yet enabled | ⚠️ **Needs Play Integrity / App Check + R8** for production APK |
| **Dependency Vulnerabilities** | `npm audit`: 10 remaining (down from 24) | ✅ **No known exploitable runtime advisories** |
| **CodeRabbit CLI Review** | Completed on 27 files (20 findings triaged) | ✅ **9 real bugs fixed**, remaining are server-side future items |

---

## 2. Offline Storage & Sync Verification

### What happens right now when you go offline?

| Platform | Behavior While App Stays Open | Behavior If App Is Killed Offline | Auto-Sync When Back Online |
|---|---|---|---|
| **Web (Vite / Browser)** | ✅ Reads cached data & queues writes in **IndexedDB** (`persistentLocalCache`) | ✅ **Preserved** in browser IndexedDB | ✅ **Auto-syncs** on reconnect |
| **Android / iOS (Expo Go / JS SDK)** | ✅ Works **in memory** while app stays open | ❌ **Lost** (Firestore JS SDK uses `memoryLocalCache()` on React Native) | ✅ Syncs **only if app wasn't killed** |

### Why?
- [src/lib/firebase.ts](../src/lib/firebase.ts) uses the Firebase **JS SDK**. IndexedDB only exists on Web — not on React Native.
- Only **Auth session persistence** uses `AsyncStorage`.

### How to get 100% durable offline + auto-sync on Android/iOS
- **Option A (Recommended for EAS APK/IPA):** Switch to `@react-native-firebase/firestore` (native SQLite offline persistence + background auto-sync; requires EAS build, not Expo Go).
- **Option B (Works in Expo Go):** Add an explicit local write queue backed by `expo-sqlite` or `AsyncStorage` that replays pending `addDoc`/`updateDoc`/`deleteDoc` operations when connectivity returns.

---

## 3. Data Encryption Audit

| Layer | Current Status | Risk / Recommendation |
|---|---|---|
| **Network (In Transit)** | All Firebase (`googleapis.com`), Auth, and Cloudinary (`api.cloudinary.com`, `res.cloudinary.com`) calls use **TLS / HTTPS**. `Avatar.tsx` blocks `http://` URLs. | ✅ Strong. |
| **Cloud (At Rest)** | Firestore & Cloudinary encrypt stored data at rest (AES-256 managed by Google Cloud / Cloudinary). | ✅ Strong. |
| **On-Device Storage** | Firebase Auth session tokens are stored in **`AsyncStorage` (unencrypted)**. | ⚠️ On a **rooted** phone, an attacker can read `AsyncStorage`. Setting `android.allowBackup: false` (applied in `app.json`) prevents non-root ADB/cloud backup extraction. For maximum protection, add **biometric/PIN app lock** and migrate sensitive local tokens to `expo-secure-store` (Android Keystore / iOS Keychain). |

---

## 4. APK Anti-Tampering & Anti-Patching Guide

> **Honest security reality:** **No Android APK can be made 100% unpatchable** on the client side alone — anyone with physical access to a rooted device can inspect or repackage an APK. Real protection combines **making patching hard** + **making patched APKs useless against your backend**:

1. **Applied now in [app.json](../app.json):**
   - `"allowBackup": false` — prevents extracting app data/tokens via `adb backup` or cloud backups.
2. **Release Signing (EAS):**
   - Always distribute APKs signed with your **private release keystore** (never debug keys). A modified/repackaged APK must be re-signed with a different key, breaking signature identity and update compatibility.
3. **R8 / ProGuard Obfuscation (recommended for production EAS build):**
   - Install `expo-build-properties` and enable in `app.json` plugins:
     ```json
     ["expo-build-properties", {
       "android": {
         "enableProguardInReleaseBuilds": true,
         "enableShrinkResourcesInReleaseBuilds": true
       }
     }]
     ```
   - Minifies, shrinks, and obfuscates native/Java/Kotlin bytecode.
4. **Firebase App Check with Play Integrity API (Strongest Anti-Tamper Control):**
   - Verifies that every Firestore/Auth request genuinely came from **your unmodified, Play-signed APK** on a genuine Android device.
   - If someone patches/repackages the APK and tries to run it, **Play Integrity fails and Firebase rejects their requests server-side**.
5. **Server-Side Enforcement (Already Live):**
   - Hardened `firestore.rules` deployed on `miora-67ffd` ensures even a completely modified client can **never** read/write another user's data, bypass field whitelists, submit negative amounts, or self-join workspaces.

---

## 5. Remaining Warnings & Action Items

| Priority | Item | Action Needed |
|---|---|---|
| **Critical** | Rotate old GitHub OAuth Client Secret | Regenerate it in GitHub Developer Settings (previously committed in `eas.json` / `.env`, now removed from both). |
| **High** | Enable **Firebase App Check** (Play Integrity) | Protects `miora-67ffd` from patched/scripted APKs. |
| **High** | Enable **R8/ProGuard** for Android release APKs | Add `expo-build-properties` when moving to EAS release builds. |
| **Medium** | Durable Native Offline Persistence | Migrate to `@react-native-firebase/firestore` or add a local `AsyncStorage`/`expo-sqlite` write queue if offline-after-restart is required on mobile. |
| **Medium** | Unsigned Cloudinary Preset Limits | Restrict `miora_avatars` in Cloudinary Console (formats, max file size, incoming dimension cap). |
| **Low** | Server-side Cleanup & OAuth | Future Cloud Functions for signed Cloudinary avatar deletion on account delete and GitHub OAuth token exchange. |
