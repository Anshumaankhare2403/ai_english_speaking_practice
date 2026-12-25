import type Database from 'better-sqlite3';
import type {
  AnalyticsReport,
  DashboardSummary,
  DependencyCheckReport,
  DifficultyTier,
  GrammarCorrectionDetail,
  PracticeSentenceResult,
} from '../../src/shared/types';
import { AIManager } from '../ai/AIManager';
import { CloudAIProvider } from '../ai/CloudAIProvider';
import { OllamaProvider } from '../ai/OllamaProvider';
import { parseGrammarCorrectionDetail, parseTutorResponse } from '../ai/responseParser';
import {
  buildGrammarAnalysisPrompt,
  buildTutorSystemPrompt,
  getStaticOpeningTurn,
} from '../ai/tutorPrompts';
import { createSqliteConnection } from '../database/connection';
import { toLocalDateKey } from '../database/dateUtils';
import { runMigrations } from '../database/migrations';
import { ConversationRepository } from '../database/repositories/ConversationRepository';
import { GrammarRepository } from '../database/repositories/GrammarRepository';
import { ProgressRepository } from '../database/repositories/ProgressRepository';
import { PronunciationRepository } from '../database/repositories/PronunciationRepository';
import { SettingsRepository } from '../database/repositories/SettingsRepository';
import { UserRepository } from '../database/repositories/UserRepository';
import { VocabularyRepository } from '../database/repositories/VocabularyRepository';
import { buildAdaptiveCurriculum } from '../learning/CurriculumEngine';
import { buildDailyChallenges } from '../learning/DailyChallengeService';
import { comparePronunciationTranscript } from '../learning/PronunciationComparer';
import { PRONUNCIATION_PROMPTS } from '../learning/SeedCatalog';
import { HybridCredentialStore, type CredentialStore } from '../security/credentialStore';
import { CloudSpeechService } from '../speech/CloudSpeechService';
import { PiperService } from '../speech/PiperService';
import { SpeechManager } from '../speech/SpeechManager';
import { WhisperService } from '../speech/WhisperService';

export interface AppServices {
  db: Database.Database;
  credentialStore: CredentialStore;
  userRepo: UserRepository;
  settingsRepo: SettingsRepository;
  conversationRepo: ConversationRepository;
  grammarRepo: GrammarRepository;
  vocabularyRepo: VocabularyRepository;
  pronunciationRepo: PronunciationRepository;
  progressRepo: ProgressRepository;
  ollamaProvider: OllamaProvider;
  cloudProvider: CloudAIProvider;
  aiManager: AIManager;
  whisperService: WhisperService;
  cloudSpeechService: CloudSpeechService;
  piperService: PiperService;
  speechManager: SpeechManager;
  getDashboardSummary: () => DashboardSummary;
  getAnalyticsReport: (rangeDays: 7 | 30) => AnalyticsReport;
  getDependencyReport: () => Promise<DependencyCheckReport>;
  analyzeGrammarSentence: (input: {
    sentence: string;
    difficulty?: DifficultyTier;
    topic?: string;
  }) => Promise<GrammarCorrectionDetail & { meta?: import('../../src/shared/types').AIResponseMeta }>;
  submitExerciseAttempt: (input: {
    exerciseId: number;
    userAnswer: string;
  }) => PracticeSentenceResult & { attempt: import('../../src/shared/types').ExerciseAttemptRecord };
  startConversation: (input: {
    category: import('../../src/shared/types').SpeakingCategory | import('../../src/shared/types').InterviewCategory;
    mode: 'speaking' | 'interview';
    title?: string;
  }) => {
    conversation: import('../../src/shared/types').ConversationRecord;
    openingMessage: import('../../src/shared/types').MessageRecord;
    tutor: import('../../src/shared/types').TutorResponse;
  };
  sendConversationTurn: (
    input: { conversationId: number; text: string; requestId?: string },
    onChunk?: (chunk: string) => void
  ) => Promise<import('../../src/shared/ipc-api').SendMessageResult>;
  exportLearningData: () => Record<string, unknown>;
  close: () => void;
}

function normalizeSentenceForCompare(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ');
}

