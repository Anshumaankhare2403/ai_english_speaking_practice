import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createSqliteConnection } from '../../electron/database/connection';
import { runMigrations } from '../../electron/database/migrations';
import { ConversationRepository } from '../../electron/database/repositories/ConversationRepository';
import { GrammarRepository } from '../../electron/database/repositories/GrammarRepository';
import { SettingsRepository } from '../../electron/database/repositories/SettingsRepository';
import { UserRepository } from '../../electron/database/repositories/UserRepository';
import { VocabularyRepository } from '../../electron/database/repositories/VocabularyRepository';
import { HybridCredentialStore } from '../../electron/security/credentialStore';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'speakmate-db-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('SQLite Migrations & Repositories', () => {
  it('creates all 12 required tables and seeds starter exercises and vocabulary', () => {
    const db = createSqliteConnection({ dbPath: ':memory:' });
    runMigrations(db);

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((r) => (r as { name: string }).name);

    const requiredTables = [
      'users',
      'conversations',
      'messages',
      'grammar_mistakes',
      'vocabulary',
      'pronunciation_sessions',
      'daily_goals',
      'progress',
      'exercises',
      'exercise_attempts',
      'learning_streaks',
      'settings',
    ];

    for (const t of requiredTables) {
      expect(tables).toContain(t);
    }

    const grammarRepo = new GrammarRepository(db);
    expect(grammarRepo.getExercises().length).toBeGreaterThanOrEqual(10);

    const userRepo = new UserRepository(db);
    const user = userRepo.getDefaultUser();
    expect(user.level).toBe('A1');

    const vocabRepo = new VocabularyRepository(db);
    expect(vocabRepo.list(user.id).length).toBeGreaterThanOrEqual(10);

    db.close();
  });

  it('persists conversations, deduplicates recurring grammar mistakes, and saves vocabulary', () => {
    const db = createSqliteConnection({ dbPath: ':memory:' });
    runMigrations(db);

    const userRepo = new UserRepository(db);
    const convRepo = new ConversationRepository(db);
    const grammarRepo = new GrammarRepository(db);
    const vocabRepo = new VocabularyRepository(db);

    const user = userRepo.updateDefaultUser({ name: 'Anshumaan', level: 'A2' });
    expect(user.name).toBe('Anshumaan');

    const conv = convRepo.create({
      userId: user.id,
      title: 'Daily Routine Practice',
      category: 'daily-life',
      mode: 'speaking',
      level: user.level,
    });
    convRepo.addUserMessage({ conversationId: conv.id, content: 'I go college yesterday' });
    convRepo.addAssistantMessage({
      conversationId: conv.id,
      providerUsed: 'ollama:qwen2.5:3b',
      tutor: {
        reply: 'Good effort!',
        corrected_sentence: 'I went to college yesterday.',
        grammar_errors: [
          {
            original: 'I go college yesterday',
            correction: 'I went to college yesterday',
            category: 'Past tense',
            explanation: 'Use went for past actions.',
          },
        ],
        new_vocabulary: [],
        encouragement: 'Keep practicing!',
        next_question: 'Which class did you attend?',
      },
    });

    expect(convRepo.getMessages(conv.id)).toHaveLength(2);

    const m1 = grammarRepo.recordMistake({
      userId: user.id,
      conversationId: conv.id,
      originalSentence: 'I go college yesterday',
      correctedSentence: 'I went to college yesterday',
      category: 'Past tense',
      explanation: 'Use went for past actions.',
    });
    const m2 = grammarRepo.recordMistake({
      userId: user.id,
      conversationId: conv.id,
      originalSentence: 'I go college yesterday',
      correctedSentence: 'I went to college yesterday',
      category: 'Past tense',
      explanation: 'Use went for past actions.',
    });
    expect(m2.id).toBe(m1.id);
    expect(m2.occurrences).toBe(2);

    const saved = vocabRepo.saveWord({
      userId: user.id,
      word: 'Attended',
      meaning: 'Was present at an event or class',
      exampleSentence: 'I attended my English class.',
    });
    expect(saved.saved).toBe(true);
    const reviewed = vocabRepo.reviewWord(saved.id, 4);
    expect(reviewed.repetitions).toBe(1);
    expect(reviewed.intervalDays).toBe(1);

    db.close();
  });

  it('persists settings without ever writing API keys in plaintext SQLite', () => {
    const dir = createTempDir();
    const db = createSqliteConnection({ dbPath: path.join(dir, 'test.db') });
    runMigrations(db);

    const credStore = new HybridCredentialStore(dir, { forceDpapiOnly: true });
    const settingsRepo = new SettingsRepository(db, credStore);

    settingsRepo.updateSettings({ aiMode: 'online', cloudModel: 'gpt-4o-mini', allowCloudAI: true });
    const afterKey = settingsRepo.saveApiKey('cloud-llm', 'sk-secret-value-987654');

    expect(afterKey.hasCloudApiKey).toBe(true);
    expect(afterKey.cloudApiKeyMasked).toBe('sk-••••7654');

    const rawRows = db.prepare('SELECT value_json FROM settings').all() as Array<{ value_json: string }>;
    for (const row of rawRows) {
      expect(row.value_json).not.toContain('sk-secret-value-987654');
    }

    db.close();
  });
});
