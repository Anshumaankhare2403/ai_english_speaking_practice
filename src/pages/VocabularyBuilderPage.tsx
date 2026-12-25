import { useCallback, useEffect, useState } from 'react';
import { BookMarked, Plus, RotateCw, Search, Volume2 } from 'lucide-react';
import type { DifficultyTier, VocabularyItem, VocabularyStatus } from '@/shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { speakmate } from '@/lib/speakmateClient';
import { speakTutorText } from '@/lib/speechPlayer';
import { useAppStore } from '@/store/useAppStore';

export function VocabularyBuilderPage() {
  const { settings, showToast, refreshDashboard } = useAppStore();

  const [items, setItems] = useState<VocabularyItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<VocabularyStatus | 'all'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyTier | 'all'>('all');
  const [savedOnly, setSavedOnly] = useState(false);

  const [flashcardMode, setFlashcardMode] = useState(false);
  const [dueCards, setDueCards] = useState<VocabularyItem[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');

  const loadVocabulary = useCallback(async () => {
    const [list, due] = await Promise.all([
      speakmate.vocabulary.list({
        search: search || undefined,
        status: statusFilter,
        difficulty: difficultyFilter,
        savedOnly: savedOnly || undefined,
      }),
      speakmate.vocabulary.list({ dueOnly: true }),
    ]);
    setItems(list);
    setDueCards(due);
  }, [difficultyFilter, savedOnly, search, statusFilter]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      speakmate.vocabulary.list({
        search: search || undefined,
        status: statusFilter,
        difficulty: difficultyFilter,
        savedOnly: savedOnly || undefined,
      }),
      speakmate.vocabulary.list({ dueOnly: true }),
    ]).then(([list, due]) => {
      if (!active) return;
      setItems(list);
      setDueCards(due);
    });
    return () => {
      active = false;
    };
  }, [difficultyFilter, savedOnly, search, statusFilter]);

  const handleToggleSaved = async (item: VocabularyItem) => {
    await speakmate.vocabulary.toggleSaved(item.id, !item.saved);
    await Promise.all([loadVocabulary(), refreshDashboard()]);
  };

  const handleAddWord = async () => {
    if (!newWord.trim() || !newMeaning.trim()) return;
    await speakmate.vocabulary.saveWord({
      word: newWord,
      meaning: newMeaning,
      exampleSentence: newExample || `I learned how to use "${newWord}" today.`,
      difficulty: 'beginner',
    });
    setNewWord('');
    setNewMeaning('');
    setNewExample('');
    setShowAddForm(false);
    showToast('success', 'Word added to your personal vocabulary!');
    await Promise.all([loadVocabulary(), refreshDashboard()]);
  };

  const handleReviewQuality = async (quality: 0 | 2 | 4 | 5) => {
    const card = dueCards[cardIndex];
    if (!card) return;
    await speakmate.vocabulary.reviewWord({ id: card.id, quality });
    setFlipped(false);
    if (cardIndex + 1 < dueCards.length) {
      setCardIndex((i) => i + 1);
    } else {
      setCardIndex(0);
      setFlashcardMode(false);
      showToast('success', 'Revision queue completed!');
    }
    await Promise.all([loadVocabulary(), refreshDashboard()]);
  };

  const activeCard = dueCards[cardIndex];

  return (
    <div className="space-y-6" data-testid="vocabulary-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Vocabulary Builder</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Learn daily & professional words with pronunciation audio and SM-2 spaced repetition
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={flashcardMode ? 'default' : 'outline'}
            onClick={() => {
              setFlashcardMode((v) => !v);
              setCardIndex(0);
              setFlipped(false);
            }}
            data-testid="toggle-flashcards-btn"
          >
            <RotateCw className="h-4 w-4" />
            <span>{flashcardMode ? 'Browse Word List' : `Revision Mode (${dueCards.length} due)`}</span>
          </Button>
          <Button onClick={() => setShowAddForm((v) => !v)}>
            <Plus className="h-4 w-4" /> Add Custom Word
          </Button>
        </div>
      </div>

      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>Save a New Word</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="Word (e.g., clarify)"
            />
            <Input
              value={newMeaning}
              onChange={(e) => setNewMeaning(e.target.value)}
              placeholder="Simple meaning"
            />
            <Input
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
              placeholder="Example sentence"
            />
            <Button onClick={() => void handleAddWord()}>Save Word</Button>
          </CardContent>
        </Card>
      )}

      {flashcardMode ? (
        <Card className="mx-auto max-w-xl p-6 text-center">
          {!activeCard ? (
            <div className="py-10 space-y-3">
              <h2 className="text-lg font-semibold">All caught up!</h2>
              <p className="text-sm text-[var(--text-muted)]">
                No flashcards are currently due for revision. Great work!
              </p>
              <Button variant="outline" onClick={() => setFlashcardMode(false)}>
                Return to Vocabulary List
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>
                  Card {cardIndex + 1} of {dueCards.length}
                </span>
                <Badge variant="default">{activeCard.status}</Badge>
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                className="min-h-[13rem] flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-6 cursor-pointer"
              >
                <div className="text-2xl font-bold text-sky-400">{activeCard.word}</div>
                {activeCard.phonetic && (
                  <div className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                    {activeCard.phonetic}
                  </div>
                )}

                {flipped ? (
                  <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-4">
                    <p className="text-sm text-[var(--text-primary)]">{activeCard.meaning}</p>
                    <p className="text-xs italic text-[var(--text-secondary)]">
                      &ldquo;{activeCard.exampleSentence}&rdquo;
                    </p>
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-[var(--text-muted)]">
                    Click card to reveal meaning & example
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    void speakTutorText({
                      text: `${activeCard.word}. ${activeCard.exampleSentence}`,
                      speed: settings?.speechSpeed,
                    })
                  }
                >
                  <Volume2 className="h-4 w-4" /> Pronounce
                </Button>
                <Button variant="danger" size="sm" onClick={() => void handleReviewQuality(0)}>
                  Again (Today)
                </Button>
                <Button variant="outline" size="sm" onClick={() => void handleReviewQuality(2)}>
                  Hard (1d)
                </Button>
                <Button variant="default" size="sm" onClick={() => void handleReviewQuality(4)}>
                  Good
                </Button>
                <Button variant="success" size="sm" onClick={() => void handleReviewQuality(5)}>
                  Easy
                </Button>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search words, meanings, or topics..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'new', 'learning', 'mastered'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-lg px-3 py-1.5 text-xs capitalize cursor-pointer ${
                    statusFilter === s
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                      : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`rounded-lg px-3 py-1.5 text-xs capitalize cursor-pointer ${
                    difficultyFilter === d
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                      : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <Button
              size="sm"
              variant={savedOnly ? 'default' : 'outline'}
              onClick={() => setSavedOnly((v) => !v)}
            >
              <BookMarked className="h-3.5 w-3.5" /> Saved Only
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg text-[var(--text-primary)]">{item.word}</CardTitle>
                      {item.phonetic && (
                        <div className="font-mono text-xs text-[var(--text-muted)]">
                          {item.phonetic}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          item.status === 'mastered'
                            ? 'emerald'
                            : item.status === 'learning'
                              ? 'default'
                              : 'muted'
                        }
                      >
                        {item.status}
                      </Badge>
                      <button
                        type="button"
                        onClick={() =>
                          void speakTutorText({
                            text: item.word,
                            speed: settings?.speechSpeed,
                          })
                        }
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-sky-400 cursor-pointer"
                        aria-label={`Pronounce ${item.word}`}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2.5 text-xs">
                  <p className="text-sm text-[var(--text-primary)]">{item.meaning}</p>
                  <p className="italic text-[var(--text-secondary)]">
                    &ldquo;{item.exampleSentence}&rdquo;
                  </p>

                  {item.synonyms.length > 0 && (
                    <div className="text-[var(--text-muted)]">
                      <span className="font-semibold text-emerald-400">Synonyms: </span>
                      {item.synonyms.join(', ')}
                    </div>
                  )}
                  {item.antonyms.length > 0 && (
                    <div className="text-[var(--text-muted)]">
                      <span className="font-semibold text-rose-400">Antonyms: </span>
                      {item.antonyms.join(', ')}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <Badge variant="muted">{item.difficulty}</Badge>
                    <Button
                      size="sm"
                      variant={item.saved ? 'success' : 'outline'}
                      onClick={() => void handleToggleSaved(item)}
                    >
                      {item.saved ? 'Saved' : 'Save Word'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
