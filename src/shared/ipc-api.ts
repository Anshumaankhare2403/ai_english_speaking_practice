import type {
  AIMode,
  AIResponseMeta,
  AIStatusReport,
  AnalyticsReport,
  AppSettings,
  CloudProviderPreset,
  ConversationRecord,
  DailyChallengeItem,
  DashboardSummary,
  DependencyCheckReport,
  DifficultyTier,
  EnglishLevel,
  ExerciseAttemptRecord,
  ExerciseRecord,
  GrammarCorrectionDetail,
  GrammarMistakeRecord,
  InterviewCategory,
  MessageRecord,
  PracticeSentenceResult,
  PronunciationComparisonResult,
  PronunciationSessionRecord,
  SpeakingCategory,
  TutorResponse,
  UserProfile,
  VocabularyItem,
  VocabularyStatus,
} from './types';

export interface StartConversationInput {
  category: SpeakingCategory | InterviewCategory;
  mode: 'speaking' | 'interview';
  title?: string;
}

export interface SendMessageInput {
  conversationId: number;
  text: string;
  requestId?: string;
}

export interface SendMessageResult {
  userMessage: MessageRecord;
  assistantMessage: MessageRecord;
  tutor: TutorResponse;
  meta: AIResponseMeta;
  savedVocabularyCount: number;
  recordedMistakeCount: number;
}

export interface TranscribeAudioInput {
  wavBytes: Uint8Array;
  language?: string;
}

export interface TranscribeAudioResult {
  text: string;
  provider: 'faster-whisper' | 'cloud-stt';
  durationMs: number;
  words?: Array<{ word: string; start: number; end: number; probability?: number }>;
  retainedAudioPath?: string;
}

export interface SynthesizeSpeechInput {
  text: string;
  speed?: number;
  voice?: string;
}

export interface SynthesizeSpeechResult {
  mode: 'piper' | 'system-tts';
  wavBase64?: string;
  mimeType?: string;
  detail?: string;
}

export interface SaveApiKeyInput {
  kind: 'cloud-llm' | 'cloud-speech';
  apiKey: string;
}

export interface TestAIConnectionResult {
  success: boolean;
  provider: 'ollama' | 'cloud' | 'none';
  model: string;
  latencyMs: number;
  message: string;
}

export interface UpdateSettingsInput {
  aiMode?: AIMode;
  ollamaBaseUrl?: string;
  ollamaModel?: string;
  cloudProvider?: CloudProviderPreset;
  cloudBaseUrl?: string;
  cloudModel?: string;
  cloudTimeoutMs?: number;
  allowCloudAI?: boolean;
  allowCloudSpeech?: boolean;
  cloudSpeechEndpoint?: string;
  whisperPath?: string;
  whisperModel?: 'tiny.en' | 'base.en' | 'small.en';
  whisperDevice?: 'cpu' | 'cuda';
  piperPath?: string;
  piperModelPath?: string;
  preferredVoice?: string;
  speechSpeed?: number;
  theme?: 'dark' | 'light';
  microphoneDeviceId?: string;
  speakerDeviceId?: string;
  preferLocalInAuto?: boolean;
  retainAudioRecordings?: boolean;
  handsFreeAutoSend?: boolean;
}

