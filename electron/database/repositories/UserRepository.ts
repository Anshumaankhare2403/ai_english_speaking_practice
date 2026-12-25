import type Database from 'better-sqlite3';
import type { EnglishLevel, UserProfile } from '../../../src/shared/types';

interface UserRow {
  id: number;
  name: string;
  level: EnglishLevel;
  learning_goal: string;
  daily_target_minutes: number;
  daily_word_target: number;
  onboarding_completed: number;
  created_at: string;
  updated_at: string;
}

function mapUser(row: UserRow): UserProfile {
  return {
    id: row.id,
    name: row.name,
    level: row.level,
    learningGoal: row.learning_goal,
    dailyTargetMinutes: row.daily_target_minutes,
    dailyWordTarget: row.daily_word_target,
    onboardingCompleted: row.onboarding_completed === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class UserRepository {
  constructor(private readonly db: Database.Database) {}

  getDefaultUser(): UserProfile {
    const row = this.db.prepare('SELECT * FROM users ORDER BY id ASC LIMIT 1').get() as
      | UserRow
      | undefined;
    if (!row) {
      const res = this.db
        .prepare(
          `INSERT INTO users (name, level, learning_goal, daily_target_minutes, daily_word_target, onboarding_completed)
           VALUES ('Learner', 'A1', 'Speak English confidently', 15, 5, 0)`
        )
        .run();
      return this.getById(Number(res.lastInsertRowid));
    }
    return mapUser(row);
  }

  getById(id: number): UserProfile {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    if (!row) {
      throw new Error(`User ${id} not found`);
    }
    return mapUser(row);
  }

  updateDefaultUser(input: {
    name?: string;
    level?: EnglishLevel;
    learningGoal?: string;
    dailyTargetMinutes?: number;
    dailyWordTarget?: number;
    onboardingCompleted?: boolean;
  }): UserProfile {
    const current = this.getDefaultUser();
    const next = {
      name: input.name ?? current.name,
      level: input.level ?? current.level,
      learningGoal: input.learningGoal ?? current.learningGoal,
      dailyTargetMinutes: input.dailyTargetMinutes ?? current.dailyTargetMinutes,
      dailyWordTarget: input.dailyWordTarget ?? current.dailyWordTarget,
      onboardingCompleted:
        input.onboardingCompleted !== undefined
          ? input.onboardingCompleted
            ? 1
            : 0
          : current.onboardingCompleted
            ? 1
            : 0,
    };

    this.db
      .prepare(
        `UPDATE users
         SET name = @name,
             level = @level,
             learning_goal = @learningGoal,
             daily_target_minutes = @dailyTargetMinutes,
             daily_word_target = @dailyWordTarget,
             onboarding_completed = @onboardingCompleted,
             updated_at = datetime('now')
         WHERE id = @id`
      )
      .run({
        ...next,
        id: current.id,
      });

    return this.getById(current.id);
  }
}
