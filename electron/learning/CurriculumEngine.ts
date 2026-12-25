import type {
  ConversationRecord,
  CurriculumWeekItem,
  EnglishLevel,
} from '../../src/shared/types';

interface CurriculumContext {
  level: EnglishLevel;
  conversations: ConversationRecord[];
  grammarAttempts: number;
  grammarAccuracy: number | null;
  vocabMasteredOrLearning: number;
  pronunciationCount: number;
}

const CURRICULUM_BLUEPRINT: Array<{
  week: number;
  title: string;
  focus: string;
  recommendedLevel: EnglishLevel;
  topics: Array<{
    id: string;
    title: string;
    description: string;
    practiceRoute: string;
    matchCategories: string[];
    matchType: 'conversation' | 'grammar' | 'vocab' | 'pronunciation' | 'interview';
  }>;
}> = [
  {
    week: 1,
    title: 'Week 1: Foundations & Daily Expressions',
    focus: 'Basic words, self-introduction, simple sentences, everyday greetings',
    recommendedLevel: 'A1',
    topics: [
      {
        id: 'w1-alphabet-words',
        title: 'Essential Everyday Words',
        description: 'Build core vocabulary for greetings, routines, and common objects.',
        practiceRoute: '/vocabulary',
        matchCategories: ['daily-life', 'everyday'],
        matchType: 'vocab',
      },
      {
        id: 'w1-self-intro',
        title: 'Self-Introduction Practice',
        description: 'Introduce your name, hometown, studies or work clearly.',
        practiceRoute: '/speaking?category=self-introduction',
        matchCategories: ['self-introduction'],
        matchType: 'conversation',
      },
      {
        id: 'w1-daily-expr',
        title: 'Basic Sentence Formation & Daily Life',
        description: 'Form simple subject-verb-object sentences in daily situations.',
        practiceRoute: '/speaking?category=daily-life',
        matchCategories: ['daily-life'],
        matchType: 'conversation',
      },
    ],
  },
  {
    week: 2,
    title: 'Week 2: Tenses & Asking Questions',
    focus: 'Present, past, and future tenses plus basic question formation',
    recommendedLevel: 'A1',
    topics: [
      {
        id: 'w2-tenses',
        title: 'Present, Past & Future Tenses',
        description: 'Talk accurately about habits today, past events, and future plans.',
        practiceRoute: '/grammar?topic=Tenses',
        matchCategories: ['Tenses'],
        matchType: 'grammar',
      },
      {
        id: 'w2-questions',
        title: 'Question Formation',
        description: 'Ask polite questions with do/does, what, where, and when.',
        practiceRoute: '/grammar?topic=Question+Formation',
        matchCategories: ['Question Formation'],
        matchType: 'grammar',
      },
    ],
  },
  {
    week: 3,
    title: 'Week 3: Everyday Real-Life Conversations',
    focus: 'Family, friends, college life, shopping, and travel dialogues',
    recommendedLevel: 'A2',
    topics: [
      {
        id: 'w3-friends-family',
        title: 'Friends & Family Conversations',
        description: 'Share stories about people close to you naturally.',
        practiceRoute: '/speaking?category=friends-family',
        matchCategories: ['friends-family'],
        matchType: 'conversation',
      },
      {
        id: 'w3-college',
        title: 'College & Campus Life',
        description: 'Discuss classes, projects, and campus routines.',
        practiceRoute: '/speaking?category=college-life',
        matchCategories: ['college-life'],
        matchType: 'conversation',
      },
      {
        id: 'w3-shopping-travel',
        title: 'Shopping & Travel Roleplay',
        description: 'Ask prices, order items, and navigate travel situations.',
        practiceRoute: '/speaking?category=shopping',
        matchCategories: ['shopping', 'travel'],
        matchType: 'conversation',
      },
    ],
  },
  {
    week: 4,
    title: 'Week 4: Core Grammar Accuracy',
    focus: 'Articles, prepositions, pronouns, and subject-verb agreement',
    recommendedLevel: 'A2',
    topics: [
      {
        id: 'w4-articles-preps',
        title: 'Articles & Prepositions',
        description: 'Master a/an/the and in/on/at without guessing.',
        practiceRoute: '/grammar?topic=Articles',
        matchCategories: ['Articles', 'Prepositions'],
        matchType: 'grammar',
      },
      {
        id: 'w4-agreement-pronouns',
        title: 'Pronouns & Subject-Verb Agreement',
        description: 'Eliminate common matching mistakes in spoken sentences.',
        practiceRoute: '/grammar?topic=Subject-Verb+Agreement',
        matchCategories: ['Subject-Verb Agreement', 'Pronouns'],
        matchType: 'grammar',
      },
    ],
  },
  {
    week: 5,
    title: 'Week 5: Vocabulary & Sentence Upgrade',
    focus: 'Vocabulary expansion, natural phrasing, and listening comprehension',
    recommendedLevel: 'B1',
    topics: [
      {
        id: 'w5-vocab-srs',
        title: 'Spaced-Repetition Vocabulary Growth',
        description: 'Practice flashcards and move saved words into long-term memory.',
        practiceRoute: '/vocabulary',
        matchCategories: [],
        matchType: 'vocab',
      },
      {
        id: 'w5-sentence-improvement',
        title: 'Sentence Construction & Common Fixes',
        description: 'Replace direct translations with natural English phrasing.',
        practiceRoute: '/grammar?topic=Sentence+Construction',
        matchCategories: ['Sentence Construction', 'Common English Mistakes'],
        matchType: 'grammar',
      },
    ],
  },
  {
    week: 6,
    title: 'Week 6: Pronunciation & Speaking Fluency',
    focus: 'Clear articulation, rhythm, and longer spontaneous responses',
    recommendedLevel: 'B1',
    topics: [
      {
        id: 'w6-pronunciation',
        title: 'Pronunciation Drills',
        description: 'Practice tricky sounds like th, v/w, and word stress.',
        practiceRoute: '/pronunciation',
        matchCategories: [],
        matchType: 'pronunciation',
      },
      {
        id: 'w6-tech-fluency',
        title: 'Technology & Everyday Opinions',
        description: 'Express opinions and reasons across multi-turn conversations.',
        practiceRoute: '/speaking?category=technology',
        matchCategories: ['technology', 'group-discussions'],
        matchType: 'conversation',
      },
    ],
  },
  {
    week: 7,
    title: 'Week 7: Workplace Communication',
    focus: 'Professional vocabulary, standups, meetings, and workplace clarity',
    recommendedLevel: 'B2',
    topics: [
      {
        id: 'w7-workplace',
        title: 'Workplace & Meeting Simulation',
        description: 'Explain updates, blockers, and teamwork professionally.',
        practiceRoute: '/speaking?category=workplace',
        matchCategories: ['workplace'],
        matchType: 'conversation',
      },
      {
        id: 'w7-presentation',
        title: 'Clear Presentations & Explanations',
        description: 'Structure ideas with clear transitions for teams and clients.',
        practiceRoute: '/interview?category=presentation',
        matchCategories: ['presentation', 'communication'],
        matchType: 'interview',
      },
    ],
  },
  {
    week: 8,
    title: 'Week 8: Interviews & Comprehensive Mastery',
    focus: 'HR interviews, technical communication, behavioral STAR responses',
    recommendedLevel: 'B2',
    topics: [
      {
        id: 'w8-hr-behavioral',
        title: 'HR & Behavioral Interviews',
        description: 'Answer common HR and teamwork questions using clear examples.',
        practiceRoute: '/interview?category=hr',
        matchCategories: ['hr', 'behavioral', 'self-introduction'],
        matchType: 'interview',
      },
      {
        id: 'w8-technical-gd',
        title: 'Technical & Group Discussion Readiness',
        description: 'Explain technical concepts simply and collaborate in discussions.',
        practiceRoute: '/interview?category=technical',
        matchCategories: ['technical', 'group-discussion'],
        matchType: 'interview',
      },
    ],
  },
];

