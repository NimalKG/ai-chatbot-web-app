import { useEffect, useRef } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';

export default function ChatInput({ value, onChange, onSend, isGenerating }) {
  const textareaRef = useRef(null);

  // Auto-resize textarea height smoothly up to CSS max-height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !isGenerating;

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (canSend) {
      onSend();
    }
  };

  return (
    <div className="chat-input-dock">
      <form className="chat-input-form" onSubmit={handleSubmit}>
        <textarea
          ref={textareaRef}
          className="chat-textarea"
          rows={1}
          placeholder="Message AI Chat..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="Message input"
          disabled={isGenerating}
        />
        <button
          type="submit"
          className="send-btn"
          disabled={!canSend}
          aria-label={isGenerating ? 'Generating response' : 'Send message'}
          title="Send message"
        >
          {isGenerating ? <Loader2 size={18} className="spin" /> : <ArrowUp size={18} />}
        </button>
      </form>
      <p className="chat-input-hint">
        Press <kbd>Enter</kbd> to send · <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line
      </p>
    </div>
  );
}
