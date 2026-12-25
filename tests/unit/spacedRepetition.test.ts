import { describe, expect, it } from 'vitest';
import { computeNextReview } from '../../electron/learning/SpacedRepetition';

describe('SM-2 Spaced Repetition Vocabulary Engine', () => {
  it('advances intervals across successful Good reviews and marks mastered after 3 repetitions', () => {
    const day0 = new Date('2026-01-01T10:00:00.000Z');
    const r1 = computeNextReview({
      quality: 4,
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      now: day0,
    });
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);
    expect(r1.status).toBe('learning');

    const r2 = computeNextReview({
      quality: 4,
      repetitions: r1.repetitions,
      intervalDays: r1.intervalDays,
      easeFactor: r1.easeFactor,
      now: day0,
    });
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const r3 = computeNextReview({
      quality: 5,
      repetitions: r2.repetitions,
      intervalDays: r2.intervalDays,
      easeFactor: r2.easeFactor,
      now: day0,
    });
    expect(r3.repetitions).toBe(3);
    expect(r3.intervalDays).toBeGreaterThanOrEqual(6);
    expect(r3.status).toBe('mastered');
  });

  it('resets repetition count when Again (0) is chosen and keeps easeFactor >= 1.3', () => {
    const r = computeNextReview({
      quality: 0,
      repetitions: 4,
      intervalDays: 14,
      easeFactor: 1.35,
    });
    expect(r.repetitions).toBe(0);
    expect(r.intervalDays).toBe(0);
    expect(r.easeFactor).toBeGreaterThanOrEqual(1.3);
    expect(r.status).toBe('learning');
  });
});
