import { useCallback, useEffect, useRef, useState } from 'react';
import { Briefcase, CheckCircle2, Mic, Send, Square, Volume2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type {
  ConversationRecord,
  InterviewCategory,
  MessageRecord,
  TutorGrammarError,
  TutorVocabularyItem,
} from '@/shared/types';
import { CoachingCard } from '@/components/speaking/CoachingCard';
import { MicrophoneButton } from '@/components/speaking/MicrophoneButton';
import { WaveformVisualizer } from '@/components/speaking/WaveformVisualizer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MicrophoneRecorder } from '@/lib/audioRecorder';
import { speakmate } from '@/lib/speakmateClient';
import { speakTutorText, stopSpeakingPlayback } from '@/lib/speechPlayer';
import { useAppStore } from '@/store/useAppStore';

const INTERVIEW_CATEGORIES: Array<{
  id: InterviewCategory;
  label: string;
  tip: string;
}> = [
  {
    id: 'hr',
    label: 'HR Interview',
    tip: 'Keep answers positive, structured, and around 3–5 clear sentences.',
  },
  {
    id: 'self-introduction',
    label: 'Self-Introduction',
    tip: 'Structure: Present role/study → Past experience → Future goal.',
  },
  {
    id: 'technical',
    label: 'Technical Interview',
    tip: 'Explain what the project did, what you built, and one challenge you solved.',
  },
  {
    id: 'behavioral',
    label: 'Behavioral (STAR)',
    tip: 'Use Situation → Task → Action → Result with simple past tense verbs.',
  },
  {
    id: 'communication',
    label: 'Communication Assessment',
    tip: 'Focus on polite phrasing, clarity, and calm pacing.',
  },
  {
    id: 'group-discussion',
    label: 'Group Discussion',
    tip: 'Open politely: "In my view..." or "I agree with that point, and..."',
  },
  {
    id: 'presentation',
    label: 'Professional Presentation',
    tip: 'Start with a clear topic sentence and end with one summary takeaway.',
  },
];

function safeArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function InterviewPrepPage() {
  const [searchParams] = useSearchParams();
  const initialCat = (searchParams.get('category') as InterviewCategory) || 'hr';
  const { settings, showToast, refreshDashboard } = useAppStore();

  const [category, setCategory] = useState<InterviewCategory>(
    INTERVIEW_CATEGORIES.some((c) => c.id === initialCat) ? initialCat : 'hr'
  );
  const [activeConv, setActiveConv] = useState<ConversationRecord | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [inputText, setInputText] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const recorderRef = useRef<MicrophoneRecorder | null>(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.cleanup();
      stopSpeakingPlayback();
    };
  }, []);

  useEffect(() => {
    if (!activeConv || activeConv.status !== 'active') return;
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [activeConv]);

  const startInterview = useCallback(
    async (cat: InterviewCategory) => {
      stopSpeakingPlayback();
      const res = await speakmate.conversations.start({
        category: cat,
        mode: 'interview',
      });
      setActiveConv(res.conversation);
      setMessages([res.openingMessage]);
      setElapsedSeconds(0);
      await speakTutorText({
        text: [res.tutor.reply, res.tutor.next_question].filter(Boolean).join(' '),
        speed: settings?.speechSpeed,
        speakerDeviceId: settings?.speakerDeviceId,
      });
    },
    [settings?.speakerDeviceId, settings?.speechSpeed]
  );

  const handleSendAnswer = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;

    let conv = activeConv;
    if (!conv || conv.status === 'completed') {
      const started = await speakmate.conversations.start({
        category,
        mode: 'interview',
      });
      conv = started.conversation;
      setActiveConv(conv);
      setMessages([started.openingMessage]);
    }

    setBusy(true);
    setInputText('');
    try {
      const res = await speakmate.conversations.sendMessage({
        conversationId: conv.id,
        text: clean,
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      await refreshDashboard();
      await speakTutorText({
        text: [res.tutor.reply, res.tutor.next_question].filter(Boolean).join(' '),
        speed: settings?.speechSpeed,
        speakerDeviceId: settings?.speakerDeviceId,
      });
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Interview feedback failed');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMic = async () => {
    if (recording && recorderRef.current) {
      const cap = recorderRef.current.stop();
      setRecording(false);
      setAnalyser(null);
      setBusy(true);
      try {
        const stt = await speakmate.speech.transcribe({ wavBytes: cap.wavBytes });
        if (stt.text.trim()) {
          await handleSendAnswer(stt.text);
        }
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Speech transcription failed');
      } finally {
        setBusy(false);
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
      showToast('error', err instanceof Error ? err.message : 'Microphone unavailable');
    }
  };

  const handleEndInterview = async () => {
    if (!activeConv) return;
    stopSpeakingPlayback();
    const ended = await speakmate.conversations.end({
      conversationId: activeConv.id,
      durationSeconds: Math.max(15, elapsedSeconds),
    });
    setActiveConv(ended);
    await refreshDashboard();
    showToast('success', 'Interview practice session saved!');
  };

  const activeCategoryMeta = INTERVIEW_CATEGORIES.find((c) => c.id === category)!;

  return (
    <div className="space-y-5" data-testid="interview-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Interview Preparation Studio</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Practice HR, Technical, Behavioral, and Workplace interviews with professional phrasing upgrades
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => void startInterview(category)}>
            <Briefcase className="h-4 w-4" /> Start Mock Interview
          </Button>
          {activeConv && activeConv.status !== 'completed' && (
            <Button variant="success" onClick={() => void handleEndInterview()}>
              <CheckCircle2 className="h-4 w-4" /> Finish Interview
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {INTERVIEW_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              category === c.id
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="flex h-[32rem] flex-col overflow-hidden lg:col-span-8">
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">Coaching Tip: </span>
            {activeCategoryMeta.tip}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Briefcase className="mb-3 h-10 w-10 text-sky-400" />
                <h2 className="text-base font-semibold">Select a track & start your mock interview</h2>
                <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
                  The AI interviewer will ask one question at a time, fix grammar gently, and suggest polished corporate English upgrades.
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                        isUser
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
                      }`}
                    >
                      <p>{m.content}</p>
                      {!isUser && m.nextQuestion && (
                        <p className="mt-2 font-semibold text-[var(--text-primary)] underline decoration-[var(--border-subtle)] underline-offset-4">
                          {m.nextQuestion}
                        </p>
                      )}
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() =>
                            void speakTutorText({
                              text: [m.content, m.nextQuestion].filter(Boolean).join(' '),
                              speed: settings?.speechSpeed,
                            })
                          }
                          className="mt-2 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-sky-400 cursor-pointer"
                        >
                          <Volume2 className="h-3 w-3" /> Replay question
                        </button>
                      )}
                    </div>

                    {!isUser && (
                      <div className="w-full max-w-[85%]">
                        <CoachingCard
                          correctedSentence={m.correctedSentence}
                          grammarErrors={safeArray<TutorGrammarError>(m.grammarErrorsJson)}
                          newVocabulary={safeArray<TutorVocabularyItem>(m.newVocabularyJson)}
                          encouragement={m.encouragement}
                          professionalUpgrade={m.professionalUpgrade}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendAnswer(inputText);
            }}
            className="flex gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3"
          >
            <Input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type your interview answer or speak using the microphone..."
              disabled={busy}
            />
            <Button type="submit" disabled={busy || !inputText.trim()}>
              <Send className="h-4 w-4" /> Submit
            </Button>
          </form>
        </Card>

        <Card className="flex flex-col justify-between p-5 lg:col-span-4">
          <div className="space-y-2">
            <CardTitle>Voice Response</CardTitle>
            <CardDescription>
              Speak your interview answer aloud to practice pacing and confidence.
            </CardDescription>
          </div>

          <div className="my-6 flex flex-col items-center gap-4">
            <MicrophoneButton
              recording={recording}
              disabled={busy}
              onToggle={() => void handleToggleMic()}
            />
            <WaveformVisualizer analyser={analyser} active={recording} />
            <Badge variant={recording ? 'rose' : 'default'}>
              {recording ? 'Recording Answer...' : busy ? 'Evaluating Answer...' : 'Mic Ready'}
            </Badge>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={stopSpeakingPlayback}
            >
              <Square className="h-3.5 w-3.5" /> Stop Audio
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => void handleToggleMic()}
            >
              <Mic className="h-3.5 w-3.5" /> {recording ? 'Finish' : 'Speak'}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
