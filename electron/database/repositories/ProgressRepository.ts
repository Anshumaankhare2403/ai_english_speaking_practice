import type Database from 'better-sqlite3';
import type { DailyGoalRecord, LearningStreakRecord } from '../../../src/shared/types';
import {
  formatShortDayLabel,
  getPreviousDateKey,
  getRecentDateKeys,
  toLocalDateKey,
} from '../dateUtils';

interface DailyGoalRow {
  id: number;
  user_id: number;
  date: string;
  target_minutes: number;
  completed_minutes: number;
  target_words: number;
  words_learned: number;
  sentences_corrected: number;
  interview_questions_count: number;
  goal_met: number;
}

interface ProgressRow {
  date: string;
  speaking_seconds: number;
  conversations_completed: number;
  grammar_attempts: number;
  grammar_correct: number;
  words_learned: number;
  pronunciation_sessions: number;
  avg_word_match: number | null;
}

interface StreakRow {
  id: number;
  user_id: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  total_active_days: number;
}

function mapDailyGoal(row: DailyGoalRow): DailyGoalRecord {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    targetMinutes: row.target_minutes,
    completedMinutes: Number(row.completed_minutes.toFixed(1)),
    targetWords: row.target_words,
    wordsLearned: row.words_learned,
    sentencesCorrected: row.sentences_corrected,
    interviewQuestionsCount: row.interview_questions_count,
    goalMet: row.goal_met === 1,
  };
}

function mapStreak(row: StreakRow): LearningStreakRecord {
  return {
    id: row.id,
    userId: row.user_id,
    currentStreak: row.current_streak,
    longestStreak: row.longest_streak,
    lastActiveDate: row.last_active_date,
    totalActiveDays: row.total_active_days,
  };
}

export class ProgressRepository {
  constructor(private readonly db: Database.Database) {}

