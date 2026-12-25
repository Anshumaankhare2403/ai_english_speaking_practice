import { useCallback, useEffect, useRef, useState } from 'react';
import { Info, Mic, Square, Volume2 } from 'lucide-react';
import type {
  DifficultyTier,
  PronunciationComparisonResult,
  PronunciationSessionRecord,
} from '@/shared/types';
import { WaveformVisualizer } from '@/components/speaking/WaveformVisualizer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MicrophoneRecorder } from '@/lib/audioRecorder';
import { speakmate } from '@/lib/speakmateClient';
import { speakTutorText } from '@/lib/speechPlayer';
import { useAppStore } from '@/store/useAppStore';

interface PronunciationPrompt {
  id: string;
  text: string;
  phonetic: string;
  focus: string;
  tip: string;
  difficulty: DifficultyTier;
}

export function PronunciationCoachPage() {
  const { settings, showToast, refreshDashboard } = useAppStore();
  const [prompts, setPrompts] = useState<PronunciationPrompt[]>([]);
  const [selected, setSelected] = useState<PronunciationPrompt | null>(null);
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [comparison, setComparison] = useState<PronunciationComparisonResult | null>(null);
  const [history, setHistory] = useState<PronunciationSessionRecord[]>([]);
  const [manualRecognized, setManualRecognized] = useState('');
  const recorderRef = useRef<MicrophoneRecorder | null>(null);

  const loadData = useCallback(async () => {
    const [promptList, hist] = await Promise.all([
      speakmate.pronunciation.getPrompts(),
      speakmate.pronunciation.getHistory(),
    ]);
    setPrompts(promptList);
    setHistory(hist);
    setSelected((prev) => prev ?? promptList[0] ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      speakmate.pronunciation.getPrompts(),
      speakmate.pronunciation.getHistory(),
    ]).then(([promptList, hist]) => {
      if (!active) return;
      setPrompts(promptList);
      setHistory(hist);
      setSelected((prev) => prev ?? promptList[0] ?? null);
    });
    return () => {
      active = false;
      recorderRef.current?.cleanup();
    };
  }, []);

  const handlePlayReference = async () => {
    if (!selected) return;
    await speakTutorText({
      text: selected.text,
      speed: settings?.speechSpeed ?? 0.95,
      speakerDeviceId: settings?.speakerDeviceId,
    });
  };

  const handleRecordToggle = async () => {
    if (!selected) return;
    if (recording && recorderRef.current) {
      const captured = recorderRef.current.stop();
      setRecording(false);
      setAnalyser(null);
      setProcessing(true);
      try {
        const res = await speakmate.pronunciation.evaluateRecording({
          targetText: selected.text,
          phoneticGuide: selected.phonetic,
          difficulty: selected.difficulty,
          wavBytes: captured.wavBytes,
        });
        setComparison(res.comparison);
        await Promise.all([loadData(), refreshDashboard()]);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Pronunciation check failed');
      } finally {
        setProcessing(false);
      }
      return;
    }

    try {
      const rec = new MicrophoneRecorder();
      recorderRef.current = rec;
      const node = await rec.start({ deviceId: settings?.microphoneDeviceId });
      setAnalyser(node);
      setRecording(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Microphone access failed');
    }
  };

  const handleManualCompare = async () => {
    if (!selected || !manualRecognized.trim()) return;
    const res = await speakmate.pronunciation.evaluateTranscript({
      targetText: selected.text,
      recognizedText: manualRecognized,
      phoneticGuide: selected.phonetic,
      difficulty: selected.difficulty,
    });
    setComparison(res.comparison);
    setManualRecognized('');
    await Promise.all([loadData(), refreshDashboard()]);
  };

  return (
    <div className="space-y-6" data-testid="pronunciation-page">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Pronunciation Coach</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Listen to reference pronunciation, speak clearly, and compare recognized words against target phrases
        </p>
      </div>

      {/* Honest limitation disclosure required by specification */}
      <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-xs text-[var(--text-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-primary)]" />
        <div>
          <span className="font-semibold text-[var(--text-primary)]">Transparent Assessment Note:</span> SpeakMate AI checks pronunciation by comparing your speech recognition transcript (word accuracy, missing words, and word substitutions) alongside phonetic articulation tips. It does not claim acoustic phoneme-level scoring without a dedicated phonetic alignment model.
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {prompts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelected(p);
                  setComparison(null);
                }}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  selected?.id === p.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/35'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{p.focus}</span>
                  <Badge variant="muted">{p.difficulty}</Badge>
                </div>
                <p className="mt-1 text-sm font-medium">{p.text}</p>
              </button>
            ))}
          </div>

          {selected && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{selected.text}</CardTitle>
                  <Button variant="outline" size="sm" onClick={() => void handlePlayReference()}>
                    <Volume2 className="h-4 w-4 text-sky-400" /> Reference Audio
                  </Button>
                </div>
                <CardDescription className="font-mono text-xs text-emerald-400">
                  {selected.phonetic}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl bg-[var(--bg-card-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-sky-400">Articulation Tip: </span>
                  {selected.tip}
                </div>

                <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--border-subtle)] p-4">
                  <WaveformVisualizer analyser={analyser} active={recording} />
                  <Button
                    size="lg"
                    variant={recording ? 'danger' : 'default'}
                    disabled={processing}
                    onClick={() => void handleRecordToggle()}
                  >
                    {recording ? (
                      <>
                        <Square className="h-4 w-4" /> Stop & Compare
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" /> {processing ? 'Transcribing...' : 'Record Pronunciation'}
                      </>
                    )}
                  </Button>

                  <div className="flex w-full items-center gap-2 pt-2">
                    <Input
                      value={manualRecognized}
                      onChange={(e) => setManualRecognized(e.target.value)}
                      placeholder="Optional: paste/type recognized words to test comparison..."
                    />
                    <Button variant="outline" size="sm" onClick={() => void handleManualCompare()}>
                      Compare
                    </Button>
                  </div>
                </div>

                {comparison && (
                  <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">
                        Transcript Word Match: {comparison.wordMatchScore}%
                      </span>
                      <Badge variant="default">
                        {comparison.matchedCount} / {comparison.expectedCount} words matched
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {comparison.wordBreakdown.map((w, idx) => (
                        <span
                          key={idx}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                            w.status === 'matched'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : w.status === 'substituted'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : w.status === 'missing'
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {w.status === 'matched' && w.expected}
                          {w.status === 'substituted' && `${w.expected} (heard "${w.recognized}")`}
                          {w.status === 'missing' && `[missed: ${w.expected}]`}
                          {w.status === 'extra' && `[extra: ${w.recognized}]`}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-[var(--text-secondary)]">{comparison.coachingNote}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Practice History */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Pronunciation Practice Log</CardTitle>
            <CardDescription>Track word-recognition accuracy across repeat attempts</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[34rem] space-y-2.5 overflow-y-auto">
            {history.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No pronunciation drills recorded yet. Pick a sentence on the left to start practicing.
              </p>
            ) : (
              history.map((h) => (
                <div
                  key={h.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-primary)]">{h.targetText}</span>
                    <Badge variant={h.wordMatchScore >= 80 ? 'emerald' : 'amber'}>
                      {h.wordMatchScore}%
                    </Badge>
                  </div>
                  <div className="text-[var(--text-muted)]">
                    Recognized: &ldquo;{h.recognizedText || '(none)'}&rdquo;
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
