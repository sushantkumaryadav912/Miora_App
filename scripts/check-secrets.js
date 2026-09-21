#!/usr/bin/env node

/**
 * Secret Exposure Pre-Commit & CI Checker
 *
 * Verifies that no sensitive files (.env, keystores, service plists,
 * credentials, or provisioning profiles) are tracked in the Git repository.
 */

import { execSync } from 'node:child_process';

const FORBIDDEN_PATTERNS = [
  // Environment files (except .env.example)
  /(^|\/)\.env(?!\.example)(\..+)?$/i,
  // Google / Firebase service account & credentials
  /(^|\/)google-services\.json$/i,
  /(^|\/)GoogleService-Info\.plist$/i,
  /(^|\/)credentials\.json$/i,
  /(^|\/)serviceAccountKey.*\.json$/i,
  /(^|\/)firebase-debug.*\.log$/i,
  // Signing keys and keystores
  /\.keystore$/i,
  /\.jks$/i,
  /\.p12$/i,
  /\.mobileprovision$/i,
  // Private keys
  /(^|\/)id_rsa(\.pub)?$/i,
  /(^|\/)id_ed25519(\.pub)?$/i,
  /\.pem$/i,
];

try {
  const trackedFiles = execSync('git ls-files', { encoding: 'utf8' })
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean);

  const violations = [];

  for (const file of trackedFiles) {
    for (const pattern of FORBIDDEN_PATTERNS) {
      if (pattern.test(file)) {
        violations.push({ file, pattern: pattern.toString() });
        break;
      }
    }
  }

  if (violations.length > 0) {
    console.error('\n🚨 SECRET EXPOSURE CHECK FAILED 🚨');
    console.error('The following sensitive or credential files are currently tracked in Git:\n');
    violations.forEach(({ file, pattern }) => {
      console.error(`  - ${file} (matched: ${pattern})`);
    });
    console.error('\nPlease untrack them immediately using `git rm --cached <file>` and verify .gitignore.\n');
    process.exit(1);
  }

  console.log('✅ Secret scan passed: No secrets or credentials tracked in repository.');
  process.exit(0);
} catch (error) {
  console.error('Error running git secret check:', error.message);
  process.exit(1);
}