export function createAppServices(options: {
  dbPath: string;
  userDataDir: string;
  workerScriptPath: string;
  credentialStore?: CredentialStore;
}): AppServices {
  const db = createSqliteConnection({ dbPath: options.dbPath });
  runMigrations(db);

  const credentialStore =
    options.credentialStore ?? new HybridCredentialStore(options.userDataDir);

  const userRepo = new UserRepository(db);
  const settingsRepo = new SettingsRepository(db, credentialStore);
  const conversationRepo = new ConversationRepository(db);
  const grammarRepo = new GrammarRepository(db);
  const vocabularyRepo = new VocabularyRepository(db);
  const pronunciationRepo = new PronunciationRepository(db);
  const progressRepo = new ProgressRepository(db);

  const ollamaProvider = new OllamaProvider(() => {
    const s = settingsRepo.getSettings();
    return {
      baseUrl: s.ollamaBaseUrl,
      model: s.ollamaModel,
    };
  });

  const cloudProvider = new CloudAIProvider(
    () => {
      const s = settingsRepo.getSettings();
      return {
        provider: s.cloudProvider,
        baseUrl: s.cloudBaseUrl,
        model: s.cloudModel,
        timeoutMs: s.cloudTimeoutMs,
        allowCloudAI: s.allowCloudAI,
      };
    },
    () => settingsRepo.getDecryptedCloudApiKey()
  );

  const aiManager = new AIManager({
    getSettings: () => settingsRepo.getSettings(),
    ollamaProvider,
    cloudProvider,
  });

  const whisperService = new WhisperService(
    () => settingsRepo.getSettings(),
    options.workerScriptPath
  );
  const cloudSpeechService = new CloudSpeechService(
    () => settingsRepo.getSettings(),
    () => settingsRepo.getDecryptedCloudSpeechKey(),
    () => settingsRepo.getDecryptedCloudApiKey()
  );
  const piperService = new PiperService(() => settingsRepo.getSettings());
  const speechManager = new SpeechManager(
    () => settingsRepo.getSettings(),
    options.userDataDir,
    whisperService,
    cloudSpeechService,
    piperService
  );

  const getDashboardSummary = (): DashboardSummary => {
    const user = userRepo.getDefaultUser();
    const todayKey = toLocalDateKey();
    const todayGoal = progressRepo.getOrCreateDailyGoal(
      user.id,
      user.dailyTargetMinutes,
      user.dailyWordTarget,
      todayKey
    );
    const streak = progressRepo.getStreak(user.id, todayKey);
    const vocabCounts = vocabularyRepo.getCounts(user.id);
    const overall = progressRepo.getOverallStats(user.id);
    const pronSummary = pronunciationRepo.getSummary(user.id);
    const weeklySeries = progressRepo.getDailySeries(user.id, 7);
    const recentMistakes = grammarRepo.listMistakes(user.id, 5);
    const recommendedExercise = grammarRepo.getRecommendedExercise(user.id);
    const activeConversation = conversationRepo.getActiveConversation(user.id);

    return {
      user,
      todayGoal,
      streak,
      stats: {
        todaySpeakingMinutes: todayGoal.completedMinutes,
        wordsLearned: vocabCounts.saved + vocabCounts.mastered,
        totalVocabulary: vocabCounts.total,
        grammarAccuracy: overall.grammarAccuracy,
        totalGrammarAttempts: overall.grammarAttempts,
        conversationSessions: conversationRepo.countAll(user.id),
        pronunciationSessions: pronSummary.count,
      },
      weeklyActivity: weeklySeries.map((d) => ({
        date: d.date,
        label: d.label,
        speakingMinutes: d.speakingMinutes,
        wordsLearned: d.wordsLearned,
        sentencesPracticed: d.sentencesPracticed,
      })),
      recentMistakes,
      recommendedExercise,
      activeConversation,
    };
  };

  const getAnalyticsReport = (rangeDays: 7 | 30): AnalyticsReport => {
    const user = userRepo.getDefaultUser();
    const series = progressRepo.getDailySeries(user.id, rangeDays);
    const overall = progressRepo.getOverallStats(user.id);
    const vocabCounts = vocabularyRepo.getCounts(user.id);
    const pronSummary = pronunciationRepo.getSummary(user.id);
    const conversations = conversationRepo.list(user.id);
    const mistakeBreakdown = grammarRepo.getMistakeBreakdown(user.id);

    const curriculum = buildAdaptiveCurriculum({
      level: user.level,
      conversations,
      grammarAttempts: overall.grammarAttempts,
      grammarAccuracy: overall.grammarAccuracy,
      vocabMasteredOrLearning: vocabCounts.learning + vocabCounts.mastered,
      pronunciationCount: pronSummary.count,
    });

    const recommendations: string[] = [];
    if (overall.totalSpeakingMinutes < 5) {
      recommendations.push(
        'Start a short 3-minute conversation in Daily Life or Self-Introduction to build speaking momentum.'
      );
    }
    if (mistakeBreakdown.length > 0) {
      recommendations.push(
        `Your top recurring grammar focus is "${mistakeBreakdown[0].category}". Practice targeted drills in Grammar Lab.`
      );
    }
    if (vocabCounts.saved < 5) {
      recommendations.push(
        'Save at least 5 everyday words in Vocabulary Builder and run one flashcard review.'
      );
    }
    if (pronSummary.count === 0) {
      recommendations.push(
        'Try one Pronunciation Coach drill to compare your spoken transcript with target phrasing.'
      );
    }
    if (recommendations.length === 0) {
      const nextWeek = curriculum.find((w) => w.isRecommendedNext);
      recommendations.push(
        nextWeek
          ? `Continue with ${nextWeek.title} to advance smoothly toward your next milestone.`
          : 'Great consistency! Challenge yourself with Interview Preparation or Advanced Grammar.'
      );
    }

    const totalRangeSpeaking = series.reduce((sum, item) => sum + item.speakingMinutes, 0);

    return {
      rangeDays,
      totalSpeakingMinutes: Number(totalRangeSpeaking.toFixed(1)),
      totalConversations: conversations.length,
      completedConversations: conversations.filter((c) => c.status === 'completed').length,
      averageGrammarAccuracy: overall.grammarAccuracy,
      vocabularyMastered: vocabCounts.mastered,
      vocabularyLearning: vocabCounts.learning,
      vocabularyTotal: vocabCounts.total,
      pronunciationAverageWordMatch: pronSummary.avgScore,
      pronunciationSessionsCount: pronSummary.count,
      dailySeries: series.map((d) => ({
        date: d.date,
        label: d.label,
        speakingMinutes: d.speakingMinutes,
        grammarAccuracy: d.grammarAccuracy,
        wordsLearned: d.wordsLearned,
        pronunciationScore: d.pronunciationScore,
      })),
      mistakeBreakdown,
      recommendations,
      curriculum,
    };
  };

  const getDependencyReport = async (): Promise<DependencyCheckReport> => {
    const settings = settingsRepo.getSettings();
    const [ollamaInfo, whisperAvail, piperAvail] = await Promise.all([
      ollamaProvider.listModels(),
      whisperService.checkAvailability(),
      piperService.checkAvailability(),
    ]);

    return {
      ollama: {
        installed: ollamaInfo.connected || ollamaInfo.version !== null,
        running: ollamaInfo.connected,
        version: ollamaInfo.version,
        modelsCount: ollamaInfo.models.length,
        recommendedModel: settings.ollamaModel || 'qwen2.5:3b',
        recommendedRamGb: 4,
        recommendedDiskGb: 2.0,
      },
      whisper: {
        available: whisperAvail.available,
        mode: whisperAvail.mode,
        detail: whisperAvail.detail,
        recommendedModel: settings.whisperModel || 'base.en',
        recommendedDiskMb: settings.whisperModel === 'tiny.en' ? 75 : 145,
      },
      piper: {
        available: piperAvail.available,
        mode: piperAvail.mode,
        voiceModelExists: piperAvail.voiceModelExists,
        detail: piperAvail.detail,
        recommendedDiskMb: 65,
      },
      credentialStore: {
        backend: credentialStore.backendName(),
        available: true,
      },
    };
  };

  const analyzeGrammarSentence = async (input: {
    sentence: string;
    difficulty?: DifficultyTier;
    topic?: string;
  }) => {
    const user = userRepo.getDefaultUser();
    const difficulty = input.difficulty ?? (user.level === 'A1' || user.level === 'A2' ? 'beginner' : 'intermediate');
    const prompt = buildGrammarAnalysisPrompt({
      sentence: input.sentence,
      difficulty,
      topic: input.topic,
    });

    const { content, meta } = await aiManager.completeWithFallback({
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: input.sentence },
      ],
      expectJson: true,
      temperature: 0.2,
      maxTokens: 650,
    });

    const parsed = parseGrammarCorrectionDetail(content, input.sentence);

    if (
      normalizeSentenceForCompare(parsed.data.correctedSentence) !==
      normalizeSentenceForCompare(input.sentence)
    ) {
      grammarRepo.recordMistake({
        userId: user.id,
        originalSentence: parsed.data.originalSentence,
        correctedSentence: parsed.data.correctedSentence,
        category: parsed.data.mistakeCategory,
        explanation: parsed.data.explanation,
        grammarRule: parsed.data.grammarRule,
      });
      progressRepo.recordActivity({
        userId: user.id,
        targetMinutes: user.dailyTargetMinutes,
        targetWords: user.dailyWordTarget,
        sentencesCorrectedDelta: 1,
      });
    }

    return {
      ...parsed.data,
      meta,
    };
  };

  const submitExerciseAttempt = (input: {
    exerciseId: number;
    userAnswer: string;
  }) => {
    const user = userRepo.getDefaultUser();
    const exercise = grammarRepo.getExerciseById(input.exerciseId);
    const isCorrect =
      normalizeSentenceForCompare(input.userAnswer) ===
      normalizeSentenceForCompare(exercise.expectedSentence);

    const feedback = isCorrect
      ? `Well done! "${exercise.expectedSentence}" follows the ${exercise.topic} rule accurately.`
      : `Good try! Compare your answer with: "${exercise.expectedSentence}". ${exercise.explanation}`;

    const attempt = grammarRepo.recordExerciseAttempt({
      userId: user.id,
      exerciseId: exercise.id,
      topic: exercise.topic,
      difficulty: exercise.difficulty,
      userAnswer: input.userAnswer,
      isCorrect,
      feedback,
    });

    if (!isCorrect) {
      grammarRepo.recordMistake({
        userId: user.id,
        originalSentence: input.userAnswer,
        correctedSentence: exercise.expectedSentence,
        category: exercise.topic,
        explanation: exercise.explanation,
        grammarRule: exercise.grammarRule,
      });
    }

    progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: user.dailyTargetMinutes,
      targetWords: user.dailyWordTarget,
      grammarAttemptDelta: 1,
      grammarCorrectDelta: isCorrect ? 1 : 0,
      sentencesCorrectedDelta: 1,
    });

    let examples: [string, string] = [exercise.expectedSentence, exercise.expectedSentence];
    try {
      const parsedEx = JSON.parse(exercise.examplesJson) as unknown;
      if (Array.isArray(parsedEx) && parsedEx.length >= 2) {
        examples = [String(parsedEx[0]), String(parsedEx[1])];
      }
    } catch {
      // Keep default tuple
    }

    return {
      isCorrect,
      attempt,
      correction: {
        originalSentence: exercise.incorrectSentence,
        correctedSentence: exercise.expectedSentence,
        mistakeCategory: exercise.topic,
        explanation: exercise.explanation,
        grammarRule: exercise.grammarRule,
        examples,
        practiceExercise: {
          prompt: exercise.prompt,
          hint: exercise.hint,
          expectedAnswer: exercise.expectedSentence,
        },
      },
    };
  };

  const startConversation = (input: {
    category: import('../../src/shared/types').SpeakingCategory | import('../../src/shared/types').InterviewCategory;
    mode: 'speaking' | 'interview';
    title?: string;
  }) => {
    const user = userRepo.getDefaultUser();
    const label = input.category
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    const title = input.title?.trim() || `${input.mode === 'interview' ? 'Interview' : 'Practice'}: ${label}`;
    const conversation = conversationRepo.create({
      userId: user.id,
      title,
      category: input.category,
      mode: input.mode,
      level: user.level,
    });

    const openingTutor = getStaticOpeningTurn(user.name, user.level, input.mode, input.category);
    const openingMessage = conversationRepo.addAssistantMessage({
      conversationId: conversation.id,
      tutor: openingTutor,
      providerUsed: 'tutor-opening',
    });

    return {
      conversation: conversationRepo.getById(conversation.id),
      openingMessage,
      tutor: openingTutor,
    };
  };

  const sendConversationTurn = async (
    input: { conversationId: number; text: string; requestId?: string },
    onChunk?: (chunk: string) => void
  ) => {
    const user = userRepo.getDefaultUser();
    const conversation = conversationRepo.getById(input.conversationId);
    const priorMessages = conversationRepo.getMessages(conversation.id, 18);
    const recurringMistakes = grammarRepo.getRecurringMistakeCategories(user.id, 4);

    const userMessage = conversationRepo.addUserMessage({
      conversationId: conversation.id,
      content: input.text,
    });

    const systemPrompt = buildTutorSystemPrompt({
      learnerName: user.name,
      level: user.level,
      mode: conversation.mode,
      category: conversation.category,
      recurringMistakes,
    });

    const chatMessages = [
      { role: 'system' as const, content: systemPrompt },
      ...priorMessages.map((m) => ({
        role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        content:
          m.role === 'assistant' && m.nextQuestion
            ? `${m.content} ${m.nextQuestion}`
            : m.content,
      })),
      { role: 'user' as const, content: input.text },
    ];

    const controller = input.requestId
      ? aiManager.registerRequest(input.requestId)
      : new AbortController();

    try {
      const { content, meta } = await aiManager.completeWithFallback({
        messages: chatMessages,
        expectJson: true,
        temperature: 0.45,
        maxTokens: 750,
        signal: controller.signal,
        onChunk,
      });

      const parsed = parseTutorResponse(content, input.text);
      const tutor = parsed.data;

      const assistantMessage = conversationRepo.addAssistantMessage({
        conversationId: conversation.id,
        tutor,
        providerUsed: `${meta.provider}:${meta.model}`,
      });

      let recordedMistakeCount = 0;
      for (const err of tutor.grammar_errors) {
        if (
          err.original.trim() &&
          err.correction.trim() &&
          err.original.trim().toLowerCase() !== err.correction.trim().toLowerCase()
        ) {
          grammarRepo.recordMistake({
            userId: user.id,
            conversationId: conversation.id,
            originalSentence: err.original,
            correctedSentence: err.correction,
            category: err.category || 'Speaking Grammar',
            explanation: err.explanation || 'Use natural spoken grammar.',
            grammarRule: err.explanation,
          });
          recordedMistakeCount += 1;
        }
      }

      let savedVocabularyCount = 0;
      for (const vocab of tutor.new_vocabulary) {
        if (vocab.word.trim() && vocab.meaning.trim()) {
          vocabularyRepo.saveWord({
            userId: user.id,
            word: vocab.word,
            meaning: vocab.meaning,
            exampleSentence: vocab.example || tutor.reply,
            category: conversation.category,
            difficulty: user.level === 'A1' || user.level === 'A2' ? 'beginner' : 'intermediate',
            saved: true,
          });
          savedVocabularyCount += 1;
        }
      }

      const hadGrammarCheck = tutor.grammar_errors.length === 0 ? 1 : 0;
      progressRepo.recordActivity({
        userId: user.id,
        targetMinutes: user.dailyTargetMinutes,
        targetWords: user.dailyWordTarget,
        grammarAttemptDelta: 1,
        grammarCorrectDelta: hadGrammarCheck,
        sentencesCorrectedDelta: recordedMistakeCount > 0 ? recordedMistakeCount : 1,
        wordsLearnedDelta: savedVocabularyCount,
        interviewQuestionsDelta: conversation.mode === 'interview' ? 1 : 0,
      });

      return {
        userMessage,
        assistantMessage,
        tutor,
        meta,
        savedVocabularyCount,
        recordedMistakeCount,
      };
    } finally {
      if (input.requestId) {
        aiManager.finishRequest(input.requestId);
      }
    }
  };

  const exportLearningData = () => {
    const user = userRepo.getDefaultUser();
    const settings = settingsRepo.getSettings();
    const conversations = conversationRepo.list(user.id);
    const messagesByConversation = conversations.map((c) => ({
      conversation: c,
      messages: conversationRepo.getMessages(c.id, 500),
    }));

    return {
      exportedAt: new Date().toISOString(),
      app: 'SpeakMate AI',
      user,
      settings: {
        ...settings,
        // Never export secrets
        cloudApiKeyMasked: undefined,
      },
      conversations: messagesByConversation,
      grammarMistakes: grammarRepo.listMistakes(user.id, 500),
      vocabulary: vocabularyRepo.list(user.id),
      pronunciationHistory: pronunciationRepo.getHistory(user.id, 200),
      analytics30Days: getAnalyticsReport(30),
    };
  };

  return {
    db,
    credentialStore,
    userRepo,
    settingsRepo,
    conversationRepo,
    grammarRepo,
    vocabularyRepo,
    pronunciationRepo,
    progressRepo,
    ollamaProvider,
    cloudProvider,
    aiManager,
    whisperService,
    cloudSpeechService,
    piperService,
    speechManager,
    getDashboardSummary,
    getAnalyticsReport,
    getDependencyReport,
    analyzeGrammarSentence,
    submitExerciseAttempt,
    startConversation,
    sendConversationTurn,
    exportLearningData,
    close: () => {
      db.close();
    },
  };
}

export function getPronunciationCatalog(difficulty?: DifficultyTier) {
  if (!difficulty) return PRONUNCIATION_PROMPTS;
  return PRONUNCIATION_PROMPTS.filter((p) => p.difficulty === difficulty);
}

export { buildDailyChallenges, comparePronunciationTranscript };
