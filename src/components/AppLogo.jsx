import { Sparkles } from 'lucide-react';

export default function AppLogo({ size = 'md' }) {
  return (
    <div className={`app-logo app-logo--${size}`} aria-hidden="true">
      <Sparkles className="app-logo__icon" />
    </div>
  );
}
