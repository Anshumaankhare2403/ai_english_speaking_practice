import type Database from 'better-sqlite3';
import type {
  ConversationRecord,
  EnglishLevel,
  InterviewCategory,
  MessageRecord,
  SpeakingCategory,
  TutorResponse,
} from '../../../src/shared/types';

interface ConversationRow {
  id: number;
  user_id: number;
  title: string;
  category: SpeakingCategory | InterviewCategory;
  mode: 'speaking' | 'interview';
  level: EnglishLevel;
  status: 'active' | 'paused' | 'completed';
  duration_seconds: number;
  started_at: string;
  ended_at: string | null;
  message_count?: number;
}

interface MessageRow {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  corrected_sentence: string | null;
  grammar_errors_json: string | null;
  new_vocabulary_json: string | null;
  encouragement: string | null;
  next_question: string | null;
  professional_upgrade: string | null;
  provider_used: string | null;
  audio_path: string | null;
  created_at: string;
}

function mapConversation(row: ConversationRow): ConversationRecord {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    category: row.category,
    mode: row.mode,
    level: row.level,
    status: row.status,
    durationSeconds: row.duration_seconds,
    messageCount: row.message_count ?? 0,
    startedAt: row.started_at,
    endedAt: row.ended_at,
  };
}

function mapMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    correctedSentence: row.corrected_sentence,
    grammarErrorsJson: row.grammar_errors_json,
    newVocabularyJson: row.new_vocabulary_json,
    encouragement: row.encouragement,
    nextQuestion: row.next_question,
    professionalUpgrade: row.professional_upgrade,
    providerUsed: row.provider_used,
    audioPath: row.audio_path,
    createdAt: row.created_at,
  };
}

export class ConversationRepository {
  constructor(private readonly db: Database.Database) {}

  list(userId: number, mode?: 'speaking' | 'interview'): ConversationRecord[] {
    const query = mode
      ? `SELECT c.*, COUNT(m.id) AS message_count
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
         WHERE c.user_id = ? AND c.mode = ?
         GROUP BY c.id
         ORDER BY c.started_at DESC, c.id DESC`
      : `SELECT c.*, COUNT(m.id) AS message_count
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
         WHERE c.user_id = ?
         GROUP BY c.id
         ORDER BY c.started_at DESC, c.id DESC`;

    const rows = (mode
      ? this.db.prepare(query).all(userId, mode)
      : this.db.prepare(query).all(userId)) as ConversationRow[];

    return rows.map(mapConversation);
  }

  getById(id: number): ConversationRecord {
    const row = this.db
      .prepare(
        `SELECT c.*, COUNT(m.id) AS message_count
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
         WHERE c.id = ?
         GROUP BY c.id`
      )
      .get(id) as ConversationRow | undefined;

    if (!row) {
      throw new Error(`Conversation ${id} not found`);
    }
    return mapConversation(row);
  }

  getActiveConversation(userId: number): ConversationRecord | null {
    const row = this.db
      .prepare(
        `SELECT c.*, COUNT(m.id) AS message_count
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
         WHERE c.user_id = ? AND c.status IN ('active', 'paused')
         GROUP BY c.id
         ORDER BY c.started_at DESC, c.id DESC
         LIMIT 1`
      )
      .get(userId) as ConversationRow | undefined;

    return row ? mapConversation(row) : null;
  }

  create(input: {
    userId: number;
    title: string;
    category: SpeakingCategory | InterviewCategory;
    mode: 'speaking' | 'interview';
    level: EnglishLevel;
  }): ConversationRecord {
    const res = this.db
      .prepare(
        `INSERT INTO conversations (user_id, title, category, mode, level, status)
         VALUES (@userId, @title, @category, @mode, @level, 'active')`
      )
      .run(input);
    return this.getById(Number(res.lastInsertRowid));
  }

  addUserMessage(input: {
    conversationId: number;
    content: string;
    audioPath?: string | null;
  }): MessageRecord {
    const res = this.db
      .prepare(
        `INSERT INTO messages (conversation_id, role, content, audio_path)
         VALUES (?, 'user', ?, ?)`
      )
      .run(input.conversationId, input.content, input.audioPath ?? null);

    return this.getMessageById(Number(res.lastInsertRowid));
  }

  addAssistantMessage(input: {
    conversationId: number;
    tutor: TutorResponse;
    providerUsed: string;
  }): MessageRecord {
    const res = this.db
      .prepare(
        `INSERT INTO messages (
          conversation_id,
          role,
          content,
          corrected_sentence,
          grammar_errors_json,
          new_vocabulary_json,
          encouragement,
          next_question,
          professional_upgrade,
          provider_used
        )
        VALUES (?, 'assistant', ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.conversationId,
        input.tutor.reply,
        input.tutor.corrected_sentence || null,
        JSON.stringify(input.tutor.grammar_errors),
        JSON.stringify(input.tutor.new_vocabulary),
        input.tutor.encouragement || null,
        input.tutor.next_question || null,
        input.tutor.professional_upgrade ?? null,
        input.providerUsed
      );

    return this.getMessageById(Number(res.lastInsertRowid));
  }

  getMessageById(id: number): MessageRecord {
    const row = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as
      | MessageRow
      | undefined;
    if (!row) {
      throw new Error(`Message ${id} not found`);
    }
    return mapMessage(row);
  }

  getMessages(conversationId: number, limit = 150): MessageRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM messages
         WHERE conversation_id = ?
         ORDER BY id ASC
         LIMIT ?`
      )
      .all(conversationId, limit) as MessageRow[];
    return rows.map(mapMessage);
  }

  updateStatus(
    conversationId: number,
    status: 'active' | 'paused' | 'completed',
    durationSeconds?: number
  ): ConversationRecord {
    if (status === 'completed') {
      this.db
        .prepare(
          `UPDATE conversations
           SET status = 'completed',
               duration_seconds = COALESCE(?, duration_seconds),
               ended_at = datetime('now')
           WHERE id = ?`
        )
        .run(durationSeconds ?? null, conversationId);
    } else {
      this.db
        .prepare(
          `UPDATE conversations
           SET status = ?
           WHERE id = ?`
        )
        .run(status, conversationId);
    }
    return this.getById(conversationId);
  }

  countCompleted(userId: number): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM conversations WHERE user_id = ? AND status = 'completed'`
      )
      .get(userId) as { cnt: number };
    return row.cnt;
  }

  countAll(userId: number): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM conversations WHERE user_id = ?')
      .get(userId) as { cnt: number };
    return row.cnt;
  }
}
