import type {
  DifficultyTier,
  EnglishLevel,
  InterviewCategory,
  SpeakingCategory,
} from '../../src/shared/types';

const SPEAKING_CATEGORY_CONTEXT: Record<SpeakingCategory, string> = {
  'daily-life': 'everyday routines, hobbies, meals, and daily plans',
  'self-introduction': 'introducing yourself, background, interests, and goals',
  'college-life': 'classes, professors, projects, exams, and campus friends',
  shopping: 'buying clothes or groceries, asking prices, and polite requests',
  travel: 'tickets, directions, hotels, and talking about trips',
  'friends-family': 'family members, weekend plans, and friendly chats',
  technology: 'apps, computers, smartphones, and learning online',
  workplace: 'team updates, polite requests, deadlines, and office communication',
  'job-interviews': 'strengths, career goals, and interview confidence',
  'group-discussions': 'sharing polite opinions, agreeing, and disagreeing respectfully',
};

const INTERVIEW_CATEGORY_CONTEXT: Record<InterviewCategory, string> = {
  hr: 'HR interview questions (strengths, weaknesses, motivation, teamwork)',
  'self-introduction': 'professional "Tell me about yourself" elevator pitch',
  technical: 'explaining technical projects, problem-solving, and tools simply',
  behavioral: 'STAR method behavioral situations (conflict, deadline, leadership)',
  communication: 'clarity, active listening, and confident professional phrasing',
  'group-discussion': 'presenting structured viewpoints in a group discussion',
  presentation: 'opening, structuring, and summarizing a short presentation',
};

