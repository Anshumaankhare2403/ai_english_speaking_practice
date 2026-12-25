import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  History,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Square,
  StopCircle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type {
  ConversationRecord,
  MessageRecord,
  SpeakingCategory,
  TutorGrammarError,
  TutorVocabularyItem,
} from '@/shared/types';
import { SpeakMateDomeMark } from '@/components/brand/SpeakMateLogo';
import { CoachingCard } from '@/components/speaking/CoachingCard';
import { MicrophoneButton } from '@/components/speaking/MicrophoneButton';
import { WaveformVisualizer } from '@/components/speaking/WaveformVisualizer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { MicrophoneRecorder } from '@/lib/audioRecorder';
import { speakmate } from '@/lib/speakmateClient';
import { speakTutorText, stopSpeakingPlayback } from '@/lib/speechPlayer';
import { formatDuration } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

const CATEGORIES: Array<{ id: SpeakingCategory; label: string; hint: string }> = [
  { id: 'daily-life', label: 'Daily Life', hint: 'Morning routines, meals, hobbies' },
  { id: 'self-introduction', label: 'Self-Introduction', hint: 'Introduce yourself smoothly' },
  { id: 'college-life', label: 'College Life', hint: 'Classes, friends, projects' },
  { id: 'shopping', label: 'Shopping', hint: 'Prices, sizes, polite requests' },
  { id: 'travel', label: 'Travel', hint: 'Directions, tickets, hotels' },
  { id: 'friends-family', label: 'Friends & Family', hint: 'Stories & weekend plans' },
  { id: 'technology', label: 'Technology', hint: 'Apps, devices, digital habits' },
  { id: 'workplace', label: 'Workplace', hint: 'Meetings, updates, teamwork' },
  { id: 'job-interviews', label: 'Job Interviews', hint: 'Warmup interview English' },
  { id: 'group-discussions', label: 'Group Discussions', hint: 'Polite opinions & agreements' },
];

type AssistantPhase =
  | 'idle'
  | 'listening'
  | 'transcribing'
  | 'thinking'
  | 'speaking'
  | 'paused';

function safeJsonArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function SpeakingPracticePage() {
  const [searchParams] = useSearchParams();
  const initialCat = (searchParams.get('category') as SpeakingCategory) || 'daily-life';
  const { settings, aiStatus, showToast, refreshDashboard } = useAppStore();

  const [category, setCategory] = useState<SpeakingCategory>(
    CATEGORIES.some((c) => c.id === initialCat) ? initialCat : 'daily-life'
  );
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConv, setActiveConv] = useState<ConversationRecord | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [phase, setPhase] = useState<AssistantPhase>('idle');
  const [typedInput, setTypedInput] = useState('');
  const [streamingReply, setStreamingReply] = useState('');
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [pushToTalk, setPushToTalk] = useState(false);
  const [handsFree, setHandsFree] = useState(Boolean(settings?.handsFreeAutoSend));
  const [autoSpeakAI, setAutoSpeakAI] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [lastSpokenText, setLastSpokenText] = useState('');
  const [micError, setMicError] = useState<string | null>(null);

  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const heardSpeechRef = useRef(false);

  const loadHistory = useCallback(async () => {
    const list = await speakmate.conversations.list('speaking');
    setConversations(list);
  }, []);

  useEffect(() => {
    let active = true;
    void speakmate.conversations.list('speaking').then((list) => {
      if (active) setConversations(list);
    });
    return () => {
      active = false;
      recorderRef.current?.cleanup();
      stopSpeakingPlayback();
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = speakmate.ai.onStreamChunk(({ requestId, chunk, done }) => {
      if (requestId === activeRequestId) {
        if (!done && chunk) {
          setStreamingReply((prev) => prev + chunk);
        }
      }
    });
    return unsubscribe;
  }, [activeRequestId]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingReply]);

  useEffect(() => {
    if (!activeConv || activeConv.status !== 'active') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeConv]);

  const speakResponse = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      setLastSpokenText(text);
      if (!autoSpeakAI) return;
      setPhase('speaking');
      await speakTutorText({
        text,
        speed: settings?.speechSpeed ?? 1.0,
        speakerDeviceId: settings?.speakerDeviceId,
        onEnd: () => {
          setPhase((current) => (current === 'speaking' ? 'idle' : current));
        },
      });
    },
    [autoSpeakAI, settings?.speakerDeviceId, settings?.speechSpeed]
  );

  const handleStartSession = async (selectedCat = category) => {
    stopSpeakingPlayback();
    try {
      const res = await speakmate.conversations.start({
        category: selectedCat,
        mode: 'speaking',
      });
      setActiveConv(res.conversation);
      setMessages([res.openingMessage]);
      setElapsedSeconds(0);
      setPhase('idle');
      await loadHistory();
      const firstSpeak = [res.tutor.reply, res.tutor.next_question].filter(Boolean).join(' ');
      await speakResponse(firstSpeak);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to start speaking session');
    }
  };

  const handleSelectConversation = async (conv: ConversationRecord) => {
    stopSpeakingPlayback();
    const msgs = await speakmate.conversations.getMessages(conv.id);
    setActiveConv(conv);
    setMessages(msgs);
    setElapsedSeconds(conv.durationSeconds);
    setPhase(conv.status === 'paused' ? 'paused' : 'idle');
    setShowHistory(false);
  };

  const handleSendText = useCallback(
    async (textToSend: string) => {
      const clean = textToSend.trim();
      if (!clean) return;

      let conv = activeConv;
      if (!conv || conv.status === 'completed') {
        const started = await speakmate.conversations.start({
          category,
          mode: 'speaking',
        });
        conv = started.conversation;
        setActiveConv(conv);
        setMessages([started.openingMessage]);
      }

      if (conv.status === 'paused') {
        conv = await speakmate.conversations.resume(conv.id);
        setActiveConv(conv);
      }

      const reqId = `req-${Date.now()}`;
      setActiveRequestId(reqId);
      setStreamingReply('');
      setPhase('thinking');
      setTypedInput('');

      try {
        const result = await speakmate.conversations.sendMessage({
          conversationId: conv.id,
          text: clean,
          requestId: reqId,
        });

        setMessages((prev) => [...prev, result.userMessage, result.assistantMessage]);
        setStreamingReply('');
        setActiveRequestId(null);

        if (result.meta.usedFallback && result.meta.warning) {
          showToast('info', result.meta.warning);
        }

        const spoken = [result.tutor.reply, result.tutor.next_question].filter(Boolean).join(' ');
        await speakResponse(spoken);
        await Promise.all([loadHistory(), refreshDashboard()]);
      } catch (err) {
        setActiveRequestId(null);
        setStreamingReply('');
        setPhase('idle');
        const msg = err instanceof Error ? err.message : 'AI response failed';
        if (!msg.toLowerCase().includes('abort')) {
          showToast('error', msg);
        }
      }
    },
    [activeConv, category, loadHistory, refreshDashboard, showToast, speakResponse]
  );

  const stopRecordingAndTranscribe = useCallback(async () => {
    if (!recorderRef.current) return;
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    const captured = recorderRef.current.stop();
    setAnalyser(null);
    if (captured.durationSec < 0.25) {
      setPhase('idle');
      showToast('info', 'Recording was very short. Hold a bit longer while speaking.');
      return;
    }

    setPhase('transcribing');
    try {
      const stt = await speakmate.speech.transcribe({
        wavBytes: captured.wavBytes,
        language: 'en',
      });
      if (!stt.text.trim()) {
        setPhase('idle');
        showToast('info', 'No speech detected. Try speaking closer to the microphone.');
        return;
      }
      await handleSendText(stt.text);
    } catch (err) {
      setPhase('idle');
      showToast('error', err instanceof Error ? err.message : 'Speech transcription failed');
    }
  }, [handleSendText, showToast]);

  const startRecording = useCallback(async () => {
    setMicError(null);
    stopSpeakingPlayback();
    heardSpeechRef.current = false;

    try {
      const rec = new MicrophoneRecorder();
      recorderRef.current = rec;
      const node = await rec.start({
        deviceId: settings?.microphoneDeviceId,
        onEnergy: (rms) => {
          if (!handsFree) return;
          if (rms > 0.025) {
            heardSpeechRef.current = true;
            if (silenceTimerRef.current) {
              window.clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }
          } else if (heardSpeechRef.current && !silenceTimerRef.current) {
            silenceTimerRef.current = window.setTimeout(() => {
              void stopRecordingAndTranscribe();
            }, 1600);
          }
        },
      });
      setAnalyser(node);
      setPhase('listening');
    } catch (err) {
      setPhase('idle');
      setMicError(err instanceof Error ? err.message : 'Microphone unavailable');
    }
  }, [handsFree, settings, stopRecordingAndTranscribe]);

  const handleToggleRecording = () => {
    if (phase === 'listening') {
      void stopRecordingAndTranscribe();
    } else if (phase === 'idle' || phase === 'speaking') {
      void startRecording();
    }
  };

  // Keyboard Push-to-Talk support (Spacebar when not typing in input)
  useEffect(() => {
    if (!pushToTalk) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (phase === 'idle') void startRecording();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (phase === 'listening') void stopRecordingAndTranscribe();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase, pushToTalk, startRecording, stopRecordingAndTranscribe]);

  const handleCancelAI = async () => {
    if (activeRequestId) {
      await speakmate.conversations.cancelRequest(activeRequestId);
      setActiveRequestId(null);
      setStreamingReply('');
      setPhase('idle');
      showToast('info', 'AI request cancelled.');
    }
  };

  const handlePauseResume = async () => {
    if (!activeConv) return;
    if (activeConv.status === 'paused') {
      const resumed = await speakmate.conversations.resume(activeConv.id);
      setActiveConv(resumed);
      setPhase('idle');
    } else {
      stopSpeakingPlayback();
      recorderRef.current?.cleanup();
      setAnalyser(null);
      const paused = await speakmate.conversations.pause(activeConv.id);
      setActiveConv(paused);
      setPhase('paused');
    }
  };

  const handleEndSession = async () => {
    if (!activeConv) return;
    stopSpeakingPlayback();
    recorderRef.current?.cleanup();
    setAnalyser(null);
    const ended = await speakmate.conversations.end({
      conversationId: activeConv.id,
      durationSeconds: Math.max(elapsedSeconds, 15),
    });
    setActiveConv(ended);
    setPhase('idle');
    await Promise.all([loadHistory(), refreshDashboard()]);
    showToast('success', 'Session saved! Your speaking progress has been updated.');
  };

  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-4" data-testid="speaking-page">
      {/* Header Controls & Categories */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">AI Speaking Practice Room</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Speak naturally with your personal AI English tutor — one question at a time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            Timer: {formatDuration(elapsedSeconds)}
          </Badge>
          {activeConv && (
            <Badge variant={activeConv.status === 'completed' ? 'emerald' : 'muted'}>
              {activeConv.status.toUpperCase()}
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHistory((v) => !v)}
          >
            <History className="h-4 w-4" />
            <span>History ({conversations.length})</span>
          </Button>
          {activeConv && activeConv.status !== 'completed' && (
            <>
              <Button variant="outline" size="sm" onClick={handlePauseResume}>
                {activeConv.status === 'paused' ? (
                  <>
                    <Play className="h-4 w-4" /> Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" /> Pause
                  </>
                )}
              </Button>
              <Button
                variant="success"
                size="sm"
                onClick={handleEndSession}
                data-testid="end-session-btn"
              >
                <CheckCircle2 className="h-4 w-4" /> End Session
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Topic Selector */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setCategory(cat.id);
              if (!activeConv || activeConv.status === 'completed') {
                void handleStartSession(cat.id);
              }
            }}
            data-testid={`category-${cat.id}`}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              category === cat.id
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/40'
            }`}
          >
            {cat.label}
          </button>
        ))}
        <Button
          size="sm"
          variant="default"
          onClick={() => void handleStartSession(category)}
          data-testid="start-session-btn"
        >
          <Mic className="h-3.5 w-3.5" /> New Topic Session
        </Button>
      </div>

      {/* Main Split Area */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Conversation Transcript */}
        <Card className="flex min-h-0 flex-col overflow-hidden lg:col-span-8">
          <div className="flex-1 space-y-4 overflow-y-auto p-5" data-testid="conversation-transcript">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="mb-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-4 text-[var(--text-primary)]">
                  <SpeakMateDomeMark sizePx={64} />
                </div>
                <div className="editorial-kicker mb-1">SpeakMate English Studio</div>
                <h2 className="text-lg font-semibold">Ready to Practice English?</h2>
                <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">
                  Pick any topic above and click &ldquo;New Topic Session&rdquo;, or tap the microphone button below to begin speaking.
                </p>
                {aiStatus?.activeProviderPreview === 'none' && (
                  <p className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                    No AI provider is active yet. Open AI Model Manager to connect Ollama or a Cloud API key.
                  </p>
                )}
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const grammarErrors = safeJsonArray<TutorGrammarError>(msg.grammarErrorsJson);
                const newVocabulary = safeJsonArray<TutorVocabularyItem>(msg.newVocabularyJson);

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                        isUser
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <p className="leading-relaxed">{msg.content}</p>
                      {!isUser && msg.nextQuestion && (
                        <p className="mt-2 font-semibold text-[var(--text-primary)] underline decoration-[var(--border-subtle)] underline-offset-4">
                          {msg.nextQuestion}
                        </p>
                      )}

                      {!isUser && (
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void speakResponse(
                                [msg.content, msg.nextQuestion].filter(Boolean).join(' ')
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-sky-400 cursor-pointer"
                          >
                            <Volume2 className="h-3 w-3" /> Play voice
                          </button>
                        </div>
                      )}
                    </div>

                    {!isUser && (
                      <div className="w-full max-w-[85%]">
                        <CoachingCard
                          correctedSentence={msg.correctedSentence}
                          grammarErrors={grammarErrors}
                          newVocabulary={newVocabulary}
                          encouragement={msg.encouragement}
                          professionalUpgrade={msg.professionalUpgrade}
                          onSpeakPhrase={(phrase) => void speakResponse(phrase)}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {streamingReply && (
              <div className="max-w-[80%] rounded-2xl border border-sky-500/30 bg-[var(--bg-card-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                <div className="mb-1 font-semibold text-sky-400">Tutor is composing response...</div>
                <div className="line-clamp-3 opacity-80">{streamingReply}</div>
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Text fallback & manual message bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendText(typedInput);
            }}
            className="flex items-center gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3"
          >
            <Input
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder="Or type your English sentence here (press Enter to send)..."
              disabled={phase === 'thinking' || phase === 'transcribing'}
              data-testid="speaking-text-input"
            />
            {phase === 'thinking' ? (
              <Button
                type="button"
                variant="danger"
                onClick={() => void handleCancelAI()}
              >
                <StopCircle className="h-4 w-4" /> Cancel
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={!typedInput.trim() || phase === 'transcribing'}
                data-testid="speaking-send-btn"
              >
                <Send className="h-4 w-4" /> Send
              </Button>
            )}
          </form>
        </Card>

        {/* Right Voice Assistant Console */}
        <Card className="flex flex-col justify-between p-5 lg:col-span-4">
          {showHistory ? (
            <div className="flex h-full flex-col">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Past Speaking Sessions</h3>
                <Button variant="ghost" size="sm" onClick={() => setShowHistory(false)}>
                  Back to Mic
                </Button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto">
                {conversations.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No saved sessions yet.</p>
                ) : (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => void handleSelectConversation(c)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3 text-left hover:border-sky-500/40 cursor-pointer"
                    >
                      <div className="text-sm font-medium">{c.title}</div>
                      <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>{c.messageCount} messages</span>
                        <span>{formatDuration(c.durationSeconds)}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <Badge
                  variant={
                    phase === 'listening'
                      ? 'rose'
                      : phase === 'thinking' || phase === 'transcribing'
                        ? 'amber'
                        : phase === 'speaking'
                          ? 'emerald'
                          : 'default'
                  }
                  data-testid="speaking-status-badge"
                >
                  {phase === 'idle' && 'Ready to Listen'}
                  {phase === 'listening' && 'Listening to You...'}
                  {phase === 'transcribing' && 'Transcribing Speech...'}
                  {phase === 'thinking' && 'Tutor Thinking...'}
                  {phase === 'speaking' && 'Tutor Speaking...'}
                  {phase === 'paused' && 'Session Paused'}
                </Badge>

                <button
                  type="button"
                  onClick={() => {
                    if (autoSpeakAI) stopSpeakingPlayback();
                    setAutoSpeakAI((v) => !v);
                  }}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] cursor-pointer"
                  title={autoSpeakAI ? 'Mute AI voice' : 'Unmute AI voice'}
                >
                  {autoSpeakAI ? (
                    <Volume2 className="h-4 w-4 text-sky-400" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="my-6 flex flex-col items-center justify-center gap-5">
                <MicrophoneButton
                  recording={phase === 'listening'}
                  disabled={phase === 'thinking' || phase === 'transcribing' || phase === 'paused'}
                  pushToTalk={pushToTalk}
                  onToggle={handleToggleRecording}
                  onPushStart={() => void startRecording()}
                  onPushEnd={() => void stopRecordingAndTranscribe()}
                />

                <WaveformVisualizer
                  analyser={analyser}
                  active={phase === 'listening' || phase === 'speaking'}
                  accent={phase === 'speaking' ? 'emerald' : 'sky'}
                />

                <p className="text-center text-xs text-[var(--text-muted)]">
                  {pushToTalk
                    ? 'Hold the microphone button or Spacebar while speaking'
                    : phase === 'listening'
                      ? 'Tap the square button when you finish speaking'
                      : 'Tap microphone to start speaking in English'}
                </p>

                {micError && (
                  <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-center text-xs font-medium text-rose-700 dark:text-rose-300">
                    {micError}
                  </p>
                )}
              </div>

              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Push-to-Talk Mode (Spacebar)</span>
                  <Switch checked={pushToTalk} onCheckedChange={setPushToTalk} />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Hands-Free Auto-Send</span>
                  <Switch checked={handsFree} onCheckedChange={setHandsFree} />
                </div>

                <div className="flex gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    disabled={!lastSpokenText}
                    onClick={() => void speakResponse(lastSpokenText)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Repeat AI
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={stopSpeakingPlayback}
                  >
                    <Square className="h-3.5 w-3.5" /> Stop Audio
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
