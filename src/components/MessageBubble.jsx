import { useState } from 'react';
import { Check, Copy, Sparkles, User } from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';

export function TypingBubble() {
  return (
    <div
      className="message-row message-row--assistant"
      role="status"
      aria-live="polite"
      aria-label="AI is typing"
    >
      <div className="message-inner">
        <div className="message-avatar message-avatar--assistant" aria-hidden="true">
          <Sparkles size={16} />
        </div>
        <div className="message-bubble message-bubble--assistant message-bubble--typing">
          <div className="typing-dots">
            <span />
            <span />
            <span />
          </div>
          <span className="typing-label">Thinking...</span>
        </div>
      </div>
    </div>
  );
}

export default function MessageBubble({ message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <article
      className={`message-row ${isUser ? 'message-row--user' : 'message-row--assistant'}`}
      aria-label={isUser ? 'Your message' : 'AI Chat response'}
    >
      <div className="message-inner">
        <div
          className={`message-avatar ${
            isUser ? 'message-avatar--user' : 'message-avatar--assistant'
          }`}
          aria-hidden="true"
        >
          {isUser ? <User size={16} /> : <Sparkles size={16} />}
        </div>

        <div className="message-content-wrap">
          <div
            className={`message-bubble ${
              isUser ? 'message-bubble--user' : 'message-bubble--assistant'
            }`}
          >
            {isUser ? (
              <p className="user-message-text">{message.content}</p>
            ) : (
              <MarkdownRenderer content={message.content} />
            )}
          </div>

          {!isUser && (
            <div className="message-actions">
              <button
                type="button"
                className="message-action-btn"
                onClick={handleCopyMessage}
                aria-label="Copy response"
                title="Copy response"
              >
                {copied ? (
                  <>
                    <Check size={14} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
