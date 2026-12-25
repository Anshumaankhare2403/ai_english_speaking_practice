import type Database from 'better-sqlite3';
import type {
  DifficultyTier,
  ExerciseAttemptRecord,
  ExerciseRecord,
  GrammarMistakeRecord,
} from '../../../src/shared/types';

interface ExerciseRow {
  id: number;
  title: string;
  topic: string;
  difficulty: DifficultyTier;
  prompt: string;
  incorrect_sentence: string;
  expected_sentence: string;
  grammar_rule: string;
  explanation: string;
  examples_json: string;
  hint: string;
}

interface GrammarMistakeRow {
  id: number;
  user_id: number;
  conversation_id: number | null;
  original_sentence: string;
  corrected_sentence: string;
  category: string;
  explanation: string;
  grammar_rule: string;
  occurrences: number;
  mastered: number;
  created_at: string;
  last_seen_at: string;
}

interface AttemptRow {
  id: number;
  user_id: number;
  exercise_id: number;
  topic: string;
  difficulty: DifficultyTier;
  user_answer: string;
  is_correct: number;
  feedback: string;
  created_at: string;
}

function mapExercise(row: ExerciseRow): ExerciseRecord {
  return {
    id: row.id,
    title: row.title,
    topic: row.topic,
    difficulty: row.difficulty,
    prompt: row.prompt,
    incorrectSentence: row.incorrect_sentence,
    expectedSentence: row.expected_sentence,
    grammarRule: row.grammar_rule,
    explanation: row.explanation,
    examplesJson: row.examples_json,
    hint: row.hint,
  };
}

function mapMistake(row: GrammarMistakeRow): GrammarMistakeRecord {
  return {
    id: row.id,
    userId: row.user_id,
    conversationId: row.conversation_id,
    originalSentence: row.original_sentence,
    correctedSentence: row.corrected_sentence,
    category: row.category,
    explanation: row.explanation,
    grammarRule: row.grammar_rule,
    occurrences: row.occurrences,
    mastered: row.mastered === 1,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
  };
}

function mapAttempt(row: AttemptRow): ExerciseAttemptRecord {
  return {
    id: row.id,
    userId: row.user_id,
    exerciseId: row.exercise_id,
    topic: row.topic,
    difficulty: row.difficulty,
    userAnswer: row.user_answer,
    isCorrect: row.is_correct === 1,
    feedback: row.feedback,
    createdAt: row.created_at,
  };
}

export class GrammarRepository {
  constructor(private readonly db: Database.Database) {}

  getExercises(filters?: { difficulty?: DifficultyTier; topic?: string }): ExerciseRecord[] {
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (filters?.difficulty) {
      clauses.push('difficulty = ?');
      params.push(filters.difficulty);
    }
    if (filters?.topic && filters.topic !== 'all') {
      clauses.push('topic = ?');
      params.push(filters.topic);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM exercises ${where} ORDER BY id ASC`)
      .all(...params) as ExerciseRow[];
    return rows.map(mapExercise);
  }

  getExerciseById(id: number): ExerciseRecord {
    const row = this.db.prepare('SELECT * FROM exercises WHERE id = ?').get(id) as
      | ExerciseRow
      | undefined;
    if (!row) {
      throw new Error(`Exercise ${id} not found`);
    }
    return mapExercise(row);
  }

  getRecommendedExercise(userId: number): ExerciseRecord {
    // Recommend an exercise matching the user's most frequent unmastered mistake category, or unattempted beginner exercise
    const topMistake = this.db
      .prepare(
        `SELECT category FROM grammar_mistakes
         WHERE user_id = ? AND mastered = 0
         ORDER BY occurrences DESC, last_seen_at DESC
         LIMIT 1`
      )
      .get(userId) as { category: string } | undefined;

    if (topMistake) {
      const matched = this.db
        .prepare('SELECT * FROM exercises WHERE lower(topic) LIKE ? LIMIT 1')
        .get(`%${topMistake.category.toLowerCase()}%`) as ExerciseRow | undefined;
      if (matched) return mapExercise(matched);
    }

    const unattempted = this.db
      .prepare(
        `SELECT e.* FROM exercises e
         LEFT JOIN exercise_attempts a ON a.exercise_id = e.id AND a.user_id = ?
         WHERE a.id IS NULL
         ORDER BY CASE e.difficulty WHEN 'beginner' THEN 1 WHEN 'intermediate' THEN 2 ELSE 3 END, e.id ASC
         LIMIT 1`
      )
      .get(userId) as ExerciseRow | undefined;

    if (unattempted) return mapExercise(unattempted);

    const fallback = this.db.prepare('SELECT * FROM exercises ORDER BY id ASC LIMIT 1').get() as
      | ExerciseRow
      | undefined;
    if (!fallback) {
      throw new Error('No exercises seeded in database');
    }
    return mapExercise(fallback);
  }

  recordMistake(input: {
    userId: number;
    conversationId?: number | null;
    originalSentence: string;
    correctedSentence: string;
    category: string;
    explanation: string;
    grammarRule?: string;
  }): GrammarMistakeRecord {
    const existing = this.db
      .prepare(
        `SELECT * FROM grammar_mistakes
         WHERE user_id = ? AND lower(original_sentence) = lower(?) AND lower(category) = lower(?)
         LIMIT 1`
      )
      .get(input.userId, input.originalSentence.trim(), input.category.trim()) as
      | GrammarMistakeRow
      | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE grammar_mistakes
           SET occurrences = occurrences + 1,
               corrected_sentence = ?,
               explanation = ?,
               mastered = 0,
               last_seen_at = datetime('now')
           WHERE id = ?`
        )
        .run(input.correctedSentence.trim(), input.explanation.trim(), existing.id);

      const updated = this.db
        .prepare('SELECT * FROM grammar_mistakes WHERE id = ?')
        .get(existing.id) as GrammarMistakeRow;
      return mapMistake(updated);
    }

