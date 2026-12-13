const FIREBASE_AUTH_ERROR_MAP = {
  'auth/invalid-credential': 'Invalid email or password. Please check your credentials and try again.',
  'auth/user-not-found': 'No account found with this email address.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in instead.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/weak-password': 'Password is too weak. Please use at least 6 characters.',
  'auth/too-many-requests': 'Too many unsuccessful attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Please check your internet connection and try again.',
  'auth/user-disabled': 'This account has been disabled. Please contact support.',
  'auth/operation-not-allowed': 'Email/Password sign-in is not enabled in Firebase Authentication.',
  'auth/requires-recent-login': 'Please sign in again to complete this action.',
};

/**
 * Translates Firebase Auth and API errors into clean user-facing messages.
 * @param {unknown} error
 * @param {string} fallback
 * @returns {string}
 */
export function getFriendlyErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;

  if (typeof error === 'string') {
    return error;
  }

  const code = error.code;
  if (code && FIREBASE_AUTH_ERROR_MAP[code]) {
    return FIREBASE_AUTH_ERROR_MAP[code];
  }

  if (typeof error.message === 'string' && error.message.trim()) {
    // Strip raw Firebase prefix noise if an unmapped Firebase error comes through
    const cleaned = error.message.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?$/i, '');
    return cleaned || fallback;
  }

  return fallback;
}
