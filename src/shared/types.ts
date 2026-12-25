export type EnglishLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type DifficultyTier = 'beginner' | 'intermediate' | 'advanced';
export type AIMode = 'offline' | 'online' | 'auto';
export type CloudProviderPreset =
  | 'openai'
  | 'groq'
  | 'gemini'
  | 'openrouter'
  | 'anthropic'
  | 'custom';

export type SpeakingCategory =
  | 'daily-life'
  | 'self-introduction'
  | 'college-life'
  | 'shopping'
  | 'travel'
  | 'friends-family'
  | 'technology'
  | 'workplace'
  | 'job-interviews'
  | 'group-discussions';

export type InterviewCategory =
  | 'hr'
  | 'self-introduction'
  | 'technical'
  | 'behavioral'
  | 'communication'
  | 'group-discussion'
  | 'presentation';

export type ThemeMode = 'dark' | 'light';

export interface UserProfile {
  id: number;
  name: string;
  level: EnglishLevel;
  learningGoal: string;
  dailyTargetMinutes: number;
  dailyWordTarget: number;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TutorGrammarError {
  original: string;
  correction: string;
  category: string;
  explanation: string;
}

export interface TutorVocabularyItem {
  word: string;
  meaning: string;
  example: string;
}

export interface TutorResponse {
  reply: string;
  corrected_sentence: string;
  grammar_errors: TutorGrammarError[];
  new_vocabulary: TutorVocabularyItem[];
  encouragement: string;
  next_question: string;
  professional_upgrade?: string;
}

export interface AIResponseMeta {
  provider: 'ollama' | 'cloud';
  model: string;
  latencyMs: number;
  usedFallback: boolean;
  warning?: string;
}

export interface ConversationRecord {
  id: number;
  userId: number;
  title: string;
  category: SpeakingCategory | InterviewCategory;
  mode: 'speaking' | 'interview';
  level: EnglishLevel;
  status: 'active' | 'paused' | 'completed';
  durationSeconds: number;
  messageCount: number;
  startedAt: string;
  endedAt: string | null;
}

export interface MessageRecord {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  correctedSentence: string | null;
  grammarErrorsJson: string | null;
  newVocabularyJson: string | null;
  encouragement: string | null;
  nextQuestion: string | null;
  professionalUpgrade: string | null;
  providerUsed: string | null;
  audioPath: string | null;
  createdAt: string;
}

export interface GrammarMistakeRecord {
  id: number;
  userId: number;
  conversationId: number | null;
  originalSentence: string;
  correctedSentence: string;
  category: string;
  explanation: string;
  grammarRule: string;
  occurrences: number;
  mastered: boolean;
  createdAt: string;
  lastSeenAt: string;
}

export interface GrammarCorrectionDetail {
  originalSentence: string;
  correctedSentence: string;
  mistakeCategory: string;
  explanation: string;
  grammarRule: string;
  examples: [string, string];
  practiceExercise: {
    prompt: string;
    hint: string;
    expectedAnswer: string;
  };
}

export type VocabularyStatus = 'new' | 'learning' | 'mastered';

export interface VocabularyItem {
  id: number;
  userId: number;
  word: string;
  meaning: string;
  synonyms: string[];
  antonyms: string[];
  exampleSentence: string;
  phonetic: string;
  category: string;
  difficulty: DifficultyTier;
  status: VocabularyStatus;
  saved: boolean;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  lastReviewedAt: string | null;
  createdAt: string;
}

export interface PronunciationWordResult {
  expected: string;
  recognized: string | null;
  status: 'matched' | 'substituted' | 'missing' | 'extra';
}

export interface PronunciationComparisonResult {
  targetText: string;
  recognizedText: string;
  wordMatchScore: number;
  matchedCount: number;
  expectedCount: number;
  substitutedWords: Array<{ expected: string; recognized: string }>;
  missingWords: string[];
  extraWords: string[];
  wordBreakdown: PronunciationWordResult[];
  phoneticGuide: string;
  coachingNote: string;
  noteIsTranscriptBased: true;
}

export interface PronunciationSessionRecord {
  id: number;
  userId: number;
  targetText: string;
  recognizedText: string;
  wordMatchScore: number;
  missingWordsJson: string;
  substitutedWordsJson: string;
  phoneticTip: string;
  difficulty: DifficultyTier;
  createdAt: string;
}

export interface DailyGoalRecord {
  id: number;
  userId: number;
  date: string;
  targetMinutes: number;
  completedMinutes: number;
  targetWords: number;
  wordsLearned: number;
  sentencesCorrected: number;
  interviewQuestionsCount: number;
  goalMet: boolean;
}

export interface LearningStreakRecord {
  id: number;
  userId: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  totalActiveDays: number;
}

export interface ExerciseRecord {
  id: number;
  title: string;
  topic: string;
  difficulty: DifficultyTier;
  prompt: string;
  incorrectSentence: string;
  expectedSentence: string;
  grammarRule: string;
  explanation: string;
  examplesJson: string;
  hint: string;
}

export interface ExerciseAttemptRecord {
  id: number;
  userId: number;
  exerciseId: number;
  topic: string;
  difficulty: DifficultyTier;
  userAnswer: string;
  isCorrect: boolean;
  feedback: string;
  createdAt: string;
}

export interface DailyChallengeItem {
  id: string;
  title: string;
  description: string;
  metricLabel: string;
  currentValue: number;
  targetValue: number;
  completed: boolean;
  route: string;
  xpReward: number;
}

export interface CurriculumTopic {
  id: string;
  title: string;
  description: string;
  practiceRoute: string;
  completed: boolean;
}

export interface CurriculumWeekItem {
  week: number;
  title: string;
  focus: string;
  recommendedLevel: EnglishLevel;
  topics: CurriculumTopic[];
  progressPercent: number;
  isRecommendedNext: boolean;
}

export interface AppSettings {
  aiMode: AIMode;
  ollamaBaseUrl: string;
  ollamaModel: string;
  cloudProvider: CloudProviderPreset;
  cloudBaseUrl: string;
  cloudModel: string;
  cloudTimeoutMs: number;
  allowCloudAI: boolean;
  allowCloudSpeech: boolean;
  cloudSpeechEndpoint: string;
  whisperPath: string;
  whisperModel: 'tiny.en' | 'base.en' | 'small.en';
  whisperDevice: 'cpu' | 'cuda';
  piperPath: string;
  piperModelPath: string;
  preferredVoice: string;
  speechSpeed: number;
  theme: ThemeMode;
  microphoneDeviceId: string;
  speakerDeviceId: string;
  preferLocalInAuto: boolean;
  retainAudioRecordings: boolean;
  handsFreeAutoSend: boolean;
  hasCloudApiKey: boolean;
  cloudApiKeyMasked: string | null;
  hasCloudSpeechKey: boolean;
}

export interface OllamaModelInfo {
  name: string;
  sizeBytes: number;
  modifiedAt: string;
}

export interface AIStatusReport {
  mode: AIMode;
  ollamaConnected: boolean;
  ollamaBaseUrl: string;
  ollamaModels: OllamaModelInfo[];
  selectedOllamaModel: string;
  selectedModelInstalled: boolean;
  cloudConfigured: boolean;
  cloudAllowed: boolean;
  activeProviderPreview: 'ollama' | 'cloud' | 'none';
  ollamaError?: string;
}

export interface DependencyCheckReport {
  ollama: {
    installed: boolean;
    running: boolean;
    version: string | null;
    modelsCount: number;
    recommendedModel: string;
    recommendedRamGb: number;
    recommendedDiskGb: number;
  };
  whisper: {
    available: boolean;
    mode: 'python-module' | 'standalone-exe' | 'missing';
    detail: string;
    recommendedModel: string;
    recommendedDiskMb: number;
  };
  piper: {
    available: boolean;
    mode: 'standalone-exe' | 'python-module' | 'system-fallback';
    voiceModelExists: boolean;
    detail: string;
    recommendedDiskMb: number;
  };
  credentialStore: {
    backend: 'windows-credential-manager' | 'electron-dpapi';
    available: boolean;
  };
}

export interface DashboardSummary {
  user: UserProfile;
  todayGoal: DailyGoalRecord;
  streak: LearningStreakRecord;
  stats: {
    todaySpeakingMinutes: number;
    wordsLearned: number;
    totalVocabulary: number;
    grammarAccuracy: number | null;
    totalGrammarAttempts: number;
    conversationSessions: number;
    pronunciationSessions: number;
  };
  weeklyActivity: Array<{
    date: string;
    label: string;
    speakingMinutes: number;
    wordsLearned: number;
    sentencesPracticed: number;
  }>;
  recentMistakes: GrammarMistakeRecord[];
  recommendedExercise: ExerciseRecord;
  activeConversation: ConversationRecord | null;
}

export interface AnalyticsReport {
  rangeDays: 7 | 30;
  totalSpeakingMinutes: number;
  totalConversations: number;
  completedConversations: number;
  averageGrammarAccuracy: number | null;
  vocabularyMastered: number;
  vocabularyLearning: number;
  vocabularyTotal: number;
  pronunciationAverageWordMatch: number | null;
  pronunciationSessionsCount: number;
  dailySeries: Array<{
    date: string;
    label: string;
    speakingMinutes: number;
    grammarAccuracy: number | null;
    wordsLearned: number;
    pronunciationScore: number | null;
  }>;
  mistakeBreakdown: Array<{
    category: string;
    count: number;
    masteredCount: number;
  }>;
  recommendations: string[];
  curriculum: CurriculumWeekItem[];
}

export interface PracticeSentenceResult {
  isCorrect: boolean;
  correction: GrammarCorrectionDetail;
  providerMeta?: AIResponseMeta;
}
