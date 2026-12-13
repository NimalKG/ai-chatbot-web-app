import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../src/components/ProtectedRoute';
import PublicOnlyRoute from '../src/components/PublicOnlyRoute';
import LoginPage from '../src/pages/LoginPage';
import SignupPage from '../src/pages/SignupPage';
import ChatPage from '../src/pages/ChatPage';
import { ThemeProvider } from '../src/context/ThemeContext';

const mockAuthState = {
  user: null,
  displayName: '',
  loading: false,
  isAuthenticated: false,
  isFirebaseConfigured: true,
  missingFirebaseEnvVars: [],
  login: vi.fn(),
  signup: vi.fn(),
  logout: vi.fn(),
  getIdToken: vi.fn().mockResolvedValue('mock-firebase-id-token'),
};

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

const mockFirestore = {
  conversations: [],
  messagesByConv: {},
  convCallbacks: [],
  msgCallbacks: {},
};

vi.mock('../src/services/firestoreService', () => ({
  subscribeToConversations: (_uid, onData) => {
    mockFirestore.convCallbacks.push(onData);
    onData(mockFirestore.conversations);
    return () => {};
  },
  subscribeToMessages: (_uid, convId, onData) => {
    mockFirestore.msgCallbacks[convId] = onData;
    onData(mockFirestore.messagesByConv[convId] || []);
    return () => {};
  },
  createConversation: vi.fn(async (_uid, title) => {
    const id = 'conv-1';
    const conv = { id, title, userId: 'uid-1', updatedAt: Date.now() };
    mockFirestore.conversations = [conv, ...mockFirestore.conversations];
    mockFirestore.messagesByConv[id] = [];
    mockFirestore.convCallbacks.forEach((cb) => cb(mockFirestore.conversations));
    return id;
  }),
  addMessageToConversation: vi.fn(async (_uid, convId, msg) => {
    const entry = { id: `msg-${Math.random()}`, ...msg, createdAt: Date.now() };
    mockFirestore.messagesByConv[convId] = [...(mockFirestore.messagesByConv[convId] || []), entry];
    mockFirestore.msgCallbacks[convId]?.(mockFirestore.messagesByConv[convId]);
    return entry.id;
  }),
  updateConversationMeta: vi.fn(async () => {}),
  deleteConversation: vi.fn(async (_uid, convId) => {
    mockFirestore.conversations = mockFirestore.conversations.filter((c) => c.id !== convId);
    delete mockFirestore.messagesByConv[convId];
    mockFirestore.convCallbacks.forEach((cb) => cb(mockFirestore.conversations));
  }),
}));

vi.mock('../src/services/chatApi', () => ({
  sendChatMessage: vi.fn(),
}));

import { sendChatMessage } from '../src/services/chatApi';
import { deleteConversation } from '../src/services/firestoreService';

function renderRoutes(initialEntries = ['/']) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <ChatPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicOnlyRoute>
                <SignupPage />
              </PublicOnlyRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );
}

describe('AI Chat Application Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockAuthState.user = null;
    mockAuthState.displayName = '';
    mockAuthState.isAuthenticated = false;
    mockAuthState.loading = false;
    mockFirestore.conversations = [];
    mockFirestore.messagesByConv = {};
    mockFirestore.convCallbacks = [];
    mockFirestore.msgCallbacks = {};
  });

  it('redirects unauthenticated users from protected / route to /login', () => {
    renderRoutes(['/']);
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('redirects authenticated users away from /login to the chatbot', () => {
    mockAuthState.user = { uid: 'uid-1', displayName: 'Alex Morgan', email: 'alex@example.com' };
    mockAuthState.displayName = 'Alex Morgan';
    mockAuthState.isAuthenticated = true;

    renderRoutes(['/login']);
    expect(screen.getByRole('heading', { name: /hello, alex/i })).toBeInTheDocument();
  });

  it('validates login form and submits credentials', async () => {
    const user = userEvent.setup();
    renderRoutes(['/login']);

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(mockAuthState.login).toHaveBeenCalledWith({
      email: 'alex@example.com',
      password: 'secret123',
    });
  });

  it('validates signup form and creates account with name', async () => {
    const user = userEvent.setup();
    renderRoutes(['/signup']);

    await user.type(screen.getByLabelText(/full name/i), 'Alex Morgan');
    await user.type(screen.getByLabelText(/email address/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'different');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();

    const confirmInput = screen.getByLabelText(/^confirm password$/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(mockAuthState.signup).toHaveBeenCalledWith({
      name: 'Alex Morgan',
      email: 'alex@example.com',
      password: 'password123',
    });
  });

  it('sends messages with context, renders markdown AI reply, toggles theme, and deletes conversation', async () => {
    const user = userEvent.setup();
    mockAuthState.user = { uid: 'uid-1', displayName: 'Alex Morgan', email: 'alex@example.com' };
    mockAuthState.displayName = 'Alex Morgan';
    mockAuthState.isAuthenticated = true;

    sendChatMessage
      .mockResolvedValueOnce({
        reply: 'Here is a sample:\n\n```js\nconsole.log("Hello");\n```',
      })
      .mockResolvedValueOnce({
        reply: 'Follow-up understood!',
      });

    renderRoutes(['/']);

    // Theme toggle defaults to dark and switches to light
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    await user.click(screen.getAllByRole('button', { name: /light mode/i })[0]);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    // Send first message via Enter
    const input = screen.getByLabelText(/message input/i);
    await user.type(input, 'Show me JS log{Enter}');

    await waitFor(() => {
      expect(screen.getByText(/Here is a sample:/i)).toBeInTheDocument();
    });

    // Follow-up message includes prior context
    await user.type(input, 'Now explain it{Enter}');
    await waitFor(() => {
      expect(screen.getByText(/Follow-up understood!/i)).toBeInTheDocument();
    });

    expect(sendChatMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        idToken: 'mock-firebase-id-token',
        messages: expect.arrayContaining([
          { role: 'user', content: 'Show me JS log' },
          expect.objectContaining({ role: 'assistant' }),
          { role: 'user', content: 'Now explain it' },
        ]),
      })
    );

    // Delete conversation from sidebar
    const deleteBtn = screen.getByRole('button', { name: /delete show me js log/i });
    await user.click(deleteBtn);
    await user.click(screen.getByRole('button', { name: /confirm delete conversation/i }));
    expect(deleteConversation).toHaveBeenCalledWith('uid-1', 'conv-1');

    // Logout button triggers logout
    await user.click(screen.getByRole('button', { name: /log out/i }));
    expect(mockAuthState.logout).toHaveBeenCalled();
  });

  it('prevents duplicate requests while AI response is generating', async () => {
    const user = userEvent.setup();
    mockAuthState.user = { uid: 'uid-1', displayName: 'Alex Morgan', email: 'alex@example.com' };
    mockAuthState.displayName = 'Alex Morgan';
    mockAuthState.isAuthenticated = true;

    let resolveApi;
    sendChatMessage.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveApi = resolve;
        })
    );

    renderRoutes(['/']);

    const input = screen.getByLabelText(/message input/i);
    await user.type(input, 'First question{Enter}');

    await waitFor(() => {
      expect(screen.getByRole('status', { name: /AI is typing/i })).toBeInTheDocument();
    });

    // Send button and textarea are disabled while generating
    expect(screen.getByRole('button', { name: /generating response/i })).toBeDisabled();
    expect(sendChatMessage).toHaveBeenCalledTimes(1);

    resolveApi({ reply: 'Done!' });
    await waitFor(() => {
      expect(screen.getByText('Done!')).toBeInTheDocument();
    });
  });
});
