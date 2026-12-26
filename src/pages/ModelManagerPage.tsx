import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Cpu,
  Download,
  KeyRound,
  Mic,
  RefreshCw,
  Shield,
  Trash2,
  Volume2,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { AIMode, CloudProviderPreset } from '@/shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { MicrophoneRecorder } from '@/lib/audioRecorder';
import { speakmate } from '@/lib/speakmateClient';
import { formatBytes } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

const CLOUD_PRESETS: Array<{
  id: CloudProviderPreset;
  label: string;
  baseUrl: string;
  defaultModel: string;
}> = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
  },
  {
    id: 'groq',
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.1-8b-instant',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'qwen/qwen-2.5-7b-instruct',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-haiku-latest',
  },
  {
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
  },
];

const LOCAL_MODEL_OPTIONS = [
  {
    name: 'qwen2.5:3b',
    label: 'Qwen2.5 3B Instruct (Recommended)',
    ram: '4 GB RAM',
    disk: '~1.9 GB',
    note: 'Fast beginner English tutor on CPU or GPU',
  },
  {
    name: 'qwen2.5:1.5b',
    label: 'Qwen2.5 1.5B Instruct (Ultra-Light)',
    ram: '2.5 GB RAM',
    disk: '~1.0 GB',
    note: 'Best for older CPU-only laptops',
  },
  {
    name: 'llama3.2:3b',
    label: 'Llama 3.2 3B Instruct',
    ram: '4 GB RAM',
    disk: '~2.0 GB',
    note: 'Natural conversational tone',
  },
];

export function ModelManagerPage() {
  const settings = useAppStore((s) => s.settings);
  return (
    <ModelManagerInner
      key={settings ? 'settings-ready' : 'settings-loading'}
    />
  );
}

