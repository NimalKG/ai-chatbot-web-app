import { Code2, Compass, FileText, Lightbulb } from 'lucide-react';
import AppLogo from './AppLogo';
import { getFirstName } from '../utils/formatters';

const SUGGESTED_PROMPTS = [
  {
    icon: Code2,
    title: 'Debug or write code',
    subtitle: 'Explain React useEffect cleanup with an example',
    prompt: 'Explain React useEffect cleanup functions with a clear, practical TypeScript or JavaScript example.',
  },
  {
    icon: Compass,
    title: 'Learn something new',
    subtitle: 'How does OAuth 2.0 & JWT authentication work?',
    prompt: 'Explain how JWT authentication works between a React frontend and a serverless backend API.',
  },
  {
    icon: FileText,
    title: 'Draft & summarize',
    subtitle: 'Write a concise project status update email',
    prompt: 'Help me write a concise, professional weekly project status update email for my engineering team.',
  },
  {
    icon: Lightbulb,
    title: 'Brainstorm ideas',
    subtitle: 'Give 5 portfolio project ideas using AI APIs',
    prompt: 'Suggest 5 practical full-stack portfolio project ideas that integrate modern AI APIs and real databases.',
  },
];

export default function WelcomeScreen({ displayName, email, onSelectPrompt, disabled }) {
  const firstName = getFirstName(displayName, email);

  return (
    <div className="welcome-screen">
      <div className="welcome-hero">
        <AppLogo size="xl" />
        <h1>Hello, {firstName}</h1>
        <p>How can I help you today? Ask a question or pick a prompt below to get started.</p>
      </div>

      <div className="suggested-prompts" role="list" aria-label="Suggested prompts">
        {SUGGESTED_PROMPTS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              role="listitem"
              className="prompt-card"
              onClick={() => onSelectPrompt(item.prompt)}
              disabled={disabled}
            >
              <div className="prompt-card__icon">
                <Icon size={18} />
              </div>
              <div className="prompt-card__text">
                <strong>{item.title}</strong>
                <span>{item.subtitle}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
