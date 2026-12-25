import type {
  ConversationRecord,
  DailyChallengeItem,
  DailyGoalRecord,
} from '../../src/shared/types';
import { toLocalDateKey } from '../database/dateUtils';

export function buildDailyChallenges(params: {
  todayGoal: DailyGoalRecord;
  todayConversations: ConversationRecord[];
  todayDateKey?: string;
}): DailyChallengeItem[] {
  const todayKey = params.todayDateKey ?? toLocalDateKey();
  const todaysConvs = params.todayConversations.filter((c) =>
    c.startedAt.startsWith(todayKey)
  );
  const didSelfIntro = todaysConvs.some(
    (c) => c.category === 'self-introduction' && c.messageCount >= 2
  );
  const didDailyRoutine = todaysConvs.some(
    (c) => c.category === 'daily-life' && c.messageCount >= 2
  );

  const minutes = Math.floor(params.todayGoal.completedMinutes);
  const words = params.todayGoal.wordsLearned;
  const sentences = params.todayGoal.sentencesCorrected;
  const interviews = params.todayGoal.interviewQuestionsCount;

  return [
    {
      id: 'speak-2-min',
      title: 'Speak for 2 Minutes',
      description: 'Have a short spoken conversation in AI Speaking Practice.',
      metricLabel: `${Math.min(minutes, 2)} / 2 min`,
      currentValue: Math.min(minutes, 2),
      targetValue: 2,
      completed: minutes >= 2,
      route: '/speaking',
      xpReward: 20,
    },
    {
      id: 'learn-5-words',
      title: 'Learn 5 New Words',
      description: 'Save or review 5 words in Vocabulary Builder.',
      metricLabel: `${Math.min(words, 5)} / 5 words`,
      currentValue: Math.min(words, 5),
      targetValue: 5,
      completed: words >= 5,
      route: '/vocabulary',
      xpReward: 25,
    },
    {
      id: 'correct-10-sentences',
      title: 'Correct 10 Sentences',
      description: 'Practice sentence corrections in Grammar Lab or Speaking Practice.',
      metricLabel: `${Math.min(sentences, 10)} / 10 sentences`,
      currentValue: Math.min(sentences, 10),
      targetValue: 10,
      completed: sentences >= 10,
      route: '/grammar',
      xpReward: 30,
    },
    {
      id: 'introduce-yourself',
      title: 'Introduce Yourself',
      description: 'Complete a Self-Introduction speaking session.',
      metricLabel: didSelfIntro ? '1 / 1 completed' : '0 / 1 completed',
      currentValue: didSelfIntro ? 1 : 0,
      targetValue: 1,
      completed: didSelfIntro,
      route: '/speaking?category=self-introduction',
      xpReward: 20,
    },
    {
      id: 'daily-routine',
      title: 'Describe Your Daily Routine',
      description: 'Practice describing your daily routine in the Daily Life room.',
      metricLabel: didDailyRoutine ? '1 / 1 completed' : '0 / 1 completed',
      currentValue: didDailyRoutine ? 1 : 0,
      targetValue: 1,
      completed: didDailyRoutine,
      route: '/speaking?category=daily-life',
      xpReward: 20,
    },
    {
      id: 'interview-5-questions',
      title: 'Practice 5 Interview Questions',
      description: 'Answer 5 questions in Interview Preparation.',
      metricLabel: `${Math.min(interviews, 5)} / 5 questions`,
      currentValue: Math.min(interviews, 5),
      targetValue: 5,
      completed: interviews >= 5,
      route: '/interview',
      xpReward: 35,
    },
  ];
}
