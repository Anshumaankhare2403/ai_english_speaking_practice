import { useEffect, useState } from 'react';
import { Download, RotateCcw, Save, ShieldAlert, Trash2 } from 'lucide-react';
import type { EnglishLevel } from '@/shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { listAudioDevices } from '@/lib/audioRecorder';
import { speakmate } from '@/lib/speakmateClient';
import { speakTutorText } from '@/lib/speechPlayer';
import { useAppStore } from '@/store/useAppStore';

const ALL_LEVELS: EnglishLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export function SettingsPage() {
  const user = useAppStore((s) => s.user);
  const settings = useAppStore((s) => s.settings);
  return (
    <SettingsInner
      key={`${user ? 'u' : '0'}-${settings ? 's' : '0'}`}
    />
  );
}

function SettingsInner() {
  const { user, settings, setUser, setSettings, refreshDashboard, showToast } = useAppStore();

  const [name, setName] = useState(user?.name ?? '');
  const [level, setLevel] = useState<EnglishLevel>(user?.level ?? 'A1');
  const [goal, setGoal] = useState(user?.learningGoal ?? '');
  const [dailyMinutes, setDailyMinutes] = useState(user?.dailyTargetMinutes ?? 15);
  const [dailyWords, setDailyWords] = useState(user?.dailyWordTarget ?? 5);

  const [preferredVoice, setPreferredVoice] = useState(
    settings?.preferredVoice ?? 'en_US-lessac-medium'
  );
  const [speechSpeed, setSpeechSpeed] = useState(settings?.speechSpeed ?? 1.0);
  const [theme, setTheme] = useState<'dark' | 'light'>(settings?.theme ?? 'dark');
  const [micId, setMicId] = useState(settings?.microphoneDeviceId ?? 'default');
  const [speakerId, setSpeakerId] = useState(settings?.speakerDeviceId ?? 'default');
  const [preferLocal, setPreferLocal] = useState(Boolean(settings?.preferLocalInAuto));
  const [allowCloudAI, setAllowCloudAI] = useState(Boolean(settings?.allowCloudAI));
  const [allowCloudSpeech, setAllowCloudSpeech] = useState(Boolean(settings?.allowCloudSpeech));
  const [retainAudio, setRetainAudio] = useState(Boolean(settings?.retainAudioRecordings));

  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    void listAudioDevices().then((devs) => {
      setMicrophones(devs.microphones);
      setSpeakers(devs.speakers);
    });
  }, []);

  const handleSaveAll = async () => {
    try {
      const updatedUser = await speakmate.user.updateProfile({
        name: name.trim() || 'Learner',
        level,
        learningGoal: goal.trim() || 'Speak English confidently',
        dailyTargetMinutes: Number(dailyMinutes) || 15,
        dailyWordTarget: Number(dailyWords) || 5,
      });
      setUser(updatedUser);

      const updatedSettings = await speakmate.settings.update({
        preferredVoice: preferredVoice.trim(),
        speechSpeed: Number(speechSpeed),
        theme,
        microphoneDeviceId: micId,
        speakerDeviceId: speakerId,
        preferLocalInAuto: preferLocal,
        allowCloudAI,
        allowCloudSpeech,
        retainAudioRecordings: retainAudio,
      });
      setSettings(updatedSettings);
      await refreshDashboard();
      showToast('success', 'All profile, audio, and privacy settings saved.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  const handleExport = async () => {
    const res = await speakmate.settings.exportData();
    if (!res.canceled && res.filePath) {
      showToast('success', `Exported learning history to ${res.filePath}`);
    }
  };

  const handleClearHistory = async () => {
    await speakmate.settings.clearLearningHistory();
    setConfirmClear(false);
    await refreshDashboard();
    showToast('info', 'All conversations, mistakes, and progress metrics have been cleared.');
  };

  const handleResetSettings = async () => {
    const reset = await speakmate.settings.resetSettings();
    setSettings(reset);
    showToast('info', 'Application settings reset to defaults.');
  };

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Settings & Privacy Controls</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Customize your learner profile, voice devices, theme, offline preferences, and data privacy
          </p>
        </div>

        <Button onClick={() => void handleSaveAll()} data-testid="save-settings-btn">
          <Save className="h-4 w-4" /> Save All Settings
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* User Profile */}
        <Card>
          <CardHeader>
            <CardTitle>Learner Profile & Daily Targets</CardTitle>
            <CardDescription>Adapts tutor complexity, vocabulary, and daily goals</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <label className="mb-1 block text-[var(--text-secondary)]">Display Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div>
              <label className="mb-1.5 block text-[var(--text-secondary)]">English Level</label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      level === lvl
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[var(--text-secondary)]">Learning Goal</label>
              <Input value={goal} onChange={(e) => setGoal(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">
                  Daily Speaking Goal (min)
                </label>
                <Input
                  type="number"
                  min={5}
                  max={180}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">Daily Words Target</label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={dailyWords}
                  onChange={(e) => setDailyWords(Number(e.target.value))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Audio, Voice & Theme */}
        <Card>
          <CardHeader>
            <CardTitle>Audio Devices, Voice & Theme</CardTitle>
            <CardDescription>Choose microphone, speaker, speech speed, and color mode</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">Preferred Voice</label>
                <Input
                  value={preferredVoice}
                  onChange={(e) => setPreferredVoice(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">
                  Speech Speed ({speechSpeed.toFixed(2)}x)
                </label>
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    value={speechSpeed}
                    onChange={(e) => setSpeechSpeed(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void speakTutorText({
                        text: 'Hello! I am SpeakMate AI, your friendly English tutor.',
                        speed: speechSpeed,
                        speakerDeviceId: speakerId,
                      })
                    }
                  >
                    Preview
                  </Button>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[var(--text-secondary)]">Microphone Input</label>
              <select
                value={micId}
                onChange={(e) => setMicId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] px-3 text-xs text-[var(--text-primary)]"
              >
                <option value="default">System Default Microphone</option>
                {microphones.map((m, idx) => (
                  <option key={m.deviceId || idx} value={m.deviceId}>
                    {m.label || `Microphone ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[var(--text-secondary)]">Speaker Output</label>
              <select
                value={speakerId}
                onChange={(e) => setSpeakerId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] px-3 text-xs text-[var(--text-primary)]"
              >
                <option value="default">System Default Speaker</option>
                {speakers.map((s, idx) => (
                  <option key={s.deviceId || idx} value={s.deviceId}>
                    {s.label || `Speaker ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-card-elevated)] p-3">
              <div>
                  <div className="font-medium text-[var(--text-primary)]">Theme Appearance</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Obsidian Dark or Alabaster Light studio palette
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant={theme === 'dark' ? 'default' : 'outline'}
                    onClick={() => setTheme('dark')}
                  >
                    Obsidian
                  </Button>
                  <Button
                    size="sm"
                    variant={theme === 'light' ? 'default' : 'outline'}
                    onClick={() => setTheme('light')}
                  >
                    Alabaster
                  </Button>
                </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Offline & Privacy Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-emerald-400" />
            <span>Offline Preferences, Privacy & Data Management</span>
          </CardTitle>
          <CardDescription>
            Control cloud consent, audio recording retention, export, and reset options
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-card-elevated)] p-3.5">
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  Prefer Local AI in Auto Mode
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Try local Ollama first before falling back to Cloud AI
                </div>
              </div>
              <Switch checked={preferLocal} onCheckedChange={setPreferLocal} />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-card-elevated)] p-3.5">
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  Allow Cloud Text AI
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Permit sending conversation text to your configured Cloud LLM
                </div>
              </div>
              <Switch checked={allowCloudAI} onCheckedChange={setAllowCloudAI} />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-card-elevated)] p-3.5">
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  Allow Cloud Speech Transcription
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Off by default — microphone audio stays local unless explicitly enabled
                </div>
              </div>
              <Switch checked={allowCloudSpeech} onCheckedChange={setAllowCloudSpeech} />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-card-elevated)] p-3.5">
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  Retain Microphone Audio Files
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Off by default — temporary WAV audio is deleted immediately after transcription
                </div>
              </div>
              <Switch checked={retainAudio} onCheckedChange={setRetainAudio} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-4">
            <Button variant="outline" onClick={() => void handleExport()}>
              <Download className="h-4 w-4" /> Export Learning Data (JSON)
            </Button>

            <Button variant="outline" onClick={() => void handleResetSettings()}>
              <RotateCcw className="h-4 w-4" /> Reset Settings
            </Button>

            {!confirmClear ? (
              <Button variant="danger" onClick={() => setConfirmClear(true)}>
                <Trash2 className="h-4 w-4" /> Delete Learning History
              </Button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5">
                <span className="text-rose-700 dark:text-rose-300">Erase all conversations & progress?</span>
                <Button size="sm" variant="danger" onClick={() => void handleClearHistory()}>
                  Confirm Delete
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
