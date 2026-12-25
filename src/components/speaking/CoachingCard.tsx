import { useState } from 'react';
import { BookPlus, Check, ChevronDown, ChevronUp, Sparkles, Volume2 } from 'lucide-react';
import type { TutorGrammarError, TutorVocabularyItem } from '@/shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { speakmate } from '@/lib/speakmateClient';
import { useAppStore } from '@/store/useAppStore';

interface CoachingCardProps {
  correctedSentence: string | null;
  grammarErrors: TutorGrammarError[];
  newVocabulary: TutorVocabularyItem[];
  encouragement: string | null;
  professionalUpgrade?: string | null;
  onSpeakPhrase?: (text: string) => void;
}

export function CoachingCard({
  correctedSentence,
  grammarErrors,
  newVocabulary,
  encouragement,
  professionalUpgrade,
  onSpeakPhrase,
}: CoachingCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [savedWords, setSavedWords] = useState<Record<string, boolean>>({});
  const { showToast, refreshDashboard } = useAppStore();

  const hasContent =
    Boolean(correctedSentence) ||
    grammarErrors.length > 0 ||
    newVocabulary.length > 0 ||
    Boolean(professionalUpgrade);

  if (!hasContent) return null;

  const handleSaveWord = async (vocab: TutorVocabularyItem) => {
    try {
      await speakmate.vocabulary.saveWord({
        word: vocab.word,
        meaning: vocab.meaning,
        exampleSentence: vocab.example || correctedSentence || vocab.word,
        category: 'speaking',
        difficulty: 'beginner',
      });
      setSavedWords((prev) => ({ ...prev, [vocab.word]: true }));
      showToast('success', `Saved "${vocab.word}" to your Vocabulary Builder!`);
      void refreshDashboard();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save word');
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between text-left font-medium text-[var(--text-secondary)] cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--text-primary)]" />
          <span>Gentle Coaching Feedback</span>
          {grammarErrors.length > 0 && (
            <Badge variant="amber">{grammarErrors.length} grammar tip{grammarErrors.length > 1 ? 's' : ''}</Badge>
          )}
          {newVocabulary.length > 0 && (
            <Badge variant="emerald">{newVocabulary.length} new word{newVocabulary.length > 1 ? 's' : ''}</Badge>
          )}
        </span>
        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {expanded && (
        <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3">
          {correctedSentence && (
            <div className="rounded-lg bg-[var(--bg-card)] p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-400">Natural Sentence</span>
                {onSpeakPhrase && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => onSpeakPhrase(correctedSentence)}
                  >
                    <Volume2 className="h-3 w-3" /> Repeat
                  </Button>
                )}
              </div>
              <p className="mt-1 text-sm text-[var(--text-primary)]">{correctedSentence}</p>
            </div>
          )}

          {professionalUpgrade && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5">
              <div className="font-semibold text-[var(--text-primary)]">Professional Interview Upgrade</div>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{professionalUpgrade}</p>
            </div>
          )}

          {grammarErrors.length > 0 && (
            <div className="space-y-2">
              {grammarErrors.map((err, idx) => (
                <div
                  key={`${err.original}-${idx}`}
                  className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="amber">{err.category}</Badge>
                    <span className="line-through text-rose-400">{err.original}</span>
                    <span>→</span>
                    <span className="font-semibold text-emerald-400">{err.correction}</span>
                  </div>
                  <p className="mt-1.5 text-[var(--text-secondary)]">{err.explanation}</p>
                </div>
              ))}
            </div>
          )}

          {newVocabulary.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-secondary)]">New Vocabulary</div>
              {newVocabulary.map((v) => {
                const isSaved = Boolean(savedWords[v.word]);
                return (
                  <div
                    key={v.word}
                    className="flex items-start justify-between gap-3 rounded-lg bg-[var(--bg-card)] p-2.5"
                  >
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">{v.word}</div>
                      <div className="text-[var(--text-secondary)]">{v.meaning}</div>
                      {v.example && (
                        <div className="mt-0.5 italic text-[var(--text-muted)]">
                          &ldquo;{v.example}&rdquo;
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isSaved ? 'success' : 'outline'}
                      onClick={() => void handleSaveWord(v)}
                      data-testid={`save-vocab-${v.word}`}
                      className="shrink-0"
                    >
                      {isSaved ? <Check className="h-3.5 w-3.5" /> : <BookPlus className="h-3.5 w-3.5" />}
                      <span>{isSaved ? 'Saved' : 'Save Word'}</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {encouragement && (
            <div className="text-[11px] italic text-[var(--text-muted)]">{encouragement}</div>
          )}
        </div>
      )}
    </div>
  );
}