export function buildAdaptiveCurriculum(ctx: CurriculumContext): CurriculumWeekItem[] {
  const completedConvoCategories = new Set(
    ctx.conversations.filter((c) => c.messageCount >= 2).map((c) => c.category)
  );
  const completedInterviewCategories = new Set(
    ctx.conversations
      .filter((c) => c.mode === 'interview' && c.messageCount >= 2)
      .map((c) => c.category)
  );

  let recommendedAssigned = false;

  return CURRICULUM_BLUEPRINT.map((weekDef) => {
    const topics = weekDef.topics.map((topic) => {
      let completed = false;
      if (topic.matchType === 'conversation') {
        completed = topic.matchCategories.some((cat) =>
          completedConvoCategories.has(cat as ConversationRecord['category'])
        );
      } else if (topic.matchType === 'interview') {
        completed = topic.matchCategories.some((cat) =>
          completedInterviewCategories.has(cat as ConversationRecord['category'])
        );
      } else if (topic.matchType === 'vocab') {
        completed =
          weekDef.week === 1
            ? ctx.vocabMasteredOrLearning >= 3
            : ctx.vocabMasteredOrLearning >= 8;
      } else if (topic.matchType === 'pronunciation') {
        completed = ctx.pronunciationCount >= 3;
      } else if (topic.matchType === 'grammar') {
        completed = ctx.grammarAttempts >= 3 && (ctx.grammarAccuracy ?? 0) >= 60;
      }

      return {
        id: topic.id,
        title: topic.title,
        description: topic.description,
        practiceRoute: topic.practiceRoute,
        completed,
      };
    });

    const doneCount = topics.filter((t) => t.completed).length;
    const progressPercent = Math.round((doneCount / topics.length) * 100);

    // Adaptive: prioritize an incomplete week appropriate for current level, or first incomplete week
    let isRecommendedNext = false;
    if (!recommendedAssigned && progressPercent < 100) {
      const matchesAdvancedGoal =
        (ctx.level === 'B1' || ctx.level === 'B2' || ctx.level === 'C1' || ctx.level === 'C2') &&
        weekDef.week >= 5;
      if (ctx.level === 'A1' || ctx.level === 'A2' || matchesAdvancedGoal || weekDef.week === 8) {
        isRecommendedNext = true;
        recommendedAssigned = true;
      }
    }

    return {
      week: weekDef.week,
      title: weekDef.title,
      focus: weekDef.focus,
      recommendedLevel: weekDef.recommendedLevel,
      topics,
      progressPercent,
      isRecommendedNext,
    };
  });
}
