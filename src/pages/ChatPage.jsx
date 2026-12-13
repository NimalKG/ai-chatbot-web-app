import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Sidebar from '../components/Sidebar';
import ChatArea from '../components/ChatArea';
import { sendChatMessage } from '../services/chatApi';
import {
  addMessageToConversation,
  createConversation,
  deleteConversation,
  subscribeToConversations,
  subscribeToMessages,
  updateConversationMeta,
} from '../services/firestoreService';
import { generateConversationTitle } from '../utils/formatters';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export default function ChatPage() {
  const { user, displayName, logout, getIdToken } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [activeConversationId, setActiveConversationId] = useState(null);

  const [messages, setMessages] = useState([]);
  const [optimisticMessages, setOptimisticMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isGeneratingRef = useRef(false);
  const abortControllerRef = useRef(null);

  // Subscribe to user's conversations sorted by updatedAt desc
  useEffect(() => {
    if (!user?.uid) return undefined;

    setLoadingConversations(true);
    const unsubscribe = subscribeToConversations(
      user.uid,
      (items) => {
        setConversations(items);
        setLoadingConversations(false);
      },
      (err) => {
        setLoadingConversations(false);
        setErrorMessage(
          getFriendlyErrorMessage(err, 'Unable to load conversation history from Firestore.')
        );
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Subscribe to messages for the active conversation
  useEffect(() => {
    if (!user?.uid || !activeConversationId) {
      setMessages([]);
      setLoadingMessages(false);
      return undefined;
    }

    setLoadingMessages(true);
    const unsubscribe = subscribeToMessages(
      user.uid,
      activeConversationId,
      (items) => {
        setMessages(items);
        setOptimisticMessages([]);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        setErrorMessage(getFriendlyErrorMessage(err, 'Unable to load conversation messages.'));
      }
    );

    return () => unsubscribe();
  }, [user?.uid, activeConversationId]);

  // Abort any pending API request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  // Merge persisted Firestore messages with optimistic messages not yet synced
  const displayedMessages = useMemo(() => {
    if (optimisticMessages.length === 0) return messages;
    const persistedKeys = new Set(messages.map((m) => `${m.role}:${m.content}`));
    const pending = optimisticMessages.filter((m) => !persistedKeys.has(`${m.role}:${m.content}`));
    return [...messages, ...pending];
  }, [messages, optimisticMessages]);

  const handleNewChat = useCallback(() => {
    if (isGeneratingRef.current) return;
    setActiveConversationId(null);
    setMessages([]);
    setOptimisticMessages([]);
    setErrorMessage('');
  }, []);

  const handleSelectConversation = useCallback((conversationId) => {
    if (isGeneratingRef.current) return;
    setErrorMessage('');
    setOptimisticMessages([]);
    setActiveConversationId(conversationId);
  }, []);

  const handleDeleteConversation = useCallback(
    async (conversationId) => {
      if (!user?.uid) return;
      try {
        await deleteConversation(user.uid, conversationId);
        if (activeConversationId === conversationId) {
          setActiveConversationId(null);
          setMessages([]);
          setOptimisticMessages([]);
        }
      } catch (err) {
        setErrorMessage(getFriendlyErrorMessage(err, 'Failed to delete conversation.'));
      }
    },
    [user?.uid, activeConversationId]
  );

  const handleLogout = useCallback(async () => {
    try {
      abortControllerRef.current?.abort();
      await logout();
    } catch (err) {
      setErrorMessage(getFriendlyErrorMessage(err, 'Failed to sign out.'));
    }
  }, [logout]);

  const handleSendMessage = useCallback(
    async (rawText) => {
      const trimmed = (rawText ?? inputValue).trim();
      if (!trimmed || isGeneratingRef.current || !user?.uid) {
        return;
      }

      isGeneratingRef.current = true;
      setIsGenerating(true);
      setErrorMessage('');
      setInputValue('');

      const userMsg = {
        id: `local-${Date.now()}`,
        role: 'user',
        content: trimmed,
      };

      const conversationHistory = [...displayedMessages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setOptimisticMessages((prev) => [...prev, userMsg]);

      let targetConversationId = activeConversationId;

      try {
        // Create conversation on first message with auto-generated title
        if (!targetConversationId) {
          const autoTitle = generateConversationTitle(trimmed);
          targetConversationId = await createConversation(user.uid, autoTitle);
          setActiveConversationId(targetConversationId);
        } else if (messages.length === 0 && (!activeConversation?.title || activeConversation.title === 'New Chat')) {
          await updateConversationMeta(user.uid, targetConversationId, {
            title: generateConversationTitle(trimmed),
          });
        }

        await addMessageToConversation(user.uid, targetConversationId, {
          role: 'user',
          content: trimmed,
        });

        const idToken = await getIdToken();
        const controller = new AbortController();
        abortControllerRef.current = controller;

        const data = await sendChatMessage({
          messages: conversationHistory,
          idToken,
          signal: controller.signal,
        });

        await addMessageToConversation(user.uid, targetConversationId, {
          role: 'assistant',
          content: data.reply,
        });
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setErrorMessage(
            getFriendlyErrorMessage(err, 'Unable to get a response from AI Chat. Please try again.')
          );
        }
      } finally {
        isGeneratingRef.current = false;
        setIsGenerating(false);
        abortControllerRef.current = null;
      }
    },
    [
      inputValue,
      user?.uid,
      displayedMessages,
      activeConversationId,
      messages.length,
      activeConversation?.title,
      getIdToken,
    ]
  );

  return (
    <div className="chat-layout">
      <Sidebar
        user={user}
        displayName={displayName}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={toggleTheme}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        loadingConversations={loadingConversations}
      />

      <ChatArea
        user={user}
        displayName={displayName}
        activeConversation={activeConversation}
        messages={displayedMessages}
        loadingMessages={loadingMessages}
        inputValue={inputValue}
        onInputChange={setInputValue}
        onSendMessage={handleSendMessage}
        onNewChat={handleNewChat}
        isGenerating={isGenerating}
        errorMessage={errorMessage}
        onDismissError={() => setErrorMessage('')}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSidebar={() => setSidebarOpen(true)}
      />
    </div>
  );
}
