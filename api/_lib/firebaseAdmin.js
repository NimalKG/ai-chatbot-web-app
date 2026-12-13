import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

/**
 * Parses FIREBASE_SERVICE_ACCOUNT from environment variables.
 * Supports raw JSON string or JSON with escaped newlines in private_key.
 * @returns {import('firebase-admin').ServiceAccount}
 */
export function parseServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw || !raw.trim()) {
    const error = new Error('FIREBASE_SERVICE_ACCOUNT environment variable is missing.');
    error.code = 'SERVER_CONFIG_ERROR';
    throw error;
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const error = new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON.');
    error.code = 'SERVER_CONFIG_ERROR';
    throw error;
  }

  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    const error = new Error('FIREBASE_SERVICE_ACCOUNT is missing required credential fields.');
    error.code = 'SERVER_CONFIG_ERROR';
    throw error;
  }

  // Normalize escaped newlines that often occur in single-line env vars
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }

  return parsed;
}

/**
 * Returns a singleton Firebase Admin Auth instance.
 * @returns {import('firebase-admin/auth').Auth}
 */
export function getFirebaseAdminAuth() {
  if (getApps().length === 0) {
    const serviceAccount = parseServiceAccount();
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id,
    });
  }
  return getAuth(getApp());
}

/**
 * Verifies a Firebase ID token from the Authorization header.
 * @param {string} idToken
 * @returns {Promise<import('firebase-admin/auth').DecodedIdToken>}
 */
export async function verifyFirebaseIdToken(idToken) {
  const adminAuth = getFirebaseAdminAuth();
  return adminAuth.verifyIdToken(idToken, true);
}
