import Groq from 'groq-sdk';
import { verifyFirebaseIdToken } from './_lib/firebaseAdmin.js';
import { extractBearerToken, validateChatPayload } from './_lib/validation.js';

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

const SYSTEM_PROMPT = [
  'You are AI Chat, a helpful, accurate, and thoughtful AI assistant.',
  'Provide clear, well-structured answers.',
  'Use Markdown formatting where helpful, and always specify the programming language on fenced code blocks.',
].join(' ');

/**
 * Default Groq completion caller using the official groq-sdk.
 * @param {{ messages: Array<{ role: string, content: string }>, model: string }} params
 */
async function defaultCreateCompletion({ messages, model }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const error = new Error('GROQ_API_KEY environment variable is missing.');
    error.code = 'SERVER_CONFIG_ERROR';
    throw error;
  }

  const groq = new Groq({ apiKey: apiKey.trim() });
  return groq.chat.completions.create({
    model,
    messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
    temperature: 0.7,
    max_tokens: 2048,
  });
}

/**
 * Safely parses request body across Vercel Node runtime and local dev middleware.
 * @param {import('http').IncomingMessage & { body?: unknown }} req
 */
async function parseBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body);
    }
    return req.body;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return null;
  return JSON.parse(raw);
}

/**
 * Sends a JSON response cleanly for both Vercel res helpers and raw Node ServerResponse.
 * @param {any} res
 * @param {number} statusCode
 * @param {Record<string, unknown>} payload
 */
function sendJson(res, statusCode, payload) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(statusCode).json(payload);
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

/**
 * Factory for the /api/chat handler (supports dependency injection for automated tests).
 */
export function createChatHandler(deps = {}) {
  const verifyToken = deps.verifyToken || verifyFirebaseIdToken;
  const createCompletion = deps.createCompletion || defaultCreateCompletion;

  return async function chatHandler(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'OPTIONS') {
      res.setHeader('Allow', 'POST, OPTIONS');
      return sendJson(res, 200, { ok: true });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    }

    // 1. Authenticate caller via Firebase ID token
    const token = extractBearerToken(req.headers?.authorization);
    if (!token) {
      return sendJson(res, 401, {
        error: 'Unauthorized: Missing or malformed Authorization Bearer token.',
      });
    }

    let decodedToken;
    try {
      decodedToken = await verifyToken(token);
    } catch (err) {
      if (err?.code === 'SERVER_CONFIG_ERROR') {
        console.error('[api/chat] Auth configuration error:', err.message);
        return sendJson(res, 500, {
          error: err.publicHint
            ? `Server authentication is not configured properly (${err.publicHint})`
            : 'Server authentication is not configured properly.',
        });
      }
      return sendJson(res, 401, {
        error: 'Unauthorized: Invalid or expired authentication token.',
      });
    }

    if (!decodedToken?.uid) {
      return sendJson(res, 401, { error: 'Unauthorized: Unable to verify user identity.' });
    }

    // 2. Parse & validate request body
    let body;
    try {
      body = await parseBody(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON request body.' });
    }

    const validation = validateChatPayload(body);
    if (!validation.valid) {
      return sendJson(res, 400, { error: validation.error });
    }

    // 3. Call Groq API
    const model = (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim();
    try {
      const completion = await createCompletion({
        messages: validation.messages,
        model,
        uid: decodedToken.uid,
      });

      const reply = completion?.choices?.[0]?.message?.content?.trim();
      if (!reply) {
        return sendJson(res, 502, {
          error: 'The AI service returned an empty response. Please try again.',
        });
      }

      return sendJson(res, 200, {
        reply,
        model: completion?.model || model,
        usage: completion?.usage || null,
      });
    } catch (err) {
      if (err?.code === 'SERVER_CONFIG_ERROR') {
        console.error('[api/chat] Groq configuration error:', err.message);
        return sendJson(res, 500, {
          error: 'AI service is not configured on the server.',
        });
      }

      const status = err?.status || err?.statusCode;
      console.error('[api/chat] Groq API error:', status || '', err?.message || err);

      if (status === 429) {
        return sendJson(res, 429, {
          error: 'AI service rate limit reached. Please wait a moment and try again.',
        });
      }

      if (status === 400) {
        return sendJson(res, 400, {
          error: 'The request could not be processed by the AI model.',
        });
      }

      return sendJson(res, 502, {
        error: 'Failed to generate AI response. Please try again shortly.',
      });
    }
  };
}

export default createChatHandler();