    const res = this.db
      .prepare(
        `INSERT INTO grammar_mistakes (
          user_id, conversation_id, original_sentence, corrected_sentence, category, explanation, grammar_rule
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.userId,
        input.conversationId ?? null,
        input.originalSentence.trim(),
        input.correctedSentence.trim(),
        input.category.trim(),
        input.explanation.trim(),
        input.grammarRule?.trim() || input.explanation.trim()
      );

    const inserted = this.db
      .prepare('SELECT * FROM grammar_mistakes WHERE id = ?')
      .get(Number(res.lastInsertRowid)) as GrammarMistakeRow;
    return mapMistake(inserted);
  }

  listMistakes(userId: number, limit = 50): GrammarMistakeRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM grammar_mistakes
         WHERE user_id = ?
         ORDER BY mastered ASC, occurrences DESC, last_seen_at DESC
         LIMIT ?`
      )
      .all(userId, limit) as GrammarMistakeRow[];
    return rows.map(mapMistake);
  }

  getRecurringMistakeCategories(userId: number, limit = 5): string[] {
    const rows = this.db
      .prepare(
        `SELECT category, SUM(occurrences) AS total
         FROM grammar_mistakes
         WHERE user_id = ? AND mastered = 0
         GROUP BY category
         ORDER BY total DESC
         LIMIT ?`
      )
      .all(userId, limit) as Array<{ category: string; total: number }>;
    return rows.map((r) => r.category);
  }

  markMistakeMastered(mistakeId: number, mastered: boolean): GrammarMistakeRecord {
    this.db
      .prepare('UPDATE grammar_mistakes SET mastered = ? WHERE id = ?')
      .run(mastered ? 1 : 0, mistakeId);
    const row = this.db
      .prepare('SELECT * FROM grammar_mistakes WHERE id = ?')
      .get(mistakeId) as GrammarMistakeRow | undefined;
    if (!row) {
      throw new Error(`Grammar mistake ${mistakeId} not found`);
    }
    return mapMistake(row);
  }

  recordExerciseAttempt(input: {
    userId: number;
    exerciseId: number;
    topic: string;
    difficulty: DifficultyTier;
    userAnswer: string;
    isCorrect: boolean;
    feedback: string;
  }): ExerciseAttemptRecord {
    const res = this.db
      .prepare(
        `INSERT INTO exercise_attempts (user_id, exercise_id, topic, difficulty, user_answer, is_correct, feedback)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.userId,
        input.exerciseId,
        input.topic,
        input.difficulty,
        input.userAnswer,
        input.isCorrect ? 1 : 0,
        input.feedback
      );

    const row = this.db
      .prepare('SELECT * FROM exercise_attempts WHERE id = ?')
      .get(Number(res.lastInsertRowid)) as AttemptRow;
    return mapAttempt(row);
  }

  getAttemptStats(userId: number): { total: number; correct: number } {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS total, COALESCE(SUM(is_correct), 0) AS correct
         FROM exercise_attempts
         WHERE user_id = ?`
      )
      .get(userId) as { total: number; correct: number };
    return { total: row.total, correct: row.correct };
  }

  getMistakeBreakdown(userId: number): Array<{ category: string; count: number; masteredCount: number }> {
    return this.db
      .prepare(
        `SELECT category,
                SUM(occurrences) AS count,
                SUM(CASE WHEN mastered = 1 THEN 1 ELSE 0 END) AS masteredCount
         FROM grammar_mistakes
         WHERE user_id = ?
         GROUP BY category
         ORDER BY count DESC`
      )
      .all(userId) as Array<{ category: string; count: number; masteredCount: number }>;
  }
}
