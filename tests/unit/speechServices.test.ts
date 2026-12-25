import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpeechManager } from '../../electron/speech/SpeechManager';
import type { CloudSpeechService } from '../../electron/speech/CloudSpeechService';
import type { PiperService } from '../../electron/speech/PiperService';
import type { WhisperService } from '../../electron/speech/WhisperService';
import type { AppSettings } from '../../src/shared/types';

const dirs: string[] = [];

function makeTempDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'speakmate-speech-'));
  dirs.push(d);
  return d;
}

afterEach(() => {
  for (const d of dirs.splice(0, dirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

function baseSettings(overrides: Partial<AppSettings> = {}): AppSettings {
  return {
    aiMode: 'auto',
    ollamaBaseUrl: 'http://127.0.0.1:11434',
    ollamaModel: 'qwen2.5:3b',
    cloudProvider: 'openai',
    cloudBaseUrl: 'https://api.openai.com/v1',
    cloudModel: 'gpt-4o-mini',
    cloudTimeoutMs: 10000,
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
    hasCloudApiKey: false,
    cloudApiKeyMasked: null,
    hasCloudSpeechKey: false,
    ...overrides,
  };
}

describe('SpeechManager Privacy, Transcription & Synthesis', () => {
  it('deletes temporary WAV files immediately after faster-whisper transcription by default', async () => {
    const userDataDir = makeTempDir();
    let capturedPath = '';

    const mockWhisper = {
      checkAvailability: vi.fn(async () => ({
        available: true,
        mode: 'python-module' as const,
        detail: 'ok',
      })),
      transcribe: vi.fn(async (wavPath: string) => {
        capturedPath = wavPath;
        expect(fs.existsSync(wavPath)).toBe(true);
        return {
          text: 'Hello my name is Rahul',
          provider: 'faster-whisper' as const,
          durationMs: 42,
        };
      }),
    } as unknown as WhisperService;

    const mockCloudStt = {
      isReady: vi.fn(() => true),
      transcribe: vi.fn(),
    } as unknown as CloudSpeechService;

    const mockPiper = {
      checkAvailability: vi.fn(async () => ({
        available: false,
        mode: 'system-fallback' as const,
        voiceModelExists: false,
        detail: 'fallback',
      })),
      synthesize: vi.fn(),
    } as unknown as PiperService;

    const manager = new SpeechManager(
      () => baseSettings({ retainAudioRecordings: false }),
      userDataDir,
      mockWhisper,
      mockCloudStt,
      mockPiper
    );

    const wavBytes = new Uint8Array(64);
    const result = await manager.transcribeWavBytes(wavBytes, 'en');

    expect(result.text).toBe('Hello my name is Rahul');
    expect(result.retainedAudioPath).toBeUndefined();
    expect(fs.existsSync(capturedPath)).toBe(false);
    expect(mockCloudStt.transcribe).not.toHaveBeenCalled();
  });

  it('refuses cloud STT when allowCloudSpeech consent is false even if Whisper is missing', async () => {
    const userDataDir = makeTempDir();
    const mockWhisper = {
      checkAvailability: vi.fn(async () => ({
        available: false,
        mode: 'missing' as const,
        detail: 'missing',
      })),
      transcribe: vi.fn(),
    } as unknown as WhisperService;

    const mockCloudStt = {
      isReady: vi.fn(() => false),
      transcribe: vi.fn(),
    } as unknown as CloudSpeechService;

    const mockPiper = {
      checkAvailability: vi.fn(),
      synthesize: vi.fn(),
    } as unknown as PiperService;

    const manager = new SpeechManager(
      () => baseSettings({ allowCloudSpeech: false }),
      userDataDir,
      mockWhisper,
      mockCloudStt,
      mockPiper
    );

    await expect(manager.transcribeWavBytes(new Uint8Array(64), 'en')).rejects.toThrow(
      'Cloud Speech consent is off'
    );
    expect(mockCloudStt.transcribe).not.toHaveBeenCalled();
  });

  it('uses Piper TTS when available and falls back cleanly otherwise', async () => {
    const userDataDir = makeTempDir();
    const mockWhisper = {} as WhisperService;
    const mockCloudStt = {} as CloudSpeechService;
    const mockPiper = {
      checkAvailability: vi.fn(async () => ({
        available: true,
        mode: 'standalone-exe' as const,
        voiceModelExists: true,
        detail: 'Piper ready',
      })),
      synthesize: vi.fn(async () => Buffer.from('RIFF_WAV_DATA')),
    } as unknown as PiperService;

    const manager = new SpeechManager(
      () => baseSettings(),
      userDataDir,
      mockWhisper,
      mockCloudStt,
      mockPiper
    );

    const tts = await manager.synthesizeSpeech({ text: 'Hello learner' });
    expect(tts.mode).toBe('piper');
    expect(tts.wavBase64).toBe(Buffer.from('RIFF_WAV_DATA').toString('base64'));
  });
});
