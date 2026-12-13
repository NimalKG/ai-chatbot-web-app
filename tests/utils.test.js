import { describe, expect, it } from 'vitest';
import {
  generateConversationTitle,
  getFirstName,
  getUserInitials,
  groupConversationsByDate,
} from '../src/utils/formatters';
import { validateLoginForm, validateSignupForm } from '../src/utils/validation';
import { getFriendlyErrorMessage } from '../src/utils/errorMessages';

describe('Utility & Validation Helpers', () => {
  it('generates clean conversation titles from first user message', () => {
    expect(generateConversationTitle('  Hello\n  AI   world  ')).toBe('Hello AI world');
    expect(generateConversationTitle('')).toBe('New Chat');
    const longMsg = 'A'.repeat(80);
    const title = generateConversationTitle(longMsg);
    expect(title.length).toBeLessThanOrEqual(48);
    expect(title.endsWith('…')).toBe(true);
  });

  it('extracts initials and first name properly', () => {
    expect(getUserInitials('Alex Morgan', 'alex@example.com')).toBe('AM');
    expect(getUserInitials('', 'alex@example.com')).toBe('A');
    expect(getFirstName('Alex Morgan', 'alex@example.com')).toBe('Alex');
    expect(getFirstName('', 'alex@example.com')).toBe('alex');
  });

  it('groups conversations by date buckets in order', () => {
    const now = new Date(2026, 5, 15, 14, 0, 0).getTime();
    const today = now - 1000 * 60 * 30;
    const yesterday = new Date(2026, 5, 14, 12, 0, 0).getTime();
    const fourDaysAgo = new Date(2026, 5, 11, 12, 0, 0).getTime();
    const twentyDaysAgo = new Date(2026, 4, 20, 12, 0, 0).getTime();

    const grouped = groupConversationsByDate(
      [
        { id: '1', updatedAt: today },
        { id: '2', updatedAt: yesterday },
        { id: '3', updatedAt: fourDaysAgo },
        { id: '4', updatedAt: twentyDaysAgo },
      ],
      now
    );

    expect(grouped.map((g) => g.label)).toEqual([
      'Today',
      'Yesterday',
      'Previous 7 Days',
      'Older',
    ]);
  });

  it('validates signup and login forms properly', () => {
    const signupErrors = validateSignupForm({
      name: 'A',
      email: 'bad-email',
      password: '123',
      confirmPassword: '456',
    });
    expect(signupErrors.name).toBeTruthy();
    expect(signupErrors.email).toBeTruthy();
    expect(signupErrors.password).toBeTruthy();
    expect(signupErrors.confirmPassword).toBeTruthy();

    expect(
      validateSignupForm({
        name: 'Alex Morgan',
        email: 'alex@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      })
    ).toEqual({});

    const loginErrors = validateLoginForm({ email: '', password: '' });
    expect(loginErrors.email).toBeTruthy();
    expect(loginErrors.password).toBeTruthy();
  });

  it('maps Firebase error codes to user-friendly messages', () => {
    expect(getFriendlyErrorMessage({ code: 'auth/invalid-credential' })).toMatch(
      /Invalid email or password/i
    );
    expect(getFriendlyErrorMessage({ code: 'auth/email-already-in-use' })).toMatch(
      /already exists/i
    );
  });
});
