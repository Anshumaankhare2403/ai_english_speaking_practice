import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Sparkles, Wand2, XCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type {
  DifficultyTier,
  ExerciseRecord,
  GrammarCorrectionDetail,
  GrammarMistakeRecord,
} from '@/shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { speakmate } from '@/lib/speakmateClient';
import { useAppStore } from '@/store/useAppStore';

const TOPICS = [
  'all',
  'Tenses',
  'Articles',
  'Prepositions',
  'Pronouns',
  'Subject-Verb Agreement',
  'Sentence Construction',
  'Question Formation',
  'Common English Mistakes',
  'Sentence Correction',
];

function CorrectionSevenPointCard({ detail }: { detail: GrammarCorrectionDetail }) {
  const [practiceInput, setPracticeInput] = useState('');
  const [practiceChecked, setPracticeChecked] = useState<boolean | null>(null);

  const checkPractice = () => {
    const norm = (s: string) =>
      s.trim().toLowerCase().replace(/[.!?]+$/g, '').replace(/\s+/g, ' ');
    setPracticeChecked(norm(practiceInput) === norm(detail.practiceExercise.expectedAnswer));
  };

  return (
    <Card className="border-sky-500/30 bg-[var(--bg-card-elevated)]" data-testid="grammar-7point-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">7-Part Grammar Breakdown</CardTitle>
          <Badge variant="amber">3. {detail.mistakeCategory}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3">
            <div className="text-xs font-semibold text-rose-400">1. Original Sentence</div>
            <p className="mt-1">{detail.originalSentence}</p>
          </div>
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
            <div className="text-xs font-semibold text-emerald-400">2. Corrected Sentence</div>
            <p className="mt-1 font-medium">{detail.correctedSentence}</p>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-card)] p-3">
          <div className="text-xs font-semibold text-sky-400">4. Explanation</div>
          <p className="mt-1 text-[var(--text-secondary)]">{detail.explanation}</p>
        </div>

        <div className="rounded-xl bg-[var(--bg-card)] p-3">
          <div className="text-xs font-semibold text-sky-400">5. Correct Grammar Rule</div>
          <p className="mt-1 text-[var(--text-secondary)]">{detail.grammarRule}</p>
        </div>

        <div className="rounded-xl bg-[var(--bg-card)] p-3">
          <div className="text-xs font-semibold text-emerald-400">6. Two Example Sentences</div>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--text-secondary)]">
            <li>{detail.examples[0]}</li>
            <li>{detail.examples[1]}</li>
          </ul>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2">
          <div className="text-xs font-semibold text-sky-400">7. Practice Exercise</div>
          <p className="text-[var(--text-secondary)]">{detail.practiceExercise.prompt}</p>
          <p className="text-xs text-[var(--text-muted)]">Hint: {detail.practiceExercise.hint}</p>
          <div className="flex gap-2 pt-1">
            <Input
              value={practiceInput}
              onChange={(e) => {
                setPracticeInput(e.target.value);
                setPracticeChecked(null);
              }}
              placeholder="Write your practice answer..."
            />
            <Button size="sm" onClick={checkPractice}>
              Check
            </Button>
          </div>
          {practiceChecked !== null && (
            <div className={`text-xs font-medium ${practiceChecked ? 'text-emerald-400' : 'text-amber-400'}`}>
              {practiceChecked
                ? 'Correct! Great application of the rule.'
                : `Expected: "${detail.practiceExercise.expectedAnswer}"`}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function GrammarLabPage() {
  const [searchParams] = useSearchParams();
  const { showToast, refreshDashboard } = useAppStore();

  const [difficulty, setDifficulty] = useState<DifficultyTier | 'all'>('all');
  const [topic, setTopic] = useState<string>(searchParams.get('topic') || 'all');
  const [exercises, setExercises] = useState<ExerciseRecord[]>([]);
  const [selectedEx, setSelectedEx] = useState<ExerciseRecord | null>(null);
  const [answer, setAnswer] = useState('');
  const [attemptResult, setAttemptResult] = useState<{
    isCorrect: boolean;
    feedback: string;
    correction: GrammarCorrectionDetail;
  } | null>(null);

  const [customSentence, setCustomSentence] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [customDetail, setCustomDetail] = useState<GrammarCorrectionDetail | null>(null);
  const [mistakes, setMistakes] = useState<GrammarMistakeRecord[]>([]);

  const loadData = useCallback(async () => {
    const [exList, mistakeList] = await Promise.all([
      speakmate.grammar.getExercises({
        difficulty: difficulty === 'all' ? undefined : difficulty,
        topic: topic === 'all' ? undefined : topic,
      }),
      speakmate.grammar.getMistakes(),
    ]);
    setExercises(exList);
    setMistakes(mistakeList);
    setSelectedEx((prev) =>
      prev && exList.some((e) => e.id === prev.id) ? prev : exList[0] ?? null
    );
  }, [difficulty, topic]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      speakmate.grammar.getExercises({
        difficulty: difficulty === 'all' ? undefined : difficulty,
        topic: topic === 'all' ? undefined : topic,
      }),
      speakmate.grammar.getMistakes(),
    ]).then(([exList, mistakeList]) => {
      if (!active) return;
      setExercises(exList);
      setMistakes(mistakeList);
      setSelectedEx((prev) =>
        prev && exList.some((e) => e.id === prev.id) ? prev : exList[0] ?? null
      );
    });
    return () => {
      active = false;
    };
  }, [difficulty, topic]);

  const handleSubmitExercise = async () => {
    if (!selectedEx || !answer.trim()) return;
    try {
      const res = await speakmate.grammar.submitExerciseAttempt({
        exerciseId: selectedEx.id,
        userAnswer: answer,
      });
      setAttemptResult({
        isCorrect: res.isCorrect,
        feedback: res.attempt.feedback,
        correction: res.correction,
      });
      await Promise.all([loadData(), refreshDashboard()]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to check exercise');
    }
  };

  const handleAnalyzeCustom = async () => {
    if (!customSentence.trim()) return;
    setAnalyzing(true);
    try {
      const detail = await speakmate.grammar.analyzeSentence({
        sentence: customSentence,
        difficulty: difficulty === 'all' ? 'beginner' : difficulty,
        topic: topic === 'all' ? undefined : topic,
      });
      setCustomDetail(detail);
      await Promise.all([loadData(), refreshDashboard()]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'AI sentence check failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleToggleMastered = async (m: GrammarMistakeRecord) => {
    await speakmate.grammar.markMistakeMastered(m.id, !m.mastered);
    await loadData();
  };

  return (
    <div className="space-y-6" data-testid="grammar-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Grammar Lab</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Interactive grammar drills and AI sentence analysis with 7-step rule breakdowns
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setDifficulty(tier)}
              className={`rounded-full border px-3 py-1 text-xs font-medium capitalize cursor-pointer ${
                difficulty === tier
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>

      {/* Topic chips */}
      <div className="flex flex-wrap gap-1.5">
        {TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(t)}
            className={`rounded-lg px-2.5 py-1 text-xs transition-colors cursor-pointer ${
              topic === t
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                : 'bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t === 'all' ? 'All Topics' : t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Exercise Runner */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Interactive Grammar Exercises ({exercises.length})</CardTitle>
              <CardDescription>Choose an exercise and type the corrected English sentence</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {exercises.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      setSelectedEx(ex);
                      setAnswer('');
                      setAttemptResult(null);
                    }}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs cursor-pointer ${
                      selectedEx?.id === ex.id
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/35'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
                    }`}
                  >
                    <div className="font-semibold">{ex.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {ex.topic} • {ex.difficulty}
                    </div>
                  </button>
                ))}
              </div>

              {selectedEx && (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant="default">{selectedEx.topic}</Badge>
                    <Badge variant="muted">{selectedEx.difficulty}</Badge>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">{selectedEx.prompt}</p>
                  <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-sm">
                    <span className="text-xs font-semibold text-amber-400">Incorrect: </span>
                    {selectedEx.incorrectSentence}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">Hint: {selectedEx.hint}</p>

                  <div className="flex gap-2">
                    <Input
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="Type the corrected sentence..."
                      data-testid="grammar-exercise-input"
                    />
                    <Button onClick={handleSubmitExercise} data-testid="grammar-check-btn">
                      Check Answer
                    </Button>
                  </div>

                  {attemptResult && (
                    <div
                      className={`flex items-center gap-2 rounded-lg p-3 text-sm ${
                        attemptResult.isCorrect
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {attemptResult.isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>{attemptResult.feedback}</span>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {attemptResult && <CorrectionSevenPointCard detail={attemptResult.correction} />}
        </div>

        {/* AI Sentence Analyzer + Recurring Mistakes */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wand2 className="h-4 w-4 text-sky-400" />
                <span>AI Sentence Corrector</span>
              </CardTitle>
              <CardDescription>
                Write any English sentence to get a full 7-part grammar explanation from your active AI tutor
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={customSentence}
                onChange={(e) => setCustomSentence(e.target.value)}
                placeholder="Example: She go to market yesterday and buy a apple."
                data-testid="grammar-custom-input"
              />
              <Button
                className="w-full"
                disabled={analyzing || !customSentence.trim()}
                onClick={handleAnalyzeCustom}
                data-testid="grammar-analyze-btn"
              >
                <Sparkles className="h-4 w-4" />
                <span>{analyzing ? 'Analyzing Sentence...' : 'Analyze & Explain Grammar'}</span>
              </Button>
            </CardContent>
          </Card>

          {customDetail && <CorrectionSevenPointCard detail={customDetail} />}

          <Card>
            <CardHeader>
              <CardTitle>Your Mistake Tracker ({mistakes.length})</CardTitle>
              <CardDescription>Mark mistakes mastered once you stop repeating them</CardDescription>
            </CardHeader>
            <CardContent className="max-h-72 space-y-2 overflow-y-auto">
              {mistakes.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No logged grammar mistakes yet.
                </p>
              ) : (
                mistakes.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={m.mastered ? 'emerald' : 'amber'}>{m.category}</Badge>
                        <span className="text-[var(--text-muted)]">({m.occurrences}x)</span>
                      </div>
                      <div className="mt-1 line-through text-rose-400">{m.originalSentence}</div>
                      <div className="font-medium text-emerald-400">{m.correctedSentence}</div>
                    </div>
                    <Button
                      size="sm"
                      variant={m.mastered ? 'success' : 'outline'}
                      onClick={() => void handleToggleMastered(m)}
                    >
                      {m.mastered ? 'Mastered' : 'Mark Done'}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
