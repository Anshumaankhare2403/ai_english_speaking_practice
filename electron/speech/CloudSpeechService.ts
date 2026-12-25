import fs from 'node:fs';
import type { AppSettings } from '../../src/shared/types';
import type { STTResult } from './types';

export class CloudSpeechService {
  constructor(
    private readonly getSettings: () => AppSettings,
    private readonly getSpeechApiKey: () => string | null,
    private readonly getLlmApiKey: () => string | null
  ) {}

  isReady(): boolean {
    const cfg = this.getSettings();
    if (!cfg.allowCloudSpeech) return false;
    const key = this.getSpeechApiKey() ?? this.getLlmApiKey();
    return Boolean(key);
  }

  async transcribe(wavFilePath: string, language = 'en'): Promise<STTResult> {
    const cfg = this.getSettings();
    if (!cfg.allowCloudSpeech) {
      throw new Error(
        'Cloud speech transcription is disabled. Enable Cloud Speech consent in Settings to use cloud STT.'
      );
    }

    const key = this.getSpeechApiKey() ?? this.getLlmApiKey();
    if (!key) {
      throw new Error('No API key available for Cloud Speech transcription.');
    }

    const baseEndpoint = (cfg.cloudSpeechEndpoint || cfg.cloudBaseUrl || 'https://api.openai.com/v1').replace(
      /\/+$/,
      ''
    );
    const url = baseEndpoint.endsWith('/audio/transcriptions')
      ? baseEndpoint
      : `${baseEndpoint}/audio/transcriptions`;

    const wavBuffer = fs.readFileSync(wavFilePath);
    const formData = new FormData();
    formData.append('file', new Blob([wavBuffer], { type: 'audio/wav' }), 'recording.wav');
    formData.append('model', 'whisper-1');
    formData.append('language', language);
    formData.append('response_format', 'verbose_json');

    const start = Date.now();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
      },
      body: formData,
      signal: AbortSignal.timeout(cfg.cloudTimeoutMs || 30000),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Cloud STT error (${response.status}): ${errText || response.statusText}`);
    }

    const data = (await response.json()) as {
      text?: string;
      words?: Array<{ word: string; start: number; end: number }>;
    };

    return {
      text: (data.text ?? '').trim(),
      provider: 'cloud-stt',
      durationMs: Date.now() - start,
      words: data.words,
    };
  }
}
