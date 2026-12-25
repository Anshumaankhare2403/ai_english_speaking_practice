import type Database from 'better-sqlite3';
import { STARTER_EXERCISES, STARTER_VOCABULARY } from '../learning/SeedCatalog';

interface Migration {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL DEFAULT 'Learner',
          level TEXT NOT NULL DEFAULT 'A1' CHECK(level IN ('A1','A2','B1','B2','C1','C2')),
          learning_goal TEXT NOT NULL DEFAULT 'Build daily English speaking confidence',
          daily_target_minutes INTEGER NOT NULL DEFAULT 15,
          daily_word_target INTEGER NOT NULL DEFAULT 5,
          onboarding_completed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS conversations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          mode TEXT NOT NULL CHECK(mode IN ('speaking', 'interview')),
          level TEXT NOT NULL DEFAULT 'A1',
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'paused', 'completed')),
          duration_seconds INTEGER NOT NULL DEFAULT 0,
          started_at TEXT NOT NULL DEFAULT (datetime('now')),
          ended_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          conversation_id INTEGER NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
          content TEXT NOT NULL,
          corrected_sentence TEXT,
          grammar_errors_json TEXT,
          new_vocabulary_json TEXT,
          encouragement TEXT,
          next_question TEXT,
          professional_upgrade TEXT,
          provider_used TEXT,
          audio_path TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS grammar_mistakes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          conversation_id INTEGER,
          original_sentence TEXT NOT NULL,
          corrected_sentence TEXT NOT NULL,
          category TEXT NOT NULL,
          explanation TEXT NOT NULL,
          grammar_rule TEXT NOT NULL DEFAULT '',
          occurrences INTEGER NOT NULL DEFAULT 1,
          mastered INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS vocabulary (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          word TEXT NOT NULL,
          meaning TEXT NOT NULL,
          synonyms_json TEXT NOT NULL DEFAULT '[]',
          antonyms_json TEXT NOT NULL DEFAULT '[]',
          example_sentence TEXT NOT NULL,
          phonetic TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL DEFAULT 'everyday',
          difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK(difficulty IN ('beginner','intermediate','advanced')),
          status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','learning','mastered')),
          saved INTEGER NOT NULL DEFAULT 0,
          ease_factor REAL NOT NULL DEFAULT 2.5,
          interval_days INTEGER NOT NULL DEFAULT 0,
          repetitions INTEGER NOT NULL DEFAULT 0,
          next_review_at TEXT NOT NULL DEFAULT (datetime('now')),
          last_reviewed_at TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, word)
        );

        CREATE TABLE IF NOT EXISTS pronunciation_sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          target_text TEXT NOT NULL,
          recognized_text TEXT NOT NULL,
          word_match_score REAL NOT NULL,
          missing_words_json TEXT NOT NULL DEFAULT '[]',
          substituted_words_json TEXT NOT NULL DEFAULT '[]',
          phonetic_tip TEXT NOT NULL DEFAULT '',
          difficulty TEXT NOT NULL DEFAULT 'beginner',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS daily_goals (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          date TEXT NOT NULL,
          target_minutes INTEGER NOT NULL DEFAULT 15,
          completed_minutes REAL NOT NULL DEFAULT 0,
          target_words INTEGER NOT NULL DEFAULT 5,
          words_learned INTEGER NOT NULL DEFAULT 0,
          sentences_corrected INTEGER NOT NULL DEFAULT 0,
          interview_questions_count INTEGER NOT NULL DEFAULT 0,
          goal_met INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, date)
        );

        CREATE TABLE IF NOT EXISTS progress (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          date TEXT NOT NULL,
          speaking_seconds INTEGER NOT NULL DEFAULT 0,
          conversations_completed INTEGER NOT NULL DEFAULT 0,
          grammar_attempts INTEGER NOT NULL DEFAULT 0,
          grammar_correct INTEGER NOT NULL DEFAULT 0,
          words_learned INTEGER NOT NULL DEFAULT 0,
          pronunciation_sessions INTEGER NOT NULL DEFAULT 0,
          avg_word_match REAL,
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, date)
        );

        CREATE TABLE IF NOT EXISTS exercises (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          topic TEXT NOT NULL,
          difficulty TEXT NOT NULL CHECK(difficulty IN ('beginner','intermediate','advanced')),
          prompt TEXT NOT NULL,
          incorrect_sentence TEXT NOT NULL,
          expected_sentence TEXT NOT NULL,
          grammar_rule TEXT NOT NULL,
          explanation TEXT NOT NULL,
          examples_json TEXT NOT NULL,
          hint TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS exercise_attempts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          exercise_id INTEGER NOT NULL,
          topic TEXT NOT NULL,
          difficulty TEXT NOT NULL,
          user_answer TEXT NOT NULL,
          is_correct INTEGER NOT NULL,
          feedback TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS learning_streaks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL UNIQUE,
          current_streak INTEGER NOT NULL DEFAULT 0,
          longest_streak INTEGER NOT NULL DEFAULT 0,
          last_active_date TEXT,
          total_active_days INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_conversations_user_started ON conversations(user_id, started_at DESC);
        CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages(conversation_id, created_at ASC);
        CREATE INDEX IF NOT EXISTS idx_grammar_mistakes_user_seen ON grammar_mistakes(user_id, last_seen_at DESC);
        CREATE INDEX IF NOT EXISTS idx_vocabulary_user_review ON vocabulary(user_id, next_review_at ASC);
        CREATE INDEX IF NOT EXISTS idx_vocabulary_user_status ON vocabulary(user_id, status);
        CREATE INDEX IF NOT EXISTS idx_pronunciation_user_created ON pronunciation_sessions(user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_daily_goals_user_date ON daily_goals(user_id, date DESC);
        CREATE INDEX IF NOT EXISTS idx_progress_user_date ON progress(user_id, date DESC);
        CREATE INDEX IF NOT EXISTS idx_exercise_attempts_user_created ON exercise_attempts(user_id, created_at DESC);
      `);
    },
  },
];

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((row) => row.version));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) {
      continue;
    }

    const applyTransaction = db.transaction(() => {
      migration.up(db);
      db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(
        migration.version,
        migration.name
      );
    });
    applyTransaction();
  }

  seedInitialCatalog(db);
}

export function seedInitialCatalog(db: Database.Database): void {
  const userCount = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
  let defaultUserId = 1;

  if (userCount === 0) {
    const insertUser = db
      .prepare(
        `INSERT INTO users (name, level, learning_goal, daily_target_minutes, daily_word_target, onboarding_completed)
         VALUES ('Learner', 'A1', 'Speak English confidently in daily life and interviews', 15, 5, 0)`
      )
      .run();
    defaultUserId = Number(insertUser.lastInsertRowid);

    db.prepare(
      `INSERT OR IGNORE INTO learning_streaks (user_id, current_streak, longest_streak, last_active_date, total_active_days)
       VALUES (?, 0, 0, NULL, 0)`
    ).run(defaultUserId);
  } else {
    const firstUser = db.prepare('SELECT id FROM users ORDER BY id ASC LIMIT 1').get() as { id: number };
    defaultUserId = firstUser.id;
    db.prepare(
      `INSERT OR IGNORE INTO learning_streaks (user_id, current_streak, longest_streak, last_active_date, total_active_days)
       VALUES (?, 0, 0, NULL, 0)`
    ).run(defaultUserId);
  }

  const exerciseCount = (
    db.prepare('SELECT COUNT(*) AS cnt FROM exercises').get() as { cnt: number }
  ).cnt;
  if (exerciseCount === 0) {
    const insertExercise = db.prepare(
      `INSERT INTO exercises (title, topic, difficulty, prompt, incorrect_sentence, expected_sentence, grammar_rule, explanation, examples_json, hint)
       VALUES (@title, @topic, @difficulty, @prompt, @incorrectSentence, @expectedSentence, @grammarRule, @explanation, @examplesJson, @hint)`
    );
    const seedExercisesTx = db.transaction(() => {
      for (const ex of STARTER_EXERCISES) {
        insertExercise.run({
          title: ex.title,
          topic: ex.topic,
          difficulty: ex.difficulty,
          prompt: ex.prompt,
          incorrectSentence: ex.incorrectSentence,
          expectedSentence: ex.expectedSentence,
          grammarRule: ex.grammarRule,
          explanation: ex.explanation,
          examplesJson: JSON.stringify(ex.examples),
          hint: ex.hint,
        });
      }
    });
    seedExercisesTx();
  }

  const vocabCount = (
    db.prepare('SELECT COUNT(*) AS cnt FROM vocabulary WHERE user_id = ?').get(defaultUserId) as {
      cnt: number;
    }
  ).cnt;
  if (vocabCount === 0) {
    const insertVocab = db.prepare(
      `INSERT OR IGNORE INTO vocabulary
       (user_id, word, meaning, synonyms_json, antonyms_json, example_sentence, phonetic, category, difficulty, status, saved)
       VALUES (@userId, @word, @meaning, @synonymsJson, @antonymsJson, @exampleSentence, @phonetic, @category, @difficulty, 'new', 0)`
    );
    const seedVocabTx = db.transaction(() => {
      for (const item of STARTER_VOCABULARY) {
        insertVocab.run({
          userId: defaultUserId,
          word: item.word,
          meaning: item.meaning,
          synonymsJson: JSON.stringify(item.synonyms),
          antonymsJson: JSON.stringify(item.antonyms),
          exampleSentence: item.exampleSentence,
          phonetic: item.phonetic,
          category: item.category,
          difficulty: item.difficulty,
        });
      }
    });
    seedVocabTx();
  }
}
