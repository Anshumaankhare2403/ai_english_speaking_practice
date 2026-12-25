import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs';
import {
  buildDailyChallenges,
  comparePronunciationTranscript,
  getPronunciationCatalog,
  type AppServices,
} from '../services/createAppServices';
import { IPC_CHANNELS } from './channels';
import {
  analyticsRangeSchema,
  analyzeSentenceSchema,
  conversationModeOptionalSchema,
  deleteApiKeySchema,
  difficultyTierSchema,
  endConversationSchema,
  evaluatePronunciationRecordingSchema,
  evaluatePronunciationTranscriptSchema,
  grammarFilterSchema,
  markMistakeMasteredSchema,
  positiveIdSchema,
  pullOllamaModelSchema,
  requestIdSchema,
  reviewVocabularySchema,
  saveApiKeySchema,
  saveVocabularySchema,
  sendMessageSchema,
  startConversationSchema,
  submitExerciseAttemptSchema,
  synthesizeSpeechSchema,
  toggleSavedVocabSchema,
  transcribeAudioSchema,
  updateProfileSchema,
  updateSettingsSchema,
  vocabularyFilterSchema,
} from './schemas';

export function registerIpcHandlers(services: AppServices, getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle(IPC_CHANNELS.APP_GET_VERSION, () => app.getVersion());
  ipcMain.handle(IPC_CHANNELS.APP_GET_STATUS, () => ({
    ready: true,
    platform: process.platform,
  }));

  ipcMain.handle(IPC_CHANNELS.USER_GET_PROFILE, () => {
    return services.userRepo.getDefaultUser();
  });

  ipcMain.handle(IPC_CHANNELS.USER_UPDATE_PROFILE, (_event, raw) => {
    const input = updateProfileSchema.parse(raw);
    return services.userRepo.updateDefaultUser(input);
  });

  ipcMain.handle(IPC_CHANNELS.DASHBOARD_GET_SUMMARY, () => {
    return services.getDashboardSummary();
  });

  ipcMain.handle(IPC_CHANNELS.DASHBOARD_GET_DAILY_CHALLENGES, () => {
    const user = services.userRepo.getDefaultUser();
    const todayGoal = services.progressRepo.getOrCreateDailyGoal(
      user.id,
      user.dailyTargetMinutes,
      user.dailyWordTarget
    );
    const conversations = services.conversationRepo.list(user.id);
    return buildDailyChallenges({
      todayGoal,
      todayConversations: conversations,
    });
  });

  ipcMain.handle(IPC_CHANNELS.DASHBOARD_GET_ANALYTICS, (_event, raw) => {
    const rangeDays = analyticsRangeSchema.parse(raw);
    return services.getAnalyticsReport(rangeDays);
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_LIST, (_event, raw) => {
    const mode = conversationModeOptionalSchema.parse(raw);
    const user = services.userRepo.getDefaultUser();
    return services.conversationRepo.list(user.id, mode);
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_GET_MESSAGES, (_event, raw) => {
    const conversationId = positiveIdSchema.parse(raw);
    return services.conversationRepo.getMessages(conversationId);
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_START, (_event, raw) => {
    const input = startConversationSchema.parse(raw);
    return services.startConversation(input);
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_SEND_MESSAGE, async (_event, raw) => {
    const input = sendMessageSchema.parse(raw);
    const win = getMainWindow();
    const result = await services.sendConversationTurn(input, (chunk) => {
      if (win && !win.isDestroyed() && input.requestId) {
        win.webContents.send(IPC_CHANNELS.AI_STREAM_CHUNK, {
          requestId: input.requestId,
          chunk,
          done: false,
        });
      }
    });
    if (win && !win.isDestroyed() && input.requestId) {
      win.webContents.send(IPC_CHANNELS.AI_STREAM_CHUNK, {
        requestId: input.requestId,
        chunk: '',
        done: true,
      });
    }
    return result;
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_CANCEL_REQUEST, (_event, raw) => {
    const requestId = requestIdSchema.parse(raw);
    return { cancelled: services.aiManager.cancelRequest(requestId) };
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_PAUSE, (_event, raw) => {
    const conversationId = positiveIdSchema.parse(raw);
    return services.conversationRepo.updateStatus(conversationId, 'paused');
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_RESUME, (_event, raw) => {
    const conversationId = positiveIdSchema.parse(raw);
    return services.conversationRepo.updateStatus(conversationId, 'active');
  });

  ipcMain.handle(IPC_CHANNELS.CONVERSATIONS_END, (_event, raw) => {
    const input = endConversationSchema.parse(raw);
    const updated = services.conversationRepo.updateStatus(
      input.conversationId,
      'completed',
      input.durationSeconds
    );
    const user = services.userRepo.getDefaultUser();
    services.progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: user.dailyTargetMinutes,
      targetWords: user.dailyWordTarget,
      speakingSecondsDelta: input.durationSeconds,
      conversationsCompletedDelta: 1,
    });
    return updated;
  });

  ipcMain.handle(IPC_CHANNELS.GRAMMAR_GET_EXERCISES, (_event, raw) => {
    const filters = grammarFilterSchema.parse(raw);
    return services.grammarRepo.getExercises(filters);
  });

  ipcMain.handle(IPC_CHANNELS.GRAMMAR_GET_MISTAKES, () => {
    const user = services.userRepo.getDefaultUser();
    return services.grammarRepo.listMistakes(user.id);
  });

  ipcMain.handle(IPC_CHANNELS.GRAMMAR_MARK_MISTAKE_MASTERED, (_event, raw) => {
    const input = markMistakeMasteredSchema.parse(raw);
    return services.grammarRepo.markMistakeMastered(input.mistakeId, input.mastered);
  });

  ipcMain.handle(IPC_CHANNELS.GRAMMAR_ANALYZE_SENTENCE, async (_event, raw) => {
    const input = analyzeSentenceSchema.parse(raw);
    return services.analyzeGrammarSentence(input);
  });

  ipcMain.handle(IPC_CHANNELS.GRAMMAR_SUBMIT_EXERCISE, (_event, raw) => {
    const input = submitExerciseAttemptSchema.parse(raw);
    return services.submitExerciseAttempt(input);
  });

  ipcMain.handle(IPC_CHANNELS.VOCABULARY_LIST, (_event, raw) => {
    const filters = vocabularyFilterSchema.parse(raw);
    const user = services.userRepo.getDefaultUser();
    return services.vocabularyRepo.list(user.id, filters);
  });

  ipcMain.handle(IPC_CHANNELS.VOCABULARY_SAVE, (_event, raw) => {
    const input = saveVocabularySchema.parse(raw);
    const user = services.userRepo.getDefaultUser();
    const item = services.vocabularyRepo.saveWord({
      userId: user.id,
      ...input,
      saved: true,
    });
    services.progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: user.dailyTargetMinutes,
      targetWords: user.dailyWordTarget,
      wordsLearnedDelta: 1,
    });
    return item;
  });

  ipcMain.handle(IPC_CHANNELS.VOCABULARY_TOGGLE_SAVED, (_event, raw) => {
    const input = toggleSavedVocabSchema.parse(raw);
    return services.vocabularyRepo.toggleSaved(input.id, input.saved);
  });

  ipcMain.handle(IPC_CHANNELS.VOCABULARY_REVIEW, (_event, raw) => {
    const input = reviewVocabularySchema.parse(raw);
    const updated = services.vocabularyRepo.reviewWord(input.id, input.quality);
    const user = services.userRepo.getDefaultUser();
    services.progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: user.dailyTargetMinutes,
      targetWords: user.dailyWordTarget,
      wordsLearnedDelta: input.quality >= 4 ? 1 : 0,
    });
    return updated;
  });

  ipcMain.handle(IPC_CHANNELS.PRONUNCIATION_GET_PROMPTS, (_event, raw) => {
    const difficulty = raw === undefined ? undefined : difficultyTierSchema.parse(raw);
    return getPronunciationCatalog(difficulty);
  });

  ipcMain.handle(IPC_CHANNELS.PRONUNCIATION_EVALUATE_RECORDING, async (_event, raw) => {
    const input = evaluatePronunciationRecordingSchema.parse(raw);
    const stt = await services.speechManager.transcribeWavBytes(input.wavBytes, 'en');
    const comparison = comparePronunciationTranscript({
      targetText: input.targetText,
      recognizedText: stt.text,
      phoneticGuide: input.phoneticGuide,
    });
    const user = services.userRepo.getDefaultUser();
    const session = services.pronunciationRepo.recordSession({
      userId: user.id,
      targetText: input.targetText,
      recognizedText: stt.text,
      wordMatchScore: comparison.wordMatchScore,
      missingWords: comparison.missingWords,
      substitutedWords: comparison.substitutedWords,
      phoneticTip: comparison.coachingNote,
      difficulty: input.difficulty,
    });
    services.progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: user.dailyTargetMinutes,
      targetWords: user.dailyWordTarget,
      pronunciationSessionScore: comparison.wordMatchScore,
    });
    return { comparison, session };
  });

  ipcMain.handle(IPC_CHANNELS.PRONUNCIATION_EVALUATE_TRANSCRIPT, (_event, raw) => {
    const input = evaluatePronunciationTranscriptSchema.parse(raw);
    const comparison = comparePronunciationTranscript({
      targetText: input.targetText,
      recognizedText: input.recognizedText,
      phoneticGuide: input.phoneticGuide,
    });
    const user = services.userRepo.getDefaultUser();
    const session = services.pronunciationRepo.recordSession({
      userId: user.id,
      targetText: input.targetText,
      recognizedText: input.recognizedText,
      wordMatchScore: comparison.wordMatchScore,
      missingWords: comparison.missingWords,
      substitutedWords: comparison.substitutedWords,
      phoneticTip: comparison.coachingNote,
      difficulty: input.difficulty,
    });
    services.progressRepo.recordActivity({
      userId: user.id,
      targetMinutes: user.dailyTargetMinutes,
      targetWords: user.dailyWordTarget,
      pronunciationSessionScore: comparison.wordMatchScore,
    });
    return { comparison, session };
  });

  ipcMain.handle(IPC_CHANNELS.PRONUNCIATION_GET_HISTORY, () => {
    const user = services.userRepo.getDefaultUser();
    return services.pronunciationRepo.getHistory(user.id);
  });

  ipcMain.handle(IPC_CHANNELS.SPEECH_TRANSCRIBE, async (_event, raw) => {
    const input = transcribeAudioSchema.parse(raw);
    return services.speechManager.transcribeWavBytes(input.wavBytes, input.language ?? 'en');
  });

  ipcMain.handle(IPC_CHANNELS.SPEECH_SYNTHESIZE, async (_event, raw) => {
    const input = synthesizeSpeechSchema.parse(raw);
    return services.speechManager.synthesizeSpeech(input);
  });

  ipcMain.handle(IPC_CHANNELS.AI_GET_STATUS, async () => {
    return services.aiManager.getStatusReport();
  });

  ipcMain.handle(IPC_CHANNELS.AI_CHECK_DEPENDENCIES, async () => {
    return services.getDependencyReport();
  });

  ipcMain.handle(IPC_CHANNELS.AI_TEST_CONNECTION, async () => {
    return services.aiManager.testActiveConnection();
  });

  ipcMain.handle(IPC_CHANNELS.AI_PULL_OLLAMA_MODEL, async (_event, raw) => {
    const modelName = pullOllamaModelSchema.parse(raw);
    const win = getMainWindow();
    return services.ollamaProvider.pullModel(modelName, (progress) => {
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.AI_PULL_PROGRESS, progress);
      }
    });
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => {
    return services.settingsRepo.getSettings();
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_UPDATE, (_event, raw) => {
    const input = updateSettingsSchema.parse(raw);
    return services.settingsRepo.updateSettings(input);
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE_API_KEY, (_event, raw) => {
    const input = saveApiKeySchema.parse(raw);
    return services.settingsRepo.saveApiKey(input.kind, input.apiKey);
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_DELETE_API_KEY, (_event, raw) => {
    const kind = deleteApiKeySchema.parse(raw);
    return services.settingsRepo.deleteApiKey(kind);
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_EXPORT_DATA, async () => {
    const win = getMainWindow();
    const saveResult = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Export SpeakMate AI Learning Data',
      defaultPath: `speakmate-ai-export-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Data', extensions: ['json'] }],
    });

    if (saveResult.canceled || !saveResult.filePath) {
      return { canceled: true };
    }

    const payload = services.exportLearningData();
    fs.writeFileSync(saveResult.filePath, JSON.stringify(payload, null, 2), 'utf8');
    return { canceled: false, filePath: saveResult.filePath };
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_CLEAR_HISTORY, () => {
    const user = services.userRepo.getDefaultUser();
    services.progressRepo.clearAllUserLearningHistory(user.id);
    return { cleared: true };
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_RESET, () => {
    return services.settingsRepo.resetSettings();
  });
}
