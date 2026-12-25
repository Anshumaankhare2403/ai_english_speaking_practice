import type Database from 'better-sqlite3';
import type { DifficultyTier, VocabularyItem, VocabularyStatus } from '../../../src/shared/types';
import { computeNextReview } from '../../learning/SpacedRepetition';

interface VocabularyRow {
  id: number;
  user_id: number;
  word: string;
  meaning: string;
  synonyms_json: string;
  antonyms_json: string;
  example_sentence: string;
  phonetic: string;
  category: string;
  difficulty: DifficultyTier;
  status: VocabularyStatus;
  saved: number;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review_at: string;
  last_reviewed_at: string | null;
  created_at: string;
}

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function mapVocab(row: VocabularyRow): VocabularyItem {
  return {
    id: row.id,
    userId: row.user_id,
    word: row.word,
    meaning: row.meaning,
    synonyms: safeParseArray(row.synonyms_json),
    antonyms: safeParseArray(row.antonyms_json),
    exampleSentence: row.example_sentence,
    phonetic: row.phonetic,
    category: row.category,
    difficulty: row.difficulty,
    status: row.status,
    saved: row.saved === 1,
    easeFactor: row.ease_factor,
    intervalDays: row.interval_days,
    repetitions: row.repetitions,
    nextReviewAt: row.next_review_at,
    lastReviewedAt: row.last_reviewed_at,
    createdAt: row.created_at,
  };
}

export class VocabularyRepository {
  constructor(private readonly db: Database.Database) {}

  list(
    userId: number,
    filters?: {
      search?: string;
      status?: VocabularyStatus | 'all';
      difficulty?: DifficultyTier | 'all';
      savedOnly?: boolean;
      dueOnly?: boolean;
    }
  ): VocabularyItem[] {
    const clauses: string[] = ['user_id = ?'];
    const params: unknown[] = [userId];

    if (filters?.search?.trim()) {
      clauses.push('(lower(word) LIKE ? OR lower(meaning) LIKE ? OR lower(category) LIKE ?)');
      const q = `%${filters.search.trim().toLowerCase()}%`;
      params.push(q, q, q);
    }
    if (filters?.status && filters.status !== 'all') {
      clauses.push('status = ?');
      params.push(filters.status);
    }
    if (filters?.difficulty && filters.difficulty !== 'all') {
      clauses.push('difficulty = ?');
      params.push(filters.difficulty);
    }
    if (filters?.savedOnly) {
      clauses.push('saved = 1');
    }
    if (filters?.dueOnly) {
      clauses.push("datetime(next_review_at) <= datetime('now')");
    }

    const rows = this.db
      .prepare(
        `SELECT * FROM vocabulary
         WHERE ${clauses.join(' AND ')}
         ORDER BY saved DESC, datetime(next_review_at) ASC, id DESC`
      )
      .all(...params) as VocabularyRow[];

    return rows.map(mapVocab);
  }

  getById(id: number): VocabularyItem {
    const row = this.db.prepare('SELECT * FROM vocabulary WHERE id = ?').get(id) as
      | VocabularyRow
      | undefined;
    if (!row) {
      throw new Error(`Vocabulary item ${id} not found`);
    }
    return mapVocab(row);
  }

  saveWord(input: {
    userId: number;
    word: string;
    meaning: string;
    synonyms?: string[];
    antonyms?: string[];
    exampleSentence: string;
    phonetic?: string;
    category?: string;
    difficulty?: DifficultyTier;
    saved?: boolean;
  }): VocabularyItem {
    const normalizedWord = input.word.trim();
    const existing = this.db
      .prepare('SELECT * FROM vocabulary WHERE user_id = ? AND lower(word) = lower(?)')
      .get(input.userId, normalizedWord) as VocabularyRow | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE vocabulary
           SET meaning = ?,
               example_sentence = ?,
               saved = CASE WHEN ? = 1 THEN 1 ELSE saved END
           WHERE id = ?`
        )
        .run(
          input.meaning.trim(),
          input.exampleSentence.trim(),
          input.saved === false ? 0 : 1,
          existing.id
        );
      return this.getById(existing.id);
    }

    const res = this.db
      .prepare(
        `INSERT INTO vocabulary (
          user_id, word, meaning, synonyms_json, antonyms_json,
          example_sentence, phonetic, category, difficulty, status, saved
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`
      )
      .run(
        input.userId,
        normalizedWord,
        input.meaning.trim(),
        JSON.stringify(input.synonyms ?? []),
        JSON.stringify(input.antonyms ?? []),
        input.exampleSentence.trim(),
        input.phonetic?.trim() ?? '',
        input.category?.trim() ?? 'everyday',
        input.difficulty ?? 'beginner',
        input.saved === false ? 0 : 1
      );

    return this.getById(Number(res.lastInsertRowid));
  }

  toggleSaved(id: number, saved: boolean): VocabularyItem {
    this.db.prepare('UPDATE vocabulary SET saved = ? WHERE id = ?').run(saved ? 1 : 0, id);
    return this.getById(id);
  }

  reviewWord(id: number, quality: 0 | 2 | 4 | 5, now: Date = new Date()): VocabularyItem {
    const current = this.getById(id);
    const sm2 = computeNextReview({
      quality,
      repetitions: current.repetitions,
      intervalDays: current.intervalDays,
      easeFactor: current.easeFactor,
      now,
    });

    this.db
      .prepare(
        `UPDATE vocabulary
         SET status = ?,
             saved = 1,
             ease_factor = ?,
             interval_days = ?,
             repetitions = ?,
             next_review_at = ?,
             last_reviewed_at = ?
         WHERE id = ?`
      )
      .run(
        sm2.status,
        sm2.easeFactor,
        sm2.intervalDays,
        sm2.repetitions,
        sm2.nextReviewAt,
        sm2.lastReviewedAt,
        id
      );

    return this.getById(id);
  }

  getCounts(userId: number): { total: number; saved: number; learning: number; mastered: number } {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN saved = 1 THEN 1 ELSE 0 END), 0) AS saved,
                COALESCE(SUM(CASE WHEN status = 'learning' THEN 1 ELSE 0 END), 0) AS learning,
                COALESCE(SUM(CASE WHEN status = 'mastered' THEN 1 ELSE 0 END), 0) AS mastered
         FROM vocabulary
         WHERE user_id = ?`
      )
      .get(userId) as { total: number; saved: number; learning: number; mastered: number };
    return row;
  }
}
