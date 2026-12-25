import { describe, expect, it } from 'vitest';
import { createSqliteConnection } from '../../electron/database/connection';
import { runMigrations } from '../../electron/database/migrations';
import { ConversationRepository } from '../../electron/database/repositories/ConversationRepository';
import { ProgressRepository } from '../../electron/database/repositories/ProgressRepository';
import { UserRepository } from '../../electron/database/repositories/UserRepository';
import { buildDailyChallenges } from '../../electron/learning/DailyChallengeService';

describe('Learning Progress & Daily Challenges', () => {
  it('never fabricates grammar accuracy or speaking minutes on an empty database', () => {
    const db = createSqliteConnection({ dbPath: ':memory:' });
    runMigrations(db);

    const userRepo = new UserRepository(db);
    const progressRepo = new ProgressRepository(db);
    const user = userRepo.getDefaultUser();

    const stats = progressRepo.getOverallStats(user.id);
    expect(stats.totalSpeakingMinutes).toBe(0);
    expect(stats.grammarAttempts).toBe(0);
    expect(stats.grammarAccuracy).toBeNull();

    const streak = progressRepo.getStreak(user.id, '2026-06-10');
    expect(streak.currentStreak).toBe(0);

    db.close();
  });

  it('computes real accuracy, streaks across consecutive days, and resets streak after a missed day', () => {
    const db = createSqliteConnection({ dbPath: ':memory:' });
    runMigrations(db);

    const userRepo = new UserRepository(db);
    const progressRepo = new ProgressRepository(db);
    const user = userRepo.getDefaultUser();

    progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: 15,
      targetWords: 5,
      speakingSecondsDelta: 120,
      grammarAttemptDelta: 4,
      grammarCorrectDelta: 3,
      wordsLearnedDelta: 5,
      dateKey: '2026-06-10',
    });

    progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: 15,
      targetWords: 5,
      speakingSecondsDelta: 60,
      dateKey: '2026-06-11',
    });

    const stats = progressRepo.getOverallStats(user.id);
    expect(stats.totalSpeakingMinutes).toBe(3);
    expect(stats.grammarAccuracy).toBe(75);

    expect(progressRepo.getStreak(user.id, '2026-06-11').currentStreak).toBe(2);
    expect(progressRepo.getStreak(user.id, '2026-06-13').currentStreak).toBe(0);
    expect(progressRepo.getStreak(user.id, '2026-06-13').longestStreak).toBe(2);

    db.close();
  });

  it('updates daily challenge completion from real activity records', () => {
    const db = createSqliteConnection({ dbPath: ':memory:' });
    runMigrations(db);

    const userRepo = new UserRepository(db);
    const progressRepo = new ProgressRepository(db);
    const convRepo = new ConversationRepository(db);
    const user = userRepo.getDefaultUser();
    const todayKey = '2026-06-15';

    progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: 15,
      targetWords: 5,
      speakingSecondsDelta: 150,
      wordsLearnedDelta: 5,
      sentencesCorrectedDelta: 10,
      interviewQuestionsDelta: 5,
      dateKey: todayKey,
    });

    const conv = convRepo.create({
      userId: user.id,
      title: 'Intro',
      category: 'self-introduction',
      mode: 'speaking',
      level: 'A1',
    });
    db.prepare('UPDATE conversations SET started_at = ? WHERE id = ?').run(
      `${todayKey} 10:00:00`,
      conv.id
    );
    convRepo.addUserMessage({ conversationId: conv.id, content: 'Hi, I am Sam.' });
    convRepo.addAssistantMessage({
      conversationId: conv.id,
      providerUsed: 'ollama',
      tutor: {
        reply: 'Nice to meet you!',
        corrected_sentence: 'Hi, I am Sam.',
        grammar_errors: [],
        new_vocabulary: [],
        encouragement: 'Great!',
        next_question: 'Where are you from?',
      },
    });

    const goal = progressRepo.getOrCreateDailyGoal(user.id, 15, 5, todayKey);
    const challenges = buildDailyChallenges({
      todayGoal: goal,
      todayConversations: convRepo.list(user.id),
      todayDateKey: todayKey,
    });

    expect(challenges.find((c) => c.id === 'speak-2-min')?.completed).toBe(true);
    expect(challenges.find((c) => c.id === 'learn-5-words')?.completed).toBe(true);
    expect(challenges.find((c) => c.id === 'correct-10-sentences')?.completed).toBe(true);
    expect(challenges.find((c) => c.id === 'introduce-yourself')?.completed).toBe(true);
    expect(challenges.find((c) => c.id === 'interview-5-questions')?.completed).toBe(true);

    db.close();
  });
});
