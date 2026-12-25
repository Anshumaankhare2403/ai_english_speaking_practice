import { z } from 'zod';

export const englishLevelSchema = z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
export const difficultyTierSchema = z.enum(['beginner', 'intermediate', 'advanced']);
export const aiModeSchema = z.enum(['offline', 'online', 'auto']);
export const cloudProviderSchema = z.enum([
  'openai',
  'groq',
  'gemini',
  'openrouter',
  'anthropic',
  'custom',
]);

export const speakingCategorySchema = z.enum([
  'daily-life',
  'self-introduction',
  'college-life',
  'shopping',
  'travel',
  'friends-family',
  'technology',
  'workplace',
  'job-interviews',
  'group-discussions',
]);

export const interviewCategorySchema = z.enum([
  'hr',
  'self-introduction',
  'technical',
  'behavioral',
  'communication',
  'group-discussion',
  'presentation',
]);

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    level: englishLevelSchema.optional(),
    learningGoal: z.string().trim().min(1).max(200).optional(),
    dailyTargetMinutes: z.number().int().min(5).max(180).optional(),
    dailyWordTarget: z.number().int().min(1).max(50).optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .strict();

export const analyticsRangeSchema = z.union([z.literal(7), z.literal(30)]);

export const conversationModeOptionalSchema = z.enum(['speaking', 'interview']).optional();

export const startConversationSchema = z
  .object({
    category: z.union([speakingCategorySchema, interviewCategorySchema]),
    mode: z.enum(['speaking', 'interview']),
    title: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    conversationId: z.number().int().positive(),
    text: z.string().trim().min(1).max(4000),
    requestId: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const endConversationSchema = z
  .object({
    conversationId: z.number().int().positive(),
    durationSeconds: z.number().int().min(0).max(86400),
  })
  .strict();

export const positiveIdSchema = z.number().int().positive();
export const requestIdSchema = z.string().trim().min(1).max(120);

export const grammarFilterSchema = z
  .object({
    difficulty: difficultyTierSchema.optional(),
    topic: z.string().trim().max(80).optional(),
  })
  .strict()
  .optional();

export const markMistakeMasteredSchema = z
  .object({
    mistakeId: positiveIdSchema,
    mastered: z.boolean(),
  })
  .strict();

export const analyzeSentenceSchema = z
  .object({
    sentence: z.string().trim().min(2).max(1000),
    difficulty: difficultyTierSchema.optional(),
    topic: z.string().trim().max(80).optional(),
  })
  .strict();

export const submitExerciseAttemptSchema = z
  .object({
    exerciseId: positiveIdSchema,
    userAnswer: z.string().trim().min(1).max(1000),
  })
  .strict();

export const vocabularyFilterSchema = z
  .object({
    search: z.string().max(120).optional(),
    status: z.enum(['new', 'learning', 'mastered', 'all']).optional(),
    difficulty: z.union([difficultyTierSchema, z.literal('all')]).optional(),
    savedOnly: z.boolean().optional(),
    dueOnly: z.boolean().optional(),
  })
  .strict()
  .optional();

export const saveVocabularySchema = z
  .object({
    word: z.string().trim().min(1).max(80),
    meaning: z.string().trim().min(1).max(500),
    synonyms: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
    antonyms: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
    exampleSentence: z.string().trim().min(1).max(500),
    phonetic: z.string().trim().max(120).optional(),
    category: z.string().trim().max(80).optional(),
    difficulty: difficultyTierSchema.optional(),
  })
  .strict();

export const toggleSavedVocabSchema = z
  .object({
    id: positiveIdSchema,
    saved: z.boolean(),
  })
  .strict();

export const reviewVocabularySchema = z
  .object({
    id: positiveIdSchema,
    quality: z.union([z.literal(0), z.literal(2), z.literal(4), z.literal(5)]),
  })
  .strict();

const wavBytesSchema = z
  .custom<Uint8Array>((val) => val instanceof Uint8Array || Buffer.isBuffer(val), {
    message: 'Expected Uint8Array audio payload',
  })
  .refine((val) => val.byteLength >= 44 && val.byteLength <= 25 * 1024 * 1024, {
    message: 'WAV audio size must be between 44 bytes and 25 MB',
  });

export const evaluatePronunciationRecordingSchema = z
  .object({
    targetText: z.string().trim().min(1).max(400),
    phoneticGuide: z.string().trim().max(200),
    difficulty: difficultyTierSchema,
    wavBytes: wavBytesSchema,
  })
  .strict();

export const evaluatePronunciationTranscriptSchema = z
  .object({
    targetText: z.string().trim().min(1).max(400),
    recognizedText: z.string().trim().max(400),
    phoneticGuide: z.string().trim().max(200),
    difficulty: difficultyTierSchema,
  })
  .strict();

export const transcribeAudioSchema = z
  .object({
    wavBytes: wavBytesSchema,
    language: z.string().trim().max(16).optional(),
  })
  .strict();

export const synthesizeSpeechSchema = z
  .object({
    text: z.string().trim().min(1).max(4000),
    speed: z.number().min(0.6).max(1.6).optional(),
    voice: z.string().trim().max(200).optional(),
  })
  .strict();

export const pullOllamaModelSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9._:/-]+$/, 'Invalid Ollama model name');

export const updateSettingsSchema = z
  .object({
    aiMode: aiModeSchema.optional(),
    ollamaBaseUrl: z.string().url().max(250).optional(),
    ollamaModel: z.string().trim().min(1).max(120).optional(),
    cloudProvider: cloudProviderSchema.optional(),
    cloudBaseUrl: z.string().url().max(300).optional(),
    cloudModel: z.string().trim().min(1).max(120).optional(),
    cloudTimeoutMs: z.number().int().min(2000).max(120000).optional(),
    allowCloudAI: z.boolean().optional(),
    allowCloudSpeech: z.boolean().optional(),
    cloudSpeechEndpoint: z.union([z.string().url().max(300), z.literal('')]).optional(),
    whisperPath: z.string().trim().max(400).optional(),
    whisperModel: z.enum(['tiny.en', 'base.en', 'small.en']).optional(),
    whisperDevice: z.enum(['cpu', 'cuda']).optional(),
    piperPath: z.string().trim().max(400).optional(),
    piperModelPath: z.string().trim().max(400).optional(),
    preferredVoice: z.string().trim().max(200).optional(),
    speechSpeed: z.number().min(0.75).max(1.4).optional(),
    theme: z.enum(['dark', 'light']).optional(),
    microphoneDeviceId: z.string().max(200).optional(),
    speakerDeviceId: z.string().max(200).optional(),
    preferLocalInAuto: z.boolean().optional(),
    retainAudioRecordings: z.boolean().optional(),
    handsFreeAutoSend: z.boolean().optional(),
  })
  .strict();

export const saveApiKeySchema = z
  .object({
    kind: z.enum(['cloud-llm', 'cloud-speech']),
    apiKey: z.string().trim().min(6).max(500),
  })
  .strict();

export const deleteApiKeySchema = z.enum(['cloud-llm', 'cloud-speech']);
