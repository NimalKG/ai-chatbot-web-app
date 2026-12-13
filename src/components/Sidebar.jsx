import { useState } from 'react';
import {
  Check,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import AppLogo from './AppLogo';
import { getUserInitials, groupConversationsByDate } from '../utils/formatters';

export default function Sidebar({
  user,
  displayName,
  conversations,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onLogout,
  theme,
  onToggleTheme,
  isOpen,
  onClose,
  loadingConversations,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const groupedConversations = groupConversationsByDate(conversations);
  const effectiveName = displayName || user?.displayName || 'User';
  const initials = getUserInitials(effectiveName, user?.email);

  const handleConfirmDelete = async (e, convId) => {
    e.stopPropagation();
    setDeletingId(convId);
    try {
      await onDeleteConversation(convId);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}
        aria-label="Chat history and navigation"
      >
        <div className="sidebar__header">
          <div className="sidebar__brand">
            <AppLogo size="sm" />
            <span className="sidebar__title">AI Chat</span>
          </div>
          <button
            type="button"
            className="icon-btn sidebar__close-btn"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar__new-chat">
          <button
            type="button"
            className="new-chat-btn"
            onClick={() => {
              onNewChat();
              onClose();
            }}
          >
            <Plus size={18} />
            <span>New Chat</span>
          </button>
        </div>

        <nav className="sidebar__history" aria-label="Previous conversations">
          {loadingConversations ? (
            <div className="sidebar__empty">Loading conversations...</div>
          ) : groupedConversations.length === 0 ? (
            <div className="sidebar__empty">
              No conversations yet. Start a new chat above!
            </div>
          ) : (
            groupedConversations.map((group) => (
              <div key={group.label} className="history-group">
                <div className="history-group__label">{group.label}</div>
                <ul className="history-group__list">
                  {group.items.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    const isConfirming = confirmDeleteId === conv.id;
                    const isDeleting = deletingId === conv.id;

                    return (
                      <li key={conv.id} className="history-item-wrap">
                        <div
                          role="button"
                          tabIndex={0}
                          className={`history-item ${isActive ? 'history-item--active' : ''}`}
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onClose();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectConversation(conv.id);
                              onClose();
                            }
                          }}
                          title={conv.title || 'New Chat'}
                        >
                          <MessageSquare size={15} className="history-item__icon" />
                          <span className="history-item__title">
                            {conv.title || 'New Chat'}
                          </span>
                        </div>

                        <div className="history-item__actions">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                className="history-action-btn history-action-btn--confirm"
                                onClick={(e) => handleConfirmDelete(e, conv.id)}
                                disabled={isDeleting}
                                aria-label="Confirm delete conversation"
                                title="Confirm delete"
                              >
                                <Check size={14} />
                              </button>
                              <button
                                type="button"
                                className="history-action-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteId(null);
                                }}
                                aria-label="Cancel delete"
                                title="Cancel"
                              >
                                <X size={14} />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="history-action-btn history-action-btn--delete"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(conv.id);
                              }}
                              aria-label={`Delete ${conv.title || 'conversation'}`}
                              title="Delete conversation"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </nav>

        <div className="sidebar__footer">
          <button
            type="button"
            className="sidebar-footer-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>

          <div className="user-profile">
            <div className="user-profile__avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="user-profile__info">
              <div className="user-profile__name">{effectiveName}</div>
              <div className="user-profile__email">{user?.email || ''}</div>
            </div>
            <button
              type="button"
              className="icon-btn logout-btn"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
