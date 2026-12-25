import type { VocabularyStatus } from '../../src/shared/types';

export interface SM2Input {
  quality: 0 | 2 | 4 | 5; // 0=Again, 2=Hard, 4=Good, 5=Easy
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  now?: Date;
}

export interface SM2Result {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  status: VocabularyStatus;
  nextReviewAt: string;
  lastReviewedAt: string;
}

/**
 * Computes the next SM-2 spaced repetition review interval.
 */
export function computeNextReview(input: SM2Input): SM2Result {
  const now = input.now ?? new Date();
  const { quality } = input;
  let { repetitions, intervalDays, easeFactor } = input;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = quality === 0 ? 0 : 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  const nextEase =
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Math.max(1.3, Number(nextEase.toFixed(2)));

  let status: VocabularyStatus = 'learning';
  if (repetitions >= 3 && intervalDays >= 6) {
    status = 'mastered';
  } else if (repetitions === 0 && quality === 0) {
    status = 'learning';
  }

  const nextDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    repetitions,
    intervalDays,
    easeFactor,
    status,
    nextReviewAt: nextDate.toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}
