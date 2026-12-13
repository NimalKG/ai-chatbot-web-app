import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function createConfigError(message, publicHint) {
  const error = new Error(message);
  error.code = 'SERVER_CONFIG_ERROR';
  error.publicHint = publicHint;
  return error;
}

function tryParseJson(candidate) {
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

/**
 * Attempts to parse FIREBASE_SERVICE_ACCOUNT across common Vercel / .env paste formats:
 * - Standard single-line JSON
 * - JSON wrapped in matching single or double quotes
 * - Whole-line copy including "FIREBASE_SERVICE_ACCOUNT="
 * - Multi-line JSON with raw newlines inside string values
 * - Base64-encoded JSON
 * @param {string} raw
 */
export function parseServiceAccountString(raw) {
  let text = raw.trim();

  // Handle accidental copy of "FIREBASE_SERVICE_ACCOUNT=..." (with optional spaces)
  text = text.replace(/^FIREBASE_SERVICE_ACCOUNT\s*=\s*/, '');

  // Strip matching outer quotes if pasted from .env / shell
  if (
    (text.startsWith("'") && text.endsWith("'")) ||
    (text.startsWith('"') && text.endsWith('"'))
  ) {
    text = text.slice(1, -1).trim();
  }

  // Handle escaped quotes if JSON was copied from an escaped string literal
  if (text.startsWith('{\\"')) {
    text = text.replace(/\\"/g, '"');
  }

  let parsed = tryParseJson(text);

  // Try base64 decode if it doesn't parse as JSON directly
  if (!parsed && !text.startsWith('{')) {
    try {
      const decoded = Buffer.from(text, 'base64').toString('utf8').trim();
      parsed = tryParseJson(decoded);
    } catch {
      parsed = null;
    }
  }

  // Try escaping raw newlines inside JSON string literals if multi-line JSON was pasted with literal newlines
  if (!parsed) {
    const normalizedNewlines = text
      .replace(/\r\n/g, '\n')
      .replace(/"([^"\\]|\\.)*"/g, (match) => match.replace(/\n/g, '\\n'));
    parsed = tryParseJson(normalizedNewlines);
  }

  // Handle double-JSON-encoded string (e.g. "\"{\\\"type\\\":...}\"")
  if (typeof parsed === 'string') {
    parsed = tryParseJson(parsed);
  }

  return parsed && typeof parsed === 'object' ? parsed : null;
}

/**
 * Parses Firebase Admin service account credentials from environment variables.
 * Supports FIREBASE_SERVICE_ACCOUNT (JSON or base64) or individual FIREBASE_* fallback vars.
 * @returns {import('firebase-admin').ServiceAccount}
 */
export function parseServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  let parsed = null;

  if (raw && raw.trim()) {
    parsed = parseServiceAccountString(raw);
    if (!parsed) {
      throw createConfigError(
        'FIREBASE_SERVICE_ACCOUNT is not valid JSON.',
        'FIREBASE_SERVICE_ACCOUNT is not valid JSON.'
      );
    }
  } else if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    parsed = {
      project_id: process.env.FIREBASE_PROJECT_ID.trim(),
      client_email: process.env.FIREBASE_CLIENT_EMAIL.trim(),
      private_key: process.env.FIREBASE_PRIVATE_KEY,
    };
  } else {
    throw createConfigError(
      'FIREBASE_SERVICE_ACCOUNT environment variable is missing.',
      'FIREBASE_SERVICE_ACCOUNT environment variable is missing.'
    );
  }

  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    throw createConfigError(
      'FIREBASE_SERVICE_ACCOUNT is missing required credential fields.',
      'FIREBASE_SERVICE_ACCOUNT is missing required fields (project_id, client_email, private_key).'
    );
  }

  // Normalize escaped newlines (including double-escaped \\n) in private_key
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key
      .replace(/\\\\n/g, '\n')
      .replace(/\\n/g, '\n');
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
