import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Mic,
  ShieldCheck,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { AIMode, EnglishLevel } from '@/shared/types';
import { SpeakMateDomeMark } from '@/components/brand/SpeakMateLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MicrophoneRecorder } from '@/lib/audioRecorder';
import { speakmate } from '@/lib/speakmateClient';
import { useAppStore } from '@/store/useAppStore';

const LEVELS: Array<{ level: EnglishLevel; label: string; desc: string }> = [
  { level: 'A1', label: 'Beginner (A1)', desc: 'Short simple sentences and basic daily words' },
  { level: 'A2', label: 'Elementary (A2)', desc: 'Everyday routines, past/future basics' },
  { level: 'B1', label: 'Intermediate (B1)', desc: 'Work, college, and longer conversations' },
  { level: 'B2', label: 'Upper-Intermediate (B2)', desc: 'Professional fluency & interviews' },
];

export function SetupWizardModal() {
  const { user, settings, wizardOpen } = useAppStore();

  if (!wizardOpen) {
    return null;
  }

  return (
    <SetupWizardInner
      key={`${user?.id ?? 'u'}-${user?.updatedAt ?? '0'}-${settings?.aiMode ?? 'auto'}`}
    />
  );
}

function SetupWizardInner() {
  const {
    user,
    settings,
    dependencies,
    wizardOpen,
    setWizardOpen,
    setUser,
    setSettings,
    refreshDashboard,
    refreshAIStatus,
    refreshDependencies,
    showToast,
  } = useAppStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user?.name ?? 'Learner');
  const [level, setLevel] = useState<EnglishLevel>(user?.level ?? 'A1');
  const [goal, setGoal] = useState(
    user?.learningGoal ?? 'Speak English confidently in daily life and interviews'
  );
  const [dailyMinutes, setDailyMinutes] = useState(user?.dailyTargetMinutes ?? 15);
  const [aiMode, setAiMode] = useState<AIMode>(settings?.aiMode ?? 'auto');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [micTesting, setMicTesting] = useState(false);
  const [micEnergy, setMicEnergy] = useState(0);
  const [micVerified, setMicVerified] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const recorderRef = useRef<MicrophoneRecorder | null>(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.cleanup();
    };
  }, []);

  const handleTestMicrophone = async () => {
    setMicError(null);
    if (micTesting) {
      recorderRef.current?.stop();
      setMicTesting(false);
      setMicVerified(true);
      return;
    }

    try {
      const rec = new MicrophoneRecorder();
      recorderRef.current = rec;
      setMicTesting(true);
      await rec.start({
        deviceId: settings?.microphoneDeviceId,
        onEnergy: (rms) => {
          setMicEnergy(Math.min(100, Math.round(rms * 420)));
        },
      });
      setMicVerified(true);
    } catch (err) {
      setMicTesting(false);
      setMicError(err instanceof Error ? err.message : 'Unable to access microphone.');
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      recorderRef.current?.cleanup();
      setMicTesting(false);

      const updatedUser = await speakmate.user.updateProfile({
        name: name.trim() || 'Learner',
        level,
        learningGoal: goal.trim() || 'Speak English confidently',
        dailyTargetMinutes: Number(dailyMinutes) || 15,
        onboardingCompleted: true,
      });
      setUser(updatedUser);

      const updatedSettings = await speakmate.settings.update({
        aiMode,
        ...(geminiApiKey.trim()
          ? {
              cloudProvider: 'gemini' as const,
              cloudBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
              cloudModel: 'gemini-2.5-flash',
              allowCloudAI: true,
            }
          : {}),
      });
      if (geminiApiKey.trim()) {
        const withKey = await speakmate.settings.saveApiKey({
          kind: 'cloud-llm',
          apiKey: geminiApiKey.trim(),
        });
        setSettings(withKey);
      } else {
        setSettings(updatedSettings);
      }

      await Promise.all([refreshDashboard(), refreshAIStatus(), refreshDependencies()]);
      setWizardOpen(false);
      showToast('success', 'Welcome to SpeakMate AI! Your learning plan is ready.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save setup');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={wizardOpen}
      onOpenChange={(open) => {
        if (!open) {
          recorderRef.current?.cleanup();
          setMicTesting(false);
        }
        setWizardOpen(open);
      }}
    >
      <DialogContent className="max-w-2xl" hideClose={!user?.onboardingCompleted}>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)]">
              <SpeakMateDomeMark sizePx={36} />
            </div>
            <div>
              <DialogTitle>SpeakMate AI Setup Wizard</DialogTitle>
              <DialogDescription>
                Step {step} of 3 — Personalize your tutor, AI models, and microphone
              </DialogDescription>
            </div>
          </div>
          <Badge variant="default">Step {step}/3</Badge>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Your Name
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  data-testid="wizard-name-input"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Daily Speaking Target (Minutes)
                </label>
                <Input
                  type="number"
                  min={5}
                  max={120}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Your Learning Goal
              </label>
              <Input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g., Speak confidently at college and in job interviews"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                Current English Level
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {LEVELS.map((item) => (
                  <button
                    key={item.level}
                    type="button"
                    data-testid={`wizard-level-${item.level}`}
                    onClick={() => setLevel(item.level)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      level === item.level
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/40'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] hover:border-[var(--accent-primary)]/35'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)]">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                Hybrid AI Operation Mode
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      mode: 'auto',
                      title: 'Automatic',
                      desc: 'Prefers local Ollama; falls back seamlessly if needed',
                    },
                    {
                      mode: 'offline',
                      title: 'Offline Only',
                      desc: '100% local Ollama + faster-whisper + Piper',
                    },
                    {
                      mode: 'online',
                      title: 'Online Cloud',
                      desc: 'Uses configured Cloud AI provider (with API key)',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.mode}
                    type="button"
                    data-testid={`wizard-mode-${opt.mode}`}
                    onClick={() => setAiMode(opt.mode)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      aiMode === opt.mode
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/40'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
                    }`}
                  >
                    <div className="text-sm font-semibold">{opt.title}</div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Cpu className="h-4 w-4 text-sky-400" />
                  <span>Local AI & Speech Dependency Check</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void refreshDependencies()}
                >
                  Re-check
                </Button>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-3 py-2">
                  <div>
                    <span className="font-medium">Ollama + {dependencies?.ollama.recommendedModel ?? 'qwen2.5:3b'}</span>
                    <span className="ml-2 text-[var(--text-muted)]">
                      (~4 GB RAM, ~2.0 GB disk)
                    </span>
                  </div>
                  {dependencies?.ollama.running ? (
                    <Badge variant="emerald">
                      <CheckCircle2 className="h-3 w-3" /> Running ({dependencies.ollama.modelsCount} models)
                    </Badge>
                  ) : (
                    <Badge variant="amber">
                      <XCircle className="h-3 w-3" /> Not Detected
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-3 py-2">
                  <div>
                    <span className="font-medium">faster-whisper ({dependencies?.whisper.recommendedModel ?? 'base.en'})</span>
                    <span className="ml-2 text-[var(--text-muted)]">(~145 MB disk)</span>
                  </div>
                  {dependencies?.whisper.available ? (
                    <Badge variant="emerald">
                      <CheckCircle2 className="h-3 w-3" /> Ready
                    </Badge>
                  ) : (
                    <Badge variant="muted">Optional Setup</Badge>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                    <span className="font-medium">Piper TTS / Offline System Voice</span>
                    <span className="text-[var(--text-muted)]">(~65 MB voice)</span>
                  </div>
                  {dependencies?.piper.available ? (
                    <Badge variant="emerald">Piper Ready</Badge>
                  ) : (
                    <Badge variant="default">Windows Voice Active</Badge>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="font-medium">Credential Store</span>
                  </div>
                  <Badge variant="emerald">
                    {dependencies?.credentialStore.backend === 'windows-credential-manager'
                      ? 'Windows Credential Manager'
                      : 'Windows DPAPI Encrypted'}
                  </Badge>
                </div>
              </div>

              <p className="text-[11px] text-[var(--text-muted)]">
                SpeakMate AI never downloads multi-gigabyte models automatically during installation. You can pull local models or add a Cloud API key anytime in AI Model Manager.
              </p>
            </div>

            {(aiMode === 'online' || aiMode === 'auto') && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-4 space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-primary)]">
                  Optional: Connect Google Gemini (gemini-2.5-flash)
                </label>
                <Input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder="Paste Gemini API key (AIza...) — stored in Windows Credential Manager"
                  data-testid="wizard-gemini-key-input"
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Leave empty to stay 100% offline with Ollama, or paste a Gemini key from aistudio.google.com/apikey.
                </p>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-5 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]">
                <Mic className="h-7 w-7" />
              </div>
              <h4 className="text-base font-semibold">Quick Microphone Check</h4>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Test your microphone before your first conversation. By default, audio is deleted immediately after transcription.
              </p>

              <div className="mx-auto mt-4 max-w-sm">
                <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="h-full bg-[var(--accent-primary)] transition-all duration-100"
                    style={{ width: `${micTesting ? Math.max(12, micEnergy) : micVerified ? 35 : 0}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-center gap-3">
                <Button
                  type="button"
                  variant={micTesting ? 'danger' : 'default'}
                  onClick={handleTestMicrophone}
                  data-testid="wizard-test-mic-btn"
                >
                  <Mic className="h-4 w-4" />
                  <span>{micTesting ? 'Stop Mic Test' : 'Test Microphone'}</span>
                </Button>
              </div>

              {micVerified && !micError && (
                <p className="mt-3 text-xs font-medium text-emerald-400" data-testid="wizard-mic-ok">
                  Microphone connected and capturing audio!
                </p>
              )}
              {micError && (
                <p className="mt-3 text-xs text-rose-400">{micError}</p>
              )}
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          <div>
            {step > 1 && (
              <Button variant="ghost" onClick={() => setStep((s) => (s === 3 ? 2 : 1))}>
                Back
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {user?.onboardingCompleted && (
              <Button variant="outline" onClick={() => setWizardOpen(false)}>
                Cancel
              </Button>
            )}
            {step < 3 ? (
              <Button
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                data-testid="wizard-next-btn"
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="success"
                disabled={saving}
                onClick={handleFinish}
                data-testid="wizard-finish-btn"
              >
                {saving ? 'Saving...' : 'Complete Setup & Start'}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
