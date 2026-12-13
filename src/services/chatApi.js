const MAX_CONTEXT_MESSAGES = 20;

/**
 * Sends conversation messages to the protected Vercel serverless endpoint (/api/chat).
 * Never calls Groq directly from the browser.
 *
 * @param {{ messages: Array<{ role: 'user' | 'assistant', content: string }>, idToken: string, signal?: AbortSignal }} params
 * @returns {Promise<{ reply: string, model?: string, usage?: object | null }>}
 */
export async function sendChatMessage({ messages, idToken, signal }) {
  if (!idToken) {
    throw new Error('Authentication token is missing. Please sign in again.');
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error('Cannot send an empty message.');
  }

  const sanitizedContext = messages
    .slice(-MAX_CONTEXT_MESSAGES)
    .map((m) => ({
      role: m.role,
      content: typeof m.content === 'string' ? m.content.trim() : '',
    }))
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.length > 0);

  if (sanitizedContext.length === 0) {
    throw new Error('Cannot send an empty message.');
  }

  let response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ messages: sanitizedContext }),
      signal,
    });
  } catch (networkError) {
    if (networkError?.name === 'AbortError') {
      throw networkError;
    }
    throw new Error('Network error while contacting the AI server. Please check your connection.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(
      data?.error || `Request failed with status ${response.status}. Please try again.`
    );
    error.status = response.status;
    throw error;
  }

  if (!data?.reply) {
    throw new Error('Received an invalid response from the AI server.');
  }

  return data;
}