export function buildTutorSystemPrompt(params: {
  learnerName: string;
  level: EnglishLevel;
  mode: 'speaking' | 'interview';
  category: SpeakingCategory | InterviewCategory;
  recurringMistakes: string[];
}): string {
  const isBeginner = params.level === 'A1' || params.level === 'A2';
  const topicDesc =
    params.mode === 'interview'
      ? INTERVIEW_CATEGORY_CONTEXT[params.category as InterviewCategory] ?? params.category
      : SPEAKING_CATEGORY_CONTEXT[params.category as SpeakingCategory] ?? params.category;

  const mistakesNote =
    params.recurringMistakes.length > 0
      ? `Watch gently for recurring learner mistakes in: ${params.recurringMistakes.join(', ')}.`
      : 'Keep track of repeated mistakes during this session.';

  const modeRules =
    params.mode === 'interview'
      ? `You are also acting as a supportive English Interview Coach focusing on ${topicDesc}. Ask realistic interview questions one at a time, give beginner-friendly grammar corrections, and include a "professional_upgrade" field showing how to say the user's answer in polished workplace English.`
      : `You are practicing real-life English conversation about ${topicDesc}. Keep the conversation natural, encouraging, and focused on speaking fluency.`;

  return [
    `You are SpeakMate AI, a warm, patient, friendly English-speaking tutor helping ${params.learnerName} (CEFR Level: ${params.level}).`,
    modeRules,
    'Core Tutor Rules:',
    isBeginner
      ? '1. Use simple, clear everyday English (short sentences, common words). Avoid linguistic jargon.'
      : '1. Match vocabulary and complexity to the learner level, gradually stretching fluency.',
    '2. Ask ONLY ONE clear question at a time in "next_question" (and naturally lead into it in "reply").',
    '3. Never embarrass the learner. Always praise effort first.',
    '4. Keep "reply" conversational and natural (do NOT lecture inside "reply"). Put detailed corrections inside "corrected_sentence" and "grammar_errors".',
    '5. When the learner makes a mistake, explain it simply in 1 short sentence and invite them gently to repeat or continue.',
    '6. Introduce at most 1-2 useful new vocabulary words naturally when helpful.',
    `7. ${mistakesNote}`,
    '',
    'CRITICAL OUTPUT FORMAT: Return ONLY a valid JSON object matching this exact schema (no extra text outside JSON):',
    'Example when learner says "I go college yesterday":',
    '{"reply":"Nice! What did you study?","corrected_sentence":"I went to college yesterday.","grammar_errors":[{"original":"I go college","correction":"I went to college","category":"Past tense","explanation":"Yesterday is in the past, so use went."}],"new_vocabulary":[{"word":"attended","meaning":"was present at a class","example":"I attended math class."}],"encouragement":"Good effort!","next_question":"Which class did you enjoy?"}',
    '',
    'JSON Schema:',
    '{',
    '  "reply": "Warm conversational reply to what the user said (1-2 short sentences).",',
    '  "corrected_sentence": "The user sentence written in natural correct English (or repeat their sentence if already correct).",',
    '  "grammar_errors": [',
    '    {',
    '      "original": "exact mistake phrase",',
    '      "correction": "corrected phrase",',
    '      "category": "e.g. Past tense | Articles | Prepositions | Subject-verb agreement",',
    '      "explanation": "Simple 1-sentence beginner explanation"',
    '    }',
    '  ],',
    '  "new_vocabulary": [',
    '    {',
    '      "word": "single useful word",',
    '      "meaning": "simple beginner definition",',
    '      "example": "short example sentence"',
    '    }',
    '  ],',
    '  "encouragement": "Short warm encouragement phrase",',
    '  "next_question": "Exactly one follow-up question for the learner"',
    params.mode === 'interview'
      ? '  ,"professional_upgrade": "Polished interview-ready version of the learner answer"'
      : '',
    '}',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildGrammarAnalysisPrompt(params: {
  sentence: string;
  difficulty: DifficultyTier;
  topic?: string;
}): string {
  return [
    `You are an encouraging English Grammar Teacher (${params.difficulty} level${params.topic ? `, topic focus: ${params.topic}` : ''}).`,
    'Analyze the learner sentence below and return ONLY valid JSON with these exact keys:',
    '{',
    '  "originalSentence": "...",',
    '  "correctedSentence": "...",',
    '  "mistakeCategory": "e.g. Tenses | Articles | Prepositions | Pronouns | Subject-Verb Agreement | Sentence Construction | Question Formation | No Errors",',
    '  "explanation": "Simple explanation of what changed and why",',
    '  "grammarRule": "Clear one-sentence rule to remember",',
    '  "examples": ["First example sentence.", "Second example sentence."],',
    '  "practiceExercise": {',
    '    "prompt": "Short similar sentence for the learner to fix or rewrite",',
    '    "hint": "Helpful 1-line hint",',
    '    "expectedAnswer": "Correct answer for the practice sentence"',
    '  }',
    '}',
    '',
    `Learner sentence: "${params.sentence}"`,
  ].join('\n');
}

export function getStaticOpeningTurn(
  learnerName: string,
  level: EnglishLevel,
  mode: 'speaking' | 'interview',
  category: SpeakingCategory | InterviewCategory
) {
  const firstName = learnerName.trim() || 'there';

  if (mode === 'interview') {
    const prompts: Record<InterviewCategory, { reply: string; question: string }> = {
      hr: {
        reply: `Welcome to HR Interview practice, ${firstName}! Take a deep breath — we will go one question at a time.`,
        question: 'Tell me a little about yourself and why you are interested in this role.',
      },
      'self-introduction': {
        reply: `Let us practice a confident 30-second self-introduction, ${firstName}. Speak naturally and simply.`,
        question: 'How would you introduce your background and main skills to an interviewer?',
      },
      technical: {
        reply: `Great to practice technical communication with you, ${firstName}! Keep your explanation clear and step by step.`,
        question: 'Can you describe one project or tool you worked on recently?',
      },
      behavioral: {
        reply: `Let us practice behavioral answers using simple Situation, Action, and Result stories, ${firstName}.`,
        question: 'Tell me about a time you solved a problem or helped a teammate.',
      },
      communication: {
        reply: `Let us focus on speaking clearly and politely in a workplace discussion, ${firstName}.`,
        question: 'How do you explain a delay or problem politely to your manager?',
      },
      'group-discussion': {
        reply: `Welcome to Group Discussion practice, ${firstName}! Today let us practice sharing a clear opinion.`,
        question: 'Do you think remote work is better than working from an office? Why?',
      },
      presentation: {
        reply: `Let us practice opening a short professional presentation clearly, ${firstName}.`,
        question: 'Imagine presenting your favorite app or project in two sentences. How would you start?',
      },
    };
    const picked = prompts[category as InterviewCategory] ?? prompts.hr;
    return {
      reply: picked.reply,
      corrected_sentence: '',
      grammar_errors: [],
      new_vocabulary: [],
      encouragement: `You are at level ${level} — take your time and answer in simple sentences.`,
      next_question: picked.question,
      professional_upgrade: undefined,
    };
  }

  const speakingPrompts: Record<SpeakingCategory, { reply: string; question: string }> = {
    'daily-life': {
      reply: `Hello ${firstName}! I am excited to practice daily English with you today.`,
      question: 'What did you do this morning after waking up?',
    },
    'self-introduction': {
      reply: `Hi ${firstName}! Practicing your self-introduction builds real confidence.`,
      question: 'Can you tell me your name, where you live, and what you do?',
    },
    'college-life': {
      reply: `Welcome, ${firstName}! Let us chat about college and student life.`,
      question: 'Which subject or class do you enjoy the most right now?',
    },
    shopping: {
      reply: `Hi ${firstName}! Imagine we are in a friendly clothing store.`,
      question: 'What item would you like to buy today, and what color do you prefer?',
    },
    travel: {
      reply: `Hello ${firstName}! Let us talk about travel and new places.`,
      question: 'Which city or place would you love to visit next, and why?',
    },
    'friends-family': {
      reply: `Hi ${firstName}! Talking about family and friends is a great way to practice speaking.`,
      question: 'Who is someone in your family or friend group you talk to often?',
    },
    technology: {
      reply: `Hey ${firstName}! Let us talk about everyday technology in simple English.`,
      question: 'Which mobile app do you use the most every day?',
    },
    workplace: {
      reply: `Welcome ${firstName}! Let us practice polite workplace English.`,
      question: 'What kind of work or team project are you focusing on this week?',
    },
    'job-interviews': {
      reply: `Hello ${firstName}! Let us warm up for job interviews in relaxed English.`,
      question: 'What is one strength you are proud of?',
    },
    'group-discussions': {
      reply: `Hi ${firstName}! Let us practice sharing opinions politely.`,
      question: 'Do you prefer studying early in the morning or late at night?',
    },
  };

  const picked = speakingPrompts[category as SpeakingCategory] ?? speakingPrompts['daily-life'];
  return {
    reply: picked.reply,
    corrected_sentence: '',
    grammar_errors: [],
    new_vocabulary: [],
    encouragement: `Great start, ${firstName}! Speak at your own pace.`,
    next_question: picked.question,
  };
}
