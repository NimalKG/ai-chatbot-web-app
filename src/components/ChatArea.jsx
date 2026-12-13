import { useEffect, useRef } from 'react';
import { Menu, Moon, Plus, Sun } from 'lucide-react';
import WelcomeScreen from './WelcomeScreen';
import MessageBubble, { TypingBubble } from './MessageBubble';
import ChatInput from './ChatInput';
import Toast from './Toast';

export default function ChatArea({
  user,
  displayName,
  activeConversation,
  messages,
  loadingMessages,
  inputValue,
  onInputChange,
  onSendMessage,
  onNewChat,
  isGenerating,
  errorMessage,
  onDismissError,
  theme,
  onToggleTheme,
  onOpenSidebar,
}) {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length, isGenerating]);

  const showWelcome = !activeConversation && messages.length === 0 && !loadingMessages;

  return (
    <main className="chat-main">
      <header className="chat-header">
        <div className="chat-header__left">
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={onOpenSidebar}
            aria-label="Open sidebar"
          >
            <Menu size={20} />
          </button>
          <h1 className="chat-header__title">
            {activeConversation?.title || 'AI Chat'}
          </h1>
        </div>

        <div className="chat-header__right">
          <button
            type="button"
            className="icon-btn"
            onClick={onNewChat}
            aria-label="Start new chat"
            title="New Chat"
          >
            <Plus size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <div className="chat-toast-container">
        <Toast message={errorMessage} type="error" onDismiss={onDismissError} />
      </div>

      <div className="chat-messages-scroll" role="log" aria-live="polite">
        {loadingMessages ? (
          <div className="messages-loading" role="status">
            <div className="spinner-ring" />
            <span>Loading conversation...</span>
          </div>
        ) : showWelcome ? (
          <WelcomeScreen
            displayName={displayName || user?.displayName}
            email={user?.email}
            onSelectPrompt={(prompt) => onSendMessage(prompt)}
            disabled={isGenerating}
          />
        ) : (
          <div className="messages-list">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {isGenerating && <TypingBubble />}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <ChatInput
        value={inputValue}
        onChange={onInputChange}
        onSend={() => onSendMessage(inputValue)}
        isGenerating={isGenerating}
      />
    </main>
  );
}
