import { describe, expect, it, vi } from 'vitest';
import { createChatHandler } from '../api/chat.js';
import { parseServiceAccountString } from '../api/_lib/firebaseAdmin.js';
import { MAX_HISTORY_MESSAGES, extractBearerToken, validateChatPayload } from '../api/_lib/validation.js';

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('Backend API Validation & Security (/api/chat)', () => {
  it('extracts Bearer token cleanly and rejects malformed headers', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(extractBearerToken('bearer token123')).toBe('token123');
    expect(extractBearerToken('Basic abc')).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();
  });

  it('validates chat payload and enforces message history limit', () => {
    expect(validateChatPayload(null).valid).toBe(false);
    expect(validateChatPayload({ messages: [] }).valid).toBe(false);
    expect(
      validateChatPayload({ messages: [{ role: 'user', content: '   ' }] }).valid
    ).toBe(false);
    expect(
      validateChatPayload({ messages: [{ role: 'assistant', content: 'hi' }] }).valid
    ).toBe(false);

    const manyMessages = Array.from({ length: 30 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'assistant' : 'user',
      content: `Message ${idx}`,
    }));
    // Ensure last message is user
    manyMessages[manyMessages.length - 1] = { role: 'user', content: 'Latest question' };
    const result = validateChatPayload({ messages: manyMessages });
    expect(result.valid).toBe(true);
    expect(result.messages).toHaveLength(MAX_HISTORY_MESSAGES);
    expect(result.messages[result.messages.length - 1].content).toBe('Latest question');
  });

  it('rejects non-POST HTTP methods with 405', async () => {
    const handler = createChatHandler({
      verifyToken: vi.fn(),
      createCompletion: vi.fn(),
    });
    const res = createMockRes();
    await handler({ method: 'GET', headers: {} }, res);
    expect(res.statusCode).toBe(405);
  });

  it('rejects unauthenticated requests without token with HTTP 401', async () => {
    const handler = createChatHandler({
      verifyToken: vi.fn(),
      createCompletion: vi.fn(),
    });
    const res = createMockRes();
    await handler({ method: 'POST', headers: {}, body: { messages: [{ role: 'user', content: 'Hi' }] } }, res);
    expect(res.statusCode).toBe(401);
    expect(res.body.error).toMatch(/Unauthorized/i);
  });

  it('rejects invalid or expired Firebase ID tokens with HTTP 401', async () => {
    const handler = createChatHandler({
      verifyToken: vi.fn().mockRejectedValue(new Error('auth/id-token-expired')),
      createCompletion: vi.fn(),
    });
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer expired-token' },
        body: { messages: [{ role: 'user', content: 'Hello' }] },
      },
      res
    );
    expect(res.statusCode).toBe(401);
  });

  it('returns 400 for invalid payloads from authenticated users', async () => {
    const handler = createChatHandler({
      verifyToken: vi.fn().mockResolvedValue({ uid: 'user-123' }),
      createCompletion: vi.fn(),
    });
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token' },
        body: { messages: [{ role: 'user', content: '   ' }] },
      },
      res
    );
    expect(res.statusCode).toBe(400);
  });

  it('forwards conversation context to Groq and returns AI reply on valid request', async () => {
    const mockCreateCompletion = vi.fn().mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      choices: [{ message: { content: 'Closures let inner functions remember outer scope.' } }],
      usage: { total_tokens: 42 },
    });

    const handler = createChatHandler({
      verifyToken: vi.fn().mockResolvedValue({ uid: 'user-123' }),
      createCompletion: mockCreateCompletion,
    });

    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token' },
        body: {
          messages: [
            { role: 'user', content: 'What is JS?' },
            { role: 'assistant', content: 'JavaScript is a programming language.' },
            { role: 'user', content: 'Explain closures in it.' },
          ],
        },
      },
      res
    );

    expect(res.statusCode).toBe(200);
    expect(res.body.reply).toBe('Closures let inner functions remember outer scope.');
    expect(mockCreateCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: 'user-123',
        messages: [
          { role: 'user', content: 'What is JS?' },
          { role: 'assistant', content: 'JavaScript is a programming language.' },
          { role: 'user', content: 'Explain closures in it.' },
        ],
      })
    );
  });

  it('maps Groq 429 rate limit errors cleanly without leaking internals', async () => {
    const rateErr = new Error('Rate limit');
    rateErr.status = 429;
    const handler = createChatHandler({
      verifyToken: vi.fn().mockResolvedValue({ uid: 'user-123' }),
      createCompletion: vi.fn().mockRejectedValue(rateErr),
    });
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token' },
        body: { messages: [{ role: 'user', content: 'Hello' }] },
      },
      res
    );
    expect(res.statusCode).toBe(429);
    expect(res.body.error).toMatch(/rate limit/i);
  });

  it('parses FIREBASE_SERVICE_ACCOUNT from raw, quoted, prefixed, and base64 formats', () => {
    const sample = JSON.stringify({
      project_id: 'demo-proj',
      client_email: 'bot@demo-proj.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n',
    });

    expect(parseServiceAccountString(sample)?.project_id).toBe('demo-proj');
    expect(parseServiceAccountString(`'${sample}'`)?.project_id).toBe('demo-proj');
    expect(parseServiceAccountString(`FIREBASE_SERVICE_ACCOUNT=${sample}`)?.project_id).toBe(
      'demo-proj'
    );
    expect(
      parseServiceAccountString(Buffer.from(sample, 'utf8').toString('base64'))?.project_id
    ).toBe('demo-proj');

    const multilineRaw = `{
  "project_id": "demo-proj",
  "client_email": "bot@demo-proj.iam.gserviceaccount.com",
  "private_key": "-----BEGIN PRIVATE KEY-----
ABC
-----END PRIVATE KEY-----
"
}`;
    expect(parseServiceAccountString(multilineRaw)?.project_id).toBe('demo-proj');
  });
});
