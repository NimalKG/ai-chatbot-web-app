const MAX_TITLE_LENGTH = 48;

/**
 * Generates a clean conversation title from the user's first message.
 * @param {string} message
 * @returns {string}
 */
export function generateConversationTitle(message) {
  if (typeof message !== 'string') return 'New Chat';
  const singleLine = message.replace(/\s+/g, ' ').trim();
  if (!singleLine) return 'New Chat';
  if (singleLine.length <= MAX_TITLE_LENGTH) return singleLine;
  return `${singleLine.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`;
}

/**
 * Extracts initials (up to 2 characters) from a user's name or email.
 * @param {string | null | undefined} displayName
 * @param {string | null | undefined} email
 * @returns {string}
 */
export function getUserInitials(displayName, email) {
  const source = (displayName || '').trim();
  if (source) {
    const parts = source.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  if (email && email.trim()) {
    return email.trim()[0].toUpperCase();
  }
  return 'U';
}

/**
 * Extracts first name for friendly greeting.
 * @param {string | null | undefined} displayName
 * @param {string | null | undefined} email
 * @returns {string}
 */
export function getFirstName(displayName, email) {
  const trimmed = (displayName || '').trim();
  if (trimmed) {
    return trimmed.split(/\s+/)[0];
  }
  if (email && email.includes('@')) {
    return email.split('@')[0];
  }
  return 'there';
}

/**
 * Converts a Firestore Timestamp, Date, or number into milliseconds.
 * @param {any} value
 * @returns {number}
 */
export function toMillis(value) {
  if (!value) return Date.now();
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return Date.now();
}

/**
 * Groups sorted conversations into friendly date buckets (Today, Yesterday, Previous 7 Days, Older).
 * @param {Array<{ id: string, updatedAt?: any }>} conversations
 * @param {number} [nowMs]
 */
export function groupConversationsByDate(conversations, nowMs = Date.now()) {
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const yesterdayMs = todayMs - 86400000;
  const sevenDaysMs = todayMs - 7 * 86400000;

  const groups = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    Older: [],
  };

  for (const conv of conversations) {
    const updated = toMillis(conv.updatedAt);
    if (updated >= todayMs) {
      groups.Today.push(conv);
    } else if (updated >= yesterdayMs) {
      groups.Yesterday.push(conv);
    } else if (updated >= sevenDaysMs) {
      groups['Previous 7 Days'].push(conv);
    } else {
      groups.Older.push(conv);
    }
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}