  getOrCreateDailyGoal(
    userId: number,
    targetMinutes: number,
    targetWords: number,
    dateKey: string = toLocalDateKey()
  ): DailyGoalRecord {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO daily_goals (user_id, date, target_minutes, target_words)
         VALUES (?, ?, ?, ?)`
      )
      .run(userId, dateKey, targetMinutes, targetWords);

    this.db
      .prepare(
        `UPDATE daily_goals
         SET target_minutes = ?, target_words = ?, updated_at = datetime('now')
         WHERE user_id = ? AND date = ?`
      )
      .run(targetMinutes, targetWords, userId, dateKey);

    const row = this.db
      .prepare('SELECT * FROM daily_goals WHERE user_id = ? AND date = ?')
      .get(userId, dateKey) as DailyGoalRow;
    return mapDailyGoal(row);
  }

  private ensureProgressRow(userId: number, dateKey: string): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO progress (user_id, date)
         VALUES (?, ?)`
      )
      .run(userId, dateKey);
  }

  touchStreak(userId: number, dateKey: string = toLocalDateKey()): LearningStreakRecord {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO learning_streaks (user_id, current_streak, longest_streak, last_active_date, total_active_days)
         VALUES (?, 0, 0, NULL, 0)`
      )
      .run(userId);

    const row = this.db
      .prepare('SELECT * FROM learning_streaks WHERE user_id = ?')
      .get(userId) as StreakRow;

    if (row.last_active_date === dateKey) {
      return mapStreak(row);
    }

    const yesterday = getPreviousDateKey(dateKey);
    const nextCurrent =
      row.last_active_date === yesterday ? row.current_streak + 1 : 1;
    const nextLongest = Math.max(row.longest_streak, nextCurrent);
    const nextTotalDays = row.total_active_days + 1;

    this.db
      .prepare(
        `UPDATE learning_streaks
         SET current_streak = ?,
             longest_streak = ?,
             last_active_date = ?,
             total_active_days = ?,
             updated_at = datetime('now')
         WHERE user_id = ?`
      )
      .run(nextCurrent, nextLongest, dateKey, nextTotalDays, userId);

    return this.getStreak(userId, dateKey);
  }

  getStreak(userId: number, todayKey: string = toLocalDateKey()): LearningStreakRecord {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO learning_streaks (user_id, current_streak, longest_streak, last_active_date, total_active_days)
         VALUES (?, 0, 0, NULL, 0)`
      )
      .run(userId);

    const row = this.db
      .prepare('SELECT * FROM learning_streaks WHERE user_id = ?')
      .get(userId) as StreakRow;

    // If user missed yesterday and hasn't logged today yet, current active streak is 0 (longest stays intact)
    const yesterday = getPreviousDateKey(todayKey);
    const active =
      row.last_active_date === todayKey || row.last_active_date === yesterday
        ? row.current_streak
        : 0;

    return {
      ...mapStreak(row),
      currentStreak: active,
    };
  }

  recordActivity(input: {
    userId: number;
    targetMinutes: number;
    targetWords: number;
    speakingSecondsDelta?: number;
    conversationsCompletedDelta?: number;
    grammarAttemptDelta?: number;
    grammarCorrectDelta?: number;
    sentencesCorrectedDelta?: number;
    wordsLearnedDelta?: number;
    pronunciationSessionScore?: number;
    interviewQuestionsDelta?: number;
    dateKey?: string;
  }): void {
    const dateKey = input.dateKey ?? toLocalDateKey();

    const tx = this.db.transaction(() => {
      this.getOrCreateDailyGoal(
        input.userId,
        input.targetMinutes,
        input.targetWords,
        dateKey
      );
      this.ensureProgressRow(input.userId, dateKey);

      const minutesDelta = (input.speakingSecondsDelta ?? 0) / 60;

      this.db
        .prepare(
          `UPDATE daily_goals
           SET completed_minutes = completed_minutes + ?,
               words_learned = words_learned + ?,
               sentences_corrected = sentences_corrected + ?,
               interview_questions_count = interview_questions_count + ?,
               goal_met = CASE
                 WHEN (completed_minutes + ?) >= target_minutes
                   OR (words_learned + ?) >= target_words THEN 1
                 ELSE goal_met
               END,
               updated_at = datetime('now')
           WHERE user_id = ? AND date = ?`
        )
        .run(
          minutesDelta,
          input.wordsLearnedDelta ?? 0,
          input.sentencesCorrectedDelta ?? 0,
          input.interviewQuestionsDelta ?? 0,
          minutesDelta,
          input.wordsLearnedDelta ?? 0,
          input.userId,
          dateKey
        );

      const existingProgress = this.db
        .prepare('SELECT * FROM progress WHERE user_id = ? AND date = ?')
        .get(input.userId, dateKey) as ProgressRow;

      let nextPronCount = existingProgress.pronunciation_sessions;
      let nextAvgMatch = existingProgress.avg_word_match;
      if (input.pronunciationSessionScore !== undefined) {
        const prevTotal =
          (existingProgress.avg_word_match ?? 0) * existingProgress.pronunciation_sessions;
        nextPronCount += 1;
        nextAvgMatch = Number(
          ((prevTotal + input.pronunciationSessionScore) / nextPronCount).toFixed(1)
        );
      }

      this.db
        .prepare(
          `UPDATE progress
           SET speaking_seconds = speaking_seconds + ?,
               conversations_completed = conversations_completed + ?,
               grammar_attempts = grammar_attempts + ?,
               grammar_correct = grammar_correct + ?,
               words_learned = words_learned + ?,
               pronunciation_sessions = ?,
               avg_word_match = ?,
               updated_at = datetime('now')
           WHERE user_id = ? AND date = ?`
        )
        .run(
          input.speakingSecondsDelta ?? 0,
          input.conversationsCompletedDelta ?? 0,
          input.grammarAttemptDelta ?? 0,
          input.grammarCorrectDelta ?? 0,
          input.wordsLearnedDelta ?? 0,
          nextPronCount,
          nextAvgMatch,
          input.userId,
          dateKey
        );

      this.touchStreak(input.userId, dateKey);
    });

    tx();
  }

  getDailySeries(
    userId: number,
    days: number,
    endDate: Date = new Date()
  ): Array<{
    date: string;
    label: string;
    speakingMinutes: number;
    conversationsCompleted: number;
    grammarAccuracy: number | null;
    wordsLearned: number;
    sentencesPracticed: number;
    pronunciationScore: number | null;
  }> {
    const keys = getRecentDateKeys(days, endDate);
    const startKey = keys[0];

    const rows = this.db
      .prepare(
        `SELECT * FROM progress
         WHERE user_id = ? AND date >= ?
         ORDER BY date ASC`
      )
      .all(userId, startKey) as ProgressRow[];

    const goalRows = this.db
      .prepare(
        `SELECT date, sentences_corrected FROM daily_goals
         WHERE user_id = ? AND date >= ?`
      )
      .all(userId, startKey) as Array<{ date: string; sentences_corrected: number }>;

    const progressMap = new Map(rows.map((r) => [r.date, r]));
    const sentencesMap = new Map(goalRows.map((g) => [g.date, g.sentences_corrected]));

    return keys.map((dateKey) => {
      const p = progressMap.get(dateKey);
      const grammarAccuracy =
        p && p.grammar_attempts > 0
          ? Number(((p.grammar_correct / p.grammar_attempts) * 100).toFixed(1))
          : null;

      return {
        date: dateKey,
        label: formatShortDayLabel(dateKey),
        speakingMinutes: p ? Number((p.speaking_seconds / 60).toFixed(1)) : 0,
        conversationsCompleted: p ? p.conversations_completed : 0,
        grammarAccuracy,
        wordsLearned: p ? p.words_learned : 0,
        sentencesPracticed: (p ? p.grammar_attempts : 0) + (sentencesMap.get(dateKey) ?? 0),
        pronunciationScore: p?.avg_word_match ?? null,
      };
    });
  }

  getOverallStats(userId: number): {
    totalSpeakingMinutes: number;
    grammarAttempts: number;
    grammarCorrect: number;
    grammarAccuracy: number | null;
  } {
    const row = this.db
      .prepare(
        `SELECT COALESCE(SUM(speaking_seconds), 0) AS totalSeconds,
                COALESCE(SUM(grammar_attempts), 0) AS attempts,
                COALESCE(SUM(grammar_correct), 0) AS correct
         FROM progress
         WHERE user_id = ?`
      )
      .get(userId) as { totalSeconds: number; attempts: number; correct: number };

    return {
      totalSpeakingMinutes: Number((row.totalSeconds / 60).toFixed(1)),
      grammarAttempts: row.attempts,
      grammarCorrect: row.correct,
      grammarAccuracy:
        row.attempts > 0 ? Number(((row.correct / row.attempts) * 100).toFixed(1)) : null,
    };
  }

  clearAllUserLearningHistory(userId: number): void {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE user_id = ?)').run(userId);
      this.db.prepare('DELETE FROM conversations WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM grammar_mistakes WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM pronunciation_sessions WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM daily_goals WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM progress WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM exercise_attempts WHERE user_id = ?').run(userId);
      this.db
        .prepare(
          `UPDATE vocabulary
           SET status = 'new', saved = 0, ease_factor = 2.5, interval_days = 0, repetitions = 0,
               next_review_at = datetime('now'), last_reviewed_at = NULL
           WHERE user_id = ?`
        )
        .run(userId);
      this.db
        .prepare(
          `UPDATE learning_streaks
           SET current_streak = 0, longest_streak = 0, last_active_date = NULL, total_active_days = 0,
               updated_at = datetime('now')
           WHERE user_id = ?`
        )
        .run(userId);
    });
    tx();
  }
}
