import { Flame, Moon, Sparkles, Sun, Wifi, WifiOff, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { speakmate } from '@/lib/speakmateClient';
import { useAppStore } from '@/store/useAppStore';

export function TopStatusBar() {
  const navigate = useNavigate();
  const { user, settings, aiStatus, dashboard, setSettings, setWizardOpen } = useAppStore();

  const handleToggleTheme = async () => {
    if (!settings) return;
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    const updated = await speakmate.settings.update({ theme: nextTheme });
    setSettings(updated);
  };

  const activeProvider = aiStatus?.activeProviderPreview ?? 'none';
  const modeLabel = (settings?.aiMode ?? 'auto').toUpperCase();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/80 px-6 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/models')}
          className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-sky-500/40 cursor-pointer transition-colors"
          title="Open AI Model Manager"
        >
          {activeProvider === 'none' ? (
            <WifiOff className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>Mode: {modeLabel}</span>
          <span className="text-[var(--text-muted)]">•</span>
          <span
            className={
              activeProvider === 'ollama'
                ? 'text-emerald-400'
                : activeProvider === 'cloud'
                  ? 'text-sky-400'
                  : 'text-amber-400'
            }
          >
            {activeProvider === 'ollama'
              ? `Offline (${aiStatus?.selectedOllamaModel})`
              : activeProvider === 'cloud'
                ? `Cloud (${settings?.cloudModel})`
                : 'AI Setup Needed'}
          </span>
        </button>

        {user && (
          <Badge variant="default" data-testid="user-level-badge">
            Level {user.level}
          </Badge>
        )}

        <Badge variant="emerald">
          <Flame className="h-3.5 w-3.5" />
          <span>{dashboard?.streak.currentStreak ?? 0}d streak</span>
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setWizardOpen(true)}
          title="Run Setup Wizard"
        >
          <Wrench className="h-4 w-4" />
          <span>Setup Wizard</span>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/speaking')}
          className="text-emerald-400 hover:text-emerald-300"
        >
          <Sparkles className="h-4 w-4" />
          <span>Practice Now</span>
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={handleToggleTheme}
          aria-label="Toggle color theme"
          title={`Switch to ${settings?.theme === 'dark' ? 'light' : 'dark'} theme`}
          className="h-8 w-8 rounded-lg"
        >
          {settings?.theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-sky-500" />
          )}
        </Button>
      </div>
    </header>
  );
}