function ModelManagerInner() {
  const {
    settings,
    aiStatus,
    dependencies,
    setSettings,
    setWizardOpen,
    refreshAIStatus,
    refreshDependencies,
    showToast,
  } = useAppStore();

  const [ollamaUrl, setOllamaUrl] = useState(settings?.ollamaBaseUrl ?? 'http://127.0.0.1:11434');
  const [ollamaModel, setOllamaModel] = useState(settings?.ollamaModel ?? 'qwen2.5:3b');
  const [cloudProvider, setCloudProvider] = useState<CloudProviderPreset>(
    settings?.cloudProvider ?? 'gemini'
  );
  const [cloudBaseUrl, setCloudBaseUrl] = useState(
    settings?.cloudBaseUrl ?? 'https://generativelanguage.googleapis.com/v1beta'
  );
  const [cloudModel, setCloudModel] = useState(settings?.cloudModel ?? 'gemini-2.5-flash');
  const [allowCloudAI, setAllowCloudAI] = useState(Boolean(settings?.allowCloudAI));
  const [apiKeyInput, setApiKeyInput] = useState('');

  const [whisperModel, setWhisperModel] = useState<'tiny.en' | 'base.en' | 'small.en'>(
    settings?.whisperModel ?? 'base.en'
  );
  const [whisperPath, setWhisperPath] = useState(settings?.whisperPath ?? '');
  const [piperPath, setPiperPath] = useState(settings?.piperPath ?? '');
  const [piperModelPath, setPiperModelPath] = useState(settings?.piperModelPath ?? '');

  const [pulling, setPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState<{ status: string; pct: number } | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [micTestActive, setMicTestActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micResult, setMicResult] = useState<string | null>(null);
  const recorderRef = useRef<MicrophoneRecorder | null>(null);

  useEffect(() => {
    const unsub = speakmate.ai.onPullProgress((p) => {
      const pct =
        p.total && p.completed ? Math.min(100, Math.round((p.completed / p.total) * 100)) : 20;
      setPullProgress({ status: p.status, pct });
    });
    return () => {
      unsub();
      recorderRef.current?.cleanup();
    };
  }, []);

  const handleModeChange = async (mode: AIMode) => {
    const updated = await speakmate.settings.update({ aiMode: mode });
    setSettings(updated);
    await refreshAIStatus();
    showToast('success', `Switched AI mode to ${mode.toUpperCase()}`);
  };

  const handleSaveLocalConfig = async () => {
    try {
      const updated = await speakmate.settings.update({
        ollamaBaseUrl: ollamaUrl.trim(),
        ollamaModel: ollamaModel.trim(),
      });
      setSettings(updated);
      await Promise.all([refreshAIStatus(), refreshDependencies()]);
      showToast('success', 'Saved Ollama configuration.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Invalid Ollama URL or model');
    }
  };

  const handlePullModel = async () => {
    setPulling(true);
    setPullProgress({ status: 'Connecting to Ollama...', pct: 5 });
    try {
      await speakmate.ai.pullOllamaModel(ollamaModel.trim());
      await Promise.all([refreshAIStatus(), refreshDependencies()]);
      showToast('success', `Model ${ollamaModel} is ready!`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Model pull failed');
    } finally {
      setPulling(false);
    }
  };

  const handleSaveCloudConfig = async () => {
    try {
      const hasNewKey = Boolean(apiKeyInput.trim());
      const nextAllowCloud = hasNewKey ? true : allowCloudAI;
      if (hasNewKey && !allowCloudAI) {
        setAllowCloudAI(true);
      }

      const updated = await speakmate.settings.update({
        cloudProvider,
        cloudBaseUrl: cloudBaseUrl.trim(),
        cloudModel: cloudModel.trim(),
        allowCloudAI: nextAllowCloud,
      });
      setSettings(updated);
      if (hasNewKey) {
        const withKey = await speakmate.settings.saveApiKey({
          kind: 'cloud-llm',
          apiKey: apiKeyInput.trim(),
        });
        setSettings(withKey);
        setApiKeyInput('');
      }
      await refreshAIStatus();
      showToast('success', 'Saved Cloud AI settings securely.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save cloud settings');
    }
  };

  const handleDeleteApiKey = async () => {
    const updated = await speakmate.settings.deleteApiKey('cloud-llm');
    setSettings(updated);
    await refreshAIStatus();
    showToast('info', 'Removed Cloud API key from secure credential store.');
  };

  const handleSaveSpeechPaths = async () => {
    const updated = await speakmate.settings.update({
      whisperModel,
      whisperPath: whisperPath.trim(),
      piperPath: piperPath.trim(),
      piperModelPath: piperModelPath.trim(),
    });
    setSettings(updated);
    await refreshDependencies();
    showToast('success', 'Updated Speech & Voice settings.');
  };

  const handleTestAIConnection = async () => {
    setTestingConn(true);
    setTestResult(null);
    try {
      const res = await speakmate.ai.testConnection();
      setTestResult({ success: res.success, message: res.message });
      await refreshAIStatus();
    } catch (err) {
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : 'Test failed',
      });
    } finally {
      setTestingConn(false);
    }
  };

  const handleTestMicrophone = async () => {
    if (micTestActive && recorderRef.current) {
      const captured = recorderRef.current.stop();
      setMicTestActive(false);
      setMicLevel(0);
      setMicResult(
        `Microphone verified! Captured ${captured.durationSec.toFixed(1)}s (${captured.wavBytes.byteLength} bytes WAV).`
      );
      return;
    }

    try {
      setMicResult(null);
      const rec = new MicrophoneRecorder();
      recorderRef.current = rec;
      setMicTestActive(true);
      await rec.start({
        deviceId: settings?.microphoneDeviceId,
        onEnergy: (rms) => setMicLevel(Math.min(100, Math.round(rms * 420))),
      });
    } catch (err) {
      setMicTestActive(false);
      setMicResult(err instanceof Error ? err.message : 'Microphone test failed');
    }
  };

  return (
    <div className="space-y-6" data-testid="model-manager-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">AI Model & Speech Manager</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Configure hybrid offline/online AI models, speech recognition, voice synthesis, and secure credentials
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setWizardOpen(true)}>
            <Wrench className="h-4 w-4" /> Setup Wizard
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void Promise.all([refreshAIStatus(), refreshDependencies()])}
          >
            <RefreshCw className="h-4 w-4" /> Refresh Status
          </Button>
          <Button
            size="sm"
            disabled={testingConn}
            onClick={() => void handleTestAIConnection()}
            data-testid="test-ai-connection-btn"
          >
            {testingConn ? 'Testing...' : 'Test AI Connection'}
          </Button>
        </div>
      </div>

      {testResult && (
        <div
          data-testid="ai-connection-test-result"
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-sm ${
            testResult.success
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {testResult.success ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      {/* Mode Selector */}
      <Card>
        <CardHeader>
          <CardTitle>AI Operation Mode</CardTitle>
          <CardDescription>
            Choose how SpeakMate AI selects between your local Ollama model and configured Cloud provider
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(
            [
              {
                mode: 'auto',
                title: 'Automatic (Hybrid)',
                desc: 'Checks availability & preferences and falls back automatically if one provider is offline.',
              },
              {
                mode: 'offline',
                title: 'Offline (Local Only)',
                desc: 'Uses only locally installed Ollama models. Never sends text to cloud APIs.',
              },
              {
                mode: 'online',
                title: 'Online (Cloud AI)',
                desc: 'Uses your configured Cloud AI provider with your securely stored API key.',
              },
            ] as const
          ).map((item) => (
            <button
              key={item.mode}
              type="button"
              data-testid={`ai-mode-${item.mode}`}
              onClick={() => void handleModeChange(item.mode)}
              className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                settings?.aiMode === item.mode
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{item.title}</span>
                {settings?.aiMode === item.mode && <Badge variant="default">Active</Badge>}
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">{item.desc}</p>
            </button>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Local Ollama Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-emerald-400" />
                <span>Local AI (Ollama)</span>
              </CardTitle>
              <Badge variant={aiStatus?.ollamaConnected ? 'emerald' : 'amber'}>
                {aiStatus?.ollamaConnected ? 'Connected' : 'Not Connected'}
              </Badge>
            </div>
            <CardDescription>
              Recommended lightweight model: Qwen2.5 3B Instruct quantized (~4 GB RAM, ~1.9 GB disk)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">Ollama Base URL</label>
                <Input
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  data-testid="ollama-url-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">Local Model Tag</label>
                <Input
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  data-testid="ollama-model-input"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-medium text-[var(--text-secondary)]">
                Recommended Lightweight Models
              </div>
              {LOCAL_MODEL_OPTIONS.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setOllamaModel(m.name)}
                  className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] px-3 py-2 text-left hover:border-sky-500/40 cursor-pointer"
                >
                  <div>
                    <div className="font-medium text-[var(--text-primary)]">{m.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{m.note}</div>
                  </div>
                  <Badge variant="muted">
                    {m.ram} • {m.disk}
                  </Badge>
                </button>
              ))}
            </div>

            {aiStatus && aiStatus.ollamaModels.length > 0 && (
              <div>
                <div className="mb-1 font-medium text-[var(--text-secondary)]">
                  Installed Models ({aiStatus.ollamaModels.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {aiStatus.ollamaModels.map((m) => (
                    <Badge key={m.name} variant="emerald">
                      {m.name} ({formatBytes(m.sizeBytes)})
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {pullProgress && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span>{pullProgress.status}</span>
                  <span>{pullProgress.pct}%</span>
                </div>
                <Progress value={pullProgress.pct} />
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void handleSaveLocalConfig()} data-testid="save-ollama-btn">
                Save Local Settings
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={pulling || !aiStatus?.ollamaConnected}
                onClick={() => void handlePullModel()}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{pulling ? 'Pulling...' : `Pull ${ollamaModel}`}</span>
              </Button>
            </div>

            <div className="rounded-xl bg-[var(--bg-card-elevated)] p-3 text-[11px] text-[var(--text-muted)]">
              Manual install instructions: Download Ollama for Windows from{' '}
              <span className="font-mono text-[var(--text-secondary)]">ollama.com</span>, then run{' '}
              <span className="font-mono text-sky-400">ollama pull {ollamaModel}</span> in terminal.
            </div>
          </CardContent>
        </Card>

        {/* Cloud Provider Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Cloud className="h-4 w-4 text-sky-400" />
                <span>Cloud AI Provider</span>
              </CardTitle>
              <Badge variant={settings?.hasCloudApiKey ? 'emerald' : 'muted'}>
                {settings?.hasCloudApiKey
                  ? `Key Saved (${settings.cloudApiKeyMasked})`
                  : 'No Key Stored'}
              </Badge>
            </div>
            <CardDescription>
              API keys are stored securely via Windows Credential Manager / DPAPI — never in plaintext SQLite or browser storage
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3">
              <div>
                <div className="font-medium text-[var(--text-primary)]">Allow Cloud AI Requests</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Required before sending prompts to any external cloud endpoint
                </div>
              </div>
              <Switch checked={allowCloudAI} onCheckedChange={setAllowCloudAI} />
            </div>

            <div>
              <label className="mb-1.5 block text-[var(--text-secondary)]">Provider Preset</label>
              <div className="flex flex-wrap gap-1.5">
                {CLOUD_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCloudProvider(p.id);
                      setCloudBaseUrl(p.baseUrl);
                      setCloudModel(p.defaultModel);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                      cloudProvider === p.id
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">API Base URL</label>
                <Input value={cloudBaseUrl} onChange={(e) => setCloudBaseUrl(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">Model Name</label>
                <Input value={cloudModel} onChange={(e) => setCloudModel(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-[var(--text-secondary)]">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                <span>API Key (stored in Windows Credential Manager)</span>
              </label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={
                    settings?.hasCloudApiKey
                      ? `Stored: ${settings.cloudApiKeyMasked} (enter to replace)`
                      : cloudProvider === 'gemini'
                        ? 'AIza... (from Google AI Studio)'
                        : 'sk-...'
                  }
                  data-testid="cloud-api-key-input"
                />
                {settings?.hasCloudApiKey && (
                  <Button variant="outline" size="icon" onClick={() => void handleDeleteApiKey()}>
                    <Trash2 className="h-4 w-4 text-rose-400" />
                  </Button>
                )}
              </div>
              {cloudProvider === 'gemini' && (
                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  Get a Gemini API key at{' '}
                  <span className="font-mono text-[var(--text-secondary)]">
                    aistudio.google.com/apikey
                  </span>{' '}
                  (stored in Windows Credential Manager).
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                <Shield className="h-3.5 w-3.5" />
                <span>
                  Backend:{' '}
                  {dependencies?.credentialStore.backend === 'windows-credential-manager'
                    ? 'Windows Credential Manager'
                    : 'DPAPI Encrypted'}
                </span>
              </div>
              <Button size="sm" onClick={() => void handleSaveCloudConfig()}>
                Save Cloud Config
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Speech Recognition, Piper TTS, and Mic Testing */}
      <Card>
        <CardHeader>
          <CardTitle>Speech Recognition (faster-whisper), Voice Synthesis (Piper TTS) & Microphone Test</CardTitle>
          <CardDescription>
            Speech recognition and language generation are configured independently
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-2 text-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-card-elevated)] p-3">
              <div>
                <div className="font-semibold">faster-whisper STT</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {dependencies?.whisper.detail}
                </div>
              </div>
              <Badge variant={dependencies?.whisper.available ? 'emerald' : 'amber'}>
                {dependencies?.whisper.available ? 'Ready' : 'Not Found'}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['tiny.en', 'base.en', 'small.en'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setWhisperModel(m)}
                  className={`rounded-lg border py-2 text-center font-medium cursor-pointer ${
                    whisperModel === m
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-[var(--text-secondary)]">
                Optional Whisper Executable or Python Path
              </label>
              <Input
                value={whisperPath}
                onChange={(e) => setWhisperPath(e.target.value)}
                placeholder="Auto-detect python or %LOCALAPPDATA%\SpeakMateAI\whisper\faster-whisper-xxl.exe"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-card-elevated)] p-3">
              <div>
                <div className="flex items-center gap-1.5 font-semibold">
                  <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                  <span>Piper TTS</span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {dependencies?.piper.detail}
                </div>
              </div>
              <Badge variant={dependencies?.piper.available ? 'emerald' : 'default'}>
                {dependencies?.piper.available ? 'Piper Active' : 'Windows Voice'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                value={piperPath}
                onChange={(e) => setPiperPath(e.target.value)}
                placeholder="Piper executable path (optional)"
              />
              <Input
                value={piperModelPath}
                onChange={(e) => setPiperModelPath(e.target.value)}
                placeholder="Voice .onnx path (optional)"
              />
            </div>

            <Button size="sm" onClick={() => void handleSaveSpeechPaths()}>
              Save Speech & Voice Paths
            </Button>
          </div>

          {/* Live Microphone Verification */}
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-5">
            <div>
              <div className="text-sm font-semibold">Hardware Microphone Diagnostic</div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Verify Windows audio input permissions and check live signal energy before starting a lesson.
              </p>
            </div>

            <div className="my-5 space-y-3">
              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all duration-100"
                  style={{ width: `${micTestActive ? Math.max(8, micLevel) : 0}%` }}
                />
              </div>
              {micResult && (
                <p className="text-xs text-emerald-400" data-testid="mic-diagnostic-result">
                  {micResult}
                </p>
              )}
            </div>

            <Button
              variant={micTestActive ? 'danger' : 'default'}
              onClick={() => void handleTestMicrophone()}
              data-testid="test-microphone-btn"
            >
              <Mic className="h-4 w-4" />
              <span>{micTestActive ? 'Stop & Verify Microphone' : 'Test Microphone'}</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
