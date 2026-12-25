import { contextBridge, ipcRenderer } from 'electron';
import type { SpeakMateAPI } from '../src/shared/ipc-api';
import { IPC_CHANNELS } from './ipc/channels';

const api: SpeakMateAPI = {
  app: {
    getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION),
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_STATUS),
  },
  user: {
    getProfile: () => ipcRenderer.invoke(IPC_CHANNELS.USER_GET_PROFILE),
    updateProfile: (input) => ipcRenderer.invoke(IPC_CHANNELS.USER_UPDATE_PROFILE, input),
  },
  dashboard: {
    getSummary: () => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_GET_SUMMARY),
    getDailyChallenges: () => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_GET_DAILY_CHALLENGES),
    getAnalytics: (rangeDays) => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_GET_ANALYTICS, rangeDays),
  },
  conversations: {
    list: (mode) => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_LIST, mode),
    getMessages: (conversationId) =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_GET_MESSAGES, conversationId),
    start: (input) => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_START, input),
    sendMessage: (input) => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_SEND_MESSAGE, input),
    cancelRequest: (requestId) =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_CANCEL_REQUEST, requestId),
    pause: (conversationId) => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_PAUSE, conversationId),
    resume: (conversationId) =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_RESUME, conversationId),
    end: (input) => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATIONS_END, input),
  },
  grammar: {
    getExercises: (filters) => ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR_GET_EXERCISES, filters),
    getMistakes: () => ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR_GET_MISTAKES),
    markMistakeMastered: (mistakeId, mastered) =>
      ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR_MARK_MISTAKE_MASTERED, { mistakeId, mastered }),
    analyzeSentence: (input) => ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR_ANALYZE_SENTENCE, input),
    submitExerciseAttempt: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR_SUBMIT_EXERCISE, input),
  },
  vocabulary: {
    list: (filters) => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_LIST, filters),
    saveWord: (input) => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_SAVE, input),
    toggleSaved: (id, saved) =>
      ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_TOGGLE_SAVED, { id, saved }),
    reviewWord: (input) => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_REVIEW, input),
  },
  pronunciation: {
    getPrompts: (difficulty) =>
      ipcRenderer.invoke(IPC_CHANNELS.PRONUNCIATION_GET_PROMPTS, difficulty),
    evaluateRecording: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.PRONUNCIATION_EVALUATE_RECORDING, input),
    evaluateTranscript: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.PRONUNCIATION_EVALUATE_TRANSCRIPT, input),
    getHistory: () => ipcRenderer.invoke(IPC_CHANNELS.PRONUNCIATION_GET_HISTORY),
  },
  speech: {
    transcribe: (input) => ipcRenderer.invoke(IPC_CHANNELS.SPEECH_TRANSCRIBE, input),
    synthesize: (input) => ipcRenderer.invoke(IPC_CHANNELS.SPEECH_SYNTHESIZE, input),
  },
  ai: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.AI_GET_STATUS),
    checkDependencies: () => ipcRenderer.invoke(IPC_CHANNELS.AI_CHECK_DEPENDENCIES),
    testConnection: () => ipcRenderer.invoke(IPC_CHANNELS.AI_TEST_CONNECTION),
    pullOllamaModel: (modelName) =>
      ipcRenderer.invoke(IPC_CHANNELS.AI_PULL_OLLAMA_MODEL, modelName),
    onPullProgress: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        payload: { model: string; status: string; completed?: number; total?: number }
      ) => callback(payload);
      ipcRenderer.on(IPC_CHANNELS.AI_PULL_PROGRESS, listener);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.AI_PULL_PROGRESS, listener);
      };
    },
    onStreamChunk: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        payload: { requestId: string; chunk: string; done: boolean }
      ) => callback(payload);
      ipcRenderer.on(IPC_CHANNELS.AI_STREAM_CHUNK, listener);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.AI_STREAM_CHUNK, listener);
      };
    },
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, input),
    saveApiKey: (input) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_API_KEY, input),
    deleteApiKey: (kind) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_DELETE_API_KEY, kind),
    exportData: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_EXPORT_DATA),
    clearLearningHistory: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_CLEAR_HISTORY),
    resetSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_RESET),
  },
};

contextBridge.exposeInMainWorld('speakmate', api);