export interface SpeakMateAPI {
  app: {
    getVersion: () => Promise<string>;
    getStatus: () => Promise<{ ready: boolean; platform: string }>;
  };
  user: {
    getProfile: () => Promise<UserProfile>;
    updateProfile: (input: {
      name?: string;
      level?: EnglishLevel;
      learningGoal?: string;
      dailyTargetMinutes?: number;
      dailyWordTarget?: number;
      onboardingCompleted?: boolean;
    }) => Promise<UserProfile>;
  };
  dashboard: {
    getSummary: () => Promise<DashboardSummary>;
    getDailyChallenges: () => Promise<DailyChallengeItem[]>;
    getAnalytics: (rangeDays: 7 | 30) => Promise<AnalyticsReport>;
  };
  conversations: {
    list: (mode?: 'speaking' | 'interview') => Promise<ConversationRecord[]>;
    getMessages: (conversationId: number) => Promise<MessageRecord[]>;
    start: (input: StartConversationInput) => Promise<{
      conversation: ConversationRecord;
      openingMessage: MessageRecord;
      tutor: TutorResponse;
    }>;
    sendMessage: (input: SendMessageInput) => Promise<SendMessageResult>;
    cancelRequest: (requestId: string) => Promise<{ cancelled: boolean }>;
    pause: (conversationId: number) => Promise<ConversationRecord>;
    resume: (conversationId: number) => Promise<ConversationRecord>;
    end: (input: { conversationId: number; durationSeconds: number }) => Promise<ConversationRecord>;
  };
  grammar: {
    getExercises: (filters?: {
      difficulty?: DifficultyTier;
      topic?: string;
    }) => Promise<ExerciseRecord[]>;
    getMistakes: () => Promise<GrammarMistakeRecord[]>;
    markMistakeMastered: (mistakeId: number, mastered: boolean) => Promise<GrammarMistakeRecord>;
    analyzeSentence: (input: {
      sentence: string;
      difficulty?: DifficultyTier;
      topic?: string;
    }) => Promise<GrammarCorrectionDetail & { meta?: AIResponseMeta }>;
    submitExerciseAttempt: (input: {
      exerciseId: number;
      userAnswer: string;
    }) => Promise<PracticeSentenceResult & { attempt: ExerciseAttemptRecord }>;
  };
  vocabulary: {
    list: (filters?: {
      search?: string;
      status?: VocabularyStatus | 'all';
      difficulty?: DifficultyTier | 'all';
      savedOnly?: boolean;
      dueOnly?: boolean;
    }) => Promise<VocabularyItem[]>;
    saveWord: (input: {
      word: string;
      meaning: string;
      synonyms?: string[];
      antonyms?: string[];
      exampleSentence: string;
      phonetic?: string;
      category?: string;
      difficulty?: DifficultyTier;
    }) => Promise<VocabularyItem>;
    toggleSaved: (id: number, saved: boolean) => Promise<VocabularyItem>;
    reviewWord: (input: { id: number; quality: 0 | 2 | 4 | 5 }) => Promise<VocabularyItem>;
  };
  pronunciation: {
    getPrompts: (difficulty?: DifficultyTier) => Promise<
      Array<{
        id: string;
        text: string;
        phonetic: string;
        focus: string;
        tip: string;
        difficulty: DifficultyTier;
      }>
    >;
    evaluateRecording: (input: {
      targetText: string;
      phoneticGuide: string;
      difficulty: DifficultyTier;
      wavBytes: Uint8Array;
    }) => Promise<{
      comparison: PronunciationComparisonResult;
      session: PronunciationSessionRecord;
    }>;
    evaluateTranscript: (input: {
      targetText: string;
      recognizedText: string;
      phoneticGuide: string;
      difficulty: DifficultyTier;
    }) => Promise<{
      comparison: PronunciationComparisonResult;
      session: PronunciationSessionRecord;
    }>;
    getHistory: () => Promise<PronunciationSessionRecord[]>;
  };
  speech: {
    transcribe: (input: TranscribeAudioInput) => Promise<TranscribeAudioResult>;
    synthesize: (input: SynthesizeSpeechInput) => Promise<SynthesizeSpeechResult>;
  };
  ai: {
    getStatus: () => Promise<AIStatusReport>;
    checkDependencies: () => Promise<DependencyCheckReport>;
    testConnection: () => Promise<TestAIConnectionResult>;
    pullOllamaModel: (modelName: string) => Promise<{ started: boolean; status: string }>;
    onPullProgress: (
      callback: (payload: { model: string; status: string; completed?: number; total?: number }) => void
    ) => () => void;
    onStreamChunk: (
      callback: (payload: { requestId: string; chunk: string; done: boolean }) => void
    ) => () => void;
  };
  settings: {
    get: () => Promise<AppSettings>;
    update: (input: UpdateSettingsInput) => Promise<AppSettings>;
    saveApiKey: (input: SaveApiKeyInput) => Promise<AppSettings>;
    deleteApiKey: (kind: 'cloud-llm' | 'cloud-speech') => Promise<AppSettings>;
    exportData: () => Promise<{ canceled: boolean; filePath?: string }>;
    clearLearningHistory: () => Promise<{ cleared: boolean }>;
    resetSettings: () => Promise<AppSettings>;
  };
}
