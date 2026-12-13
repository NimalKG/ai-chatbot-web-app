export const MAX_HISTORY_MESSAGES = 20;
export const MAX_MESSAGE_CHARS = 16000;
export const MAX_REQUEST_MESSAGES = 100;

const ALLOWED_ROLES = new Set(['user', 'assistant']);

/**
 * Extracts a Bearer token from an Authorization header string.
 * @param {string | undefined} authHeader
 * @returns {string | null}
 */
export function extractBearerToken(authHeader) {
  if (typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+([^\s]+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Validates and normalizes incoming chat messages for Groq completion.
 * @param {unknown} body
 * @returns {{ valid: true, messages: Array<{ role: 'user' | 'assistant', content: string }> } | { valid: false, error: string }}
 */
export function validateChatPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const { messages } = body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return { valid: false, error: 'Messages must be a non-empty array.' };
  }

  if (messages.length > MAX_REQUEST_MESSAGES) {
    return {
      valid: false,
      error: `Too many messages in payload (maximum ${MAX_REQUEST_MESSAGES}).`,
    };
  }

  const normalized = [];
  for (let i = 0; i < messages.length; i += 1) {
    const item = messages[i];
    if (!item || typeof item !== 'object') {
      return { valid: false, error: `Message at index ${i} must be an object.` };
    }

    const { role, content } = item;
    if (!ALLOWED_ROLES.has(role)) {
      return {
        valid: false,
        error: `Message at index ${i} has invalid role. Allowed roles: user, assistant.`,
      };
    }

    if (typeof content !== 'string') {
      return { valid: false, error: `Message at index ${i} content must be a string.` };
    }

    const trimmed = content.trim();
    if (!trimmed) {
      return { valid: false, error: `Message at index ${i} cannot be empty.` };
    }

    if (trimmed.length > MAX_MESSAGE_CHARS) {
      return {
        valid: false,
        error: `Message at index ${i} exceeds the maximum length of ${MAX_MESSAGE_CHARS} characters.`,
      };
    }

    normalized.push({ role, content: trimmed });
  }

  const lastMessage = normalized[normalized.length - 1];
  if (lastMessage.role !== 'user') {
    return { valid: false, error: 'The latest message must be from the user.' };
  }

  // Keep only the most recent window of conversation messages to stay within model context bounds
  const windowed = normalized.slice(-MAX_HISTORY_MESSAGES);
  return { valid: true, messages: windowed };
}
