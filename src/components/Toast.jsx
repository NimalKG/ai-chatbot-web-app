import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function Toast({ message, type = 'error', onDismiss }) {
  if (!message) return null;

  const isError = type === 'error';

  return (
    <div
      className={`toast toast--${type}`}
      role={isError ? 'alert' : 'status'}
      aria-live="polite"
    >
      <div className="toast__icon">
        {isError ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
      </div>
      <p className="toast__message">{message}</p>
      {onDismiss && (
        <button
          type="button"
          className="toast__close"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
