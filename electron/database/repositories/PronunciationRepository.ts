import type Database from 'better-sqlite3';
import type { DifficultyTier, PronunciationSessionRecord } from '../../../src/shared/types';

interface PronunciationRow {
  id: number;
  user_id: number;
  target_text: string;
  recognized_text: string;
  word_match_score: number;
  missing_words_json: string;
  substituted_words_json: string;
  phonetic_tip: string;
  difficulty: DifficultyTier;
  created_at: string;
}

function mapPronunciation(row: PronunciationRow): PronunciationSessionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    targetText: row.target_text,
    recognizedText: row.recognized_text,
    wordMatchScore: row.word_match_score,
    missingWordsJson: row.missing_words_json,
    substitutedWordsJson: row.substituted_words_json,
    phoneticTip: row.phonetic_tip,
    difficulty: row.difficulty,
    createdAt: row.created_at,
  };
}

export class PronunciationRepository {
  constructor(private readonly db: Database.Database) {}

  recordSession(input: {
    userId: number;
    targetText: string;
    recognizedText: string;
    wordMatchScore: number;
    missingWords: string[];
    substitutedWords: Array<{ expected: string; recognized: string }>;
    phoneticTip: string;
    difficulty: DifficultyTier;
  }): PronunciationSessionRecord {
    const res = this.db
      .prepare(
        `INSERT INTO pronunciation_sessions (
          user_id, target_text, recognized_text, word_match_score,
          missing_words_json, substituted_words_json, phonetic_tip, difficulty
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.userId,
        input.targetText,
        input.recognizedText,
        input.wordMatchScore,
        JSON.stringify(input.missingWords),
        JSON.stringify(input.substitutedWords),
        input.phoneticTip,
        input.difficulty
      );

    const row = this.db
      .prepare('SELECT * FROM pronunciation_sessions WHERE id = ?')
      .get(Number(res.lastInsertRowid)) as PronunciationRow;
    return mapPronunciation(row);
  }

  getHistory(userId: number, limit = 40): PronunciationSessionRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM pronunciation_sessions
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(userId, limit) as PronunciationRow[];
    return rows.map(mapPronunciation);
  }

  getSummary(userId: number): { count: number; avgScore: number | null } {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS count, AVG(word_match_score) AS avgScore
         FROM pronunciation_sessions
         WHERE user_id = ?`
      )
      .get(userId) as { count: number; avgScore: number | null };

    return {
      count: row.count,
      avgScore: row.avgScore !== null ? Number(row.avgScore.toFixed(1)) : null,
    };
  }
}
