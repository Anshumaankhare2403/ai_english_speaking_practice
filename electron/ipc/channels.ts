export const IPC_CHANNELS = {
  APP_GET_VERSION: 'app:get-version',
  APP_GET_STATUS: 'app:get-status',

  USER_GET_PROFILE: 'user:get-profile',
  USER_UPDATE_PROFILE: 'user:update-profile',

  DASHBOARD_GET_SUMMARY: 'dashboard:get-summary',
  DASHBOARD_GET_DAILY_CHALLENGES: 'dashboard:get-daily-challenges',
  DASHBOARD_GET_ANALYTICS: 'dashboard:get-analytics',

  CONVERSATIONS_LIST: 'conversations:list',
  CONVERSATIONS_GET_MESSAGES: 'conversations:get-messages',
  CONVERSATIONS_START: 'conversations:start',
  CONVERSATIONS_SEND_MESSAGE: 'conversations:send-message',
  CONVERSATIONS_CANCEL_REQUEST: 'conversations:cancel-request',
  CONVERSATIONS_PAUSE: 'conversations:pause',
  CONVERSATIONS_RESUME: 'conversations:resume',
  CONVERSATIONS_END: 'conversations:end',

  GRAMMAR_GET_EXERCISES: 'grammar:get-exercises',
  GRAMMAR_GET_MISTAKES: 'grammar:get-mistakes',
  GRAMMAR_MARK_MISTAKE_MASTERED: 'grammar:mark-mistake-mastered',
  GRAMMAR_ANALYZE_SENTENCE: 'grammar:analyze-sentence',
  GRAMMAR_SUBMIT_EXERCISE: 'grammar:submit-exercise',

  VOCABULARY_LIST: 'vocabulary:list',
  VOCABULARY_SAVE: 'vocabulary:save',
  VOCABULARY_TOGGLE_SAVED: 'vocabulary:toggle-saved',
  VOCABULARY_REVIEW: 'vocabulary:review',

  PRONUNCIATION_GET_PROMPTS: 'pronunciation:get-prompts',
  PRONUNCIATION_EVALUATE_RECORDING: 'pronunciation:evaluate-recording',
  PRONUNCIATION_EVALUATE_TRANSCRIPT: 'pronunciation:evaluate-transcript',
  PRONUNCIATION_GET_HISTORY: 'pronunciation:get-history',

  SPEECH_TRANSCRIBE: 'speech:transcribe',
  SPEECH_SYNTHESIZE: 'speech:synthesize',

  AI_GET_STATUS: 'ai:get-status',
  AI_CHECK_DEPENDENCIES: 'ai:check-dependencies',
  AI_TEST_CONNECTION: 'ai:test-connection',
  AI_PULL_OLLAMA_MODEL: 'ai:pull-ollama-model',
  AI_PULL_PROGRESS: 'ai:pull-progress',
  AI_STREAM_CHUNK: 'ai:stream-chunk',

  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  SETTINGS_SAVE_API_KEY: 'settings:save-api-key',
  SETTINGS_DELETE_API_KEY: 'settings:delete-api-key',
  SETTINGS_EXPORT_DATA: 'settings:export-data',
  SETTINGS_CLEAR_HISTORY: 'settings:clear-history',
  SETTINGS_RESET: 'settings:reset',
} as const;
