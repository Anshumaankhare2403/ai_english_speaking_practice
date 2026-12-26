import type Database from 'better-sqlite3';
import type { AppSettings, CloudProviderPreset } from '../../../src/shared/types';
import type { UpdateSettingsInput } from '../../../src/shared/ipc-api';
import type { CredentialStore } from '../../security/credentialStore';

export const DEFAULT_APP_SETTINGS: Omit<
  AppSettings,
  'hasCloudApiKey' | 'cloudApiKeyMasked' | 'hasCloudSpeechKey'
> = {
  aiMode: 'auto',
  ollamaBaseUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'qwen2.5:3b',
  cloudProvider: 'gemini',
  cloudBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  cloudModel: 'gemini-2.5-flash',
  cloudTimeoutMs: 25000,
  allowCloudAI: false,
  allowCloudSpeech: false,
  cloudSpeechEndpoint: '',
  whisperPath: '',
  whisperModel: 'base.en',
  whisperDevice: 'cpu',
  piperPath: '',
  piperModelPath: '',
  preferredVoice: 'en_US-lessac-medium',
  speechSpeed: 1.0,
  theme: 'dark',
  microphoneDeviceId: 'default',
  speakerDeviceId: 'default',
  preferLocalInAuto: true,
  retainAudioRecordings: false,
  handsFreeAutoSend: false,
};

export const CLOUD_PROVIDER_DEFAULTS: Record<
  CloudProviderPreset,
  { baseUrl: string; defaultModel: string }
> = {
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
  },
  openai: { baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini' },
  groq: { baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.1-8b-instant' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'qwen/qwen-2.5-7b-instruct' },
  anthropic: { baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-3-5-haiku-latest' },
  custom: { baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini' },
};

const SETTINGS_KEY = 'app_settings';

export class SettingsRepository {
  constructor(
    private readonly db: Database.Database,
    private readonly credentialStore: CredentialStore
  ) {}

  getSettings(): AppSettings {
    const row = this.db
      .prepare('SELECT value_json FROM settings WHERE key = ?')
      .get(SETTINGS_KEY) as { value_json: string } | undefined;

    let stored: Partial<typeof DEFAULT_APP_SETTINGS> = {};
    if (row?.value_json) {
      try {
        stored = JSON.parse(row.value_json) as Partial<typeof DEFAULT_APP_SETTINGS>;
      } catch {
        stored = {};
      }
    }

    const merged = {
      ...DEFAULT_APP_SETTINGS,
      ...stored,
    };

    const cloudApiKey = this.credentialStore.getSecret('cloud-llm-api-key');
    const cloudSpeechKey = this.credentialStore.getSecret('cloud-speech-api-key');

    return {
      ...merged,
      hasCloudApiKey: Boolean(cloudApiKey),
      cloudApiKeyMasked: this.credentialStore.maskSecret(cloudApiKey),
      hasCloudSpeechKey: Boolean(cloudSpeechKey),
    };
  }

  updateSettings(patch: UpdateSettingsInput): AppSettings {
    const current = this.getSettings();
    const updated = {
      aiMode: patch.aiMode ?? current.aiMode,
      ollamaBaseUrl: patch.ollamaBaseUrl ?? current.ollamaBaseUrl,
      ollamaModel: patch.ollamaModel ?? current.ollamaModel,
      cloudProvider: patch.cloudProvider ?? current.cloudProvider,
      cloudBaseUrl: patch.cloudBaseUrl ?? current.cloudBaseUrl,
      cloudModel: patch.cloudModel ?? current.cloudModel,
      cloudTimeoutMs: patch.cloudTimeoutMs ?? current.cloudTimeoutMs,
      allowCloudAI: patch.allowCloudAI ?? current.allowCloudAI,
      allowCloudSpeech: patch.allowCloudSpeech ?? current.allowCloudSpeech,
      cloudSpeechEndpoint: patch.cloudSpeechEndpoint ?? current.cloudSpeechEndpoint,
      whisperPath: patch.whisperPath ?? current.whisperPath,
      whisperModel: patch.whisperModel ?? current.whisperModel,
      whisperDevice: patch.whisperDevice ?? current.whisperDevice,
      piperPath: patch.piperPath ?? current.piperPath,
      piperModelPath: patch.piperModelPath ?? current.piperModelPath,
      preferredVoice: patch.preferredVoice ?? current.preferredVoice,
      speechSpeed: patch.speechSpeed ?? current.speechSpeed,
      theme: patch.theme ?? current.theme,
      microphoneDeviceId: patch.microphoneDeviceId ?? current.microphoneDeviceId,
      speakerDeviceId: patch.speakerDeviceId ?? current.speakerDeviceId,
      preferLocalInAuto: patch.preferLocalInAuto ?? current.preferLocalInAuto,
      retainAudioRecordings: patch.retainAudioRecordings ?? current.retainAudioRecordings,
      handsFreeAutoSend: patch.handsFreeAutoSend ?? current.handsFreeAutoSend,
    };

    this.db
      .prepare(
        `INSERT INTO settings (key, value_json, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
      )
      .run(SETTINGS_KEY, JSON.stringify(updated));

    return this.getSettings();
  }

  resetSettings(): AppSettings {
    this.db
      .prepare(
        `INSERT INTO settings (key, value_json, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
      )
      .run(SETTINGS_KEY, JSON.stringify(DEFAULT_APP_SETTINGS));
    return this.getSettings();
  }

  saveApiKey(kind: 'cloud-llm' | 'cloud-speech', apiKey: string): AppSettings {
    const credKey = kind === 'cloud-llm' ? 'cloud-llm-api-key' : 'cloud-speech-api-key';
    this.credentialStore.setSecret(credKey, apiKey);
    return this.getSettings();
  }

  deleteApiKey(kind: 'cloud-llm' | 'cloud-speech'): AppSettings {
    const credKey = kind === 'cloud-llm' ? 'cloud-llm-api-key' : 'cloud-speech-api-key';
    this.credentialStore.deleteSecret(credKey);
    return this.getSettings();
  }

  getDecryptedCloudApiKey(): string | null {
    return this.credentialStore.getSecret('cloud-llm-api-key');
  }

  getDecryptedCloudSpeechKey(): string | null {
    return this.credentialStore.getSecret('cloud-speech-api-key');
  }
}
