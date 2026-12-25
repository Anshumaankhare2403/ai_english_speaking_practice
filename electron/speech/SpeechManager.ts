import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AppSettings } from '../../src/shared/types';
import type { SynthesizeSpeechResult, TranscribeAudioResult } from '../../src/shared/ipc-api';
import type { CloudSpeechService } from './CloudSpeechService';
import type { PiperService } from './PiperService';
import type { WhisperService } from './WhisperService';

export class SpeechManager {
  constructor(
    private readonly getSettings: () => AppSettings,
    private readonly userDataDir: string,
    private readonly whisperService: WhisperService,
    private readonly cloudSpeechService: CloudSpeechService,
    private readonly piperService: PiperService
  ) {}

  async transcribeWavBytes(
    wavBytes: Uint8Array,
    language = 'en'
  ): Promise<TranscribeAudioResult> {
    const settings = this.getSettings();
    const retain = settings.retainAudioRecordings;

    const targetDir = retain
      ? path.join(this.userDataDir, 'recordings')
      : path.join(os.tmpdir(), 'speakmate-audio');
    fs.mkdirSync(targetDir, { recursive: true });

    const wavPath = path.join(
      targetDir,
      `utt-${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 8)}.wav`
    );
    fs.writeFileSync(wavPath, Buffer.from(wavBytes));

    try {
      const whisperAvail = await this.whisperService.checkAvailability();
      if (whisperAvail.available) {
        const result = await this.whisperService.transcribe(wavPath, {
          model: settings.whisperModel,
          device: settings.whisperDevice,
          language,
        });
        return {
          ...result,
          retainedAudioPath: retain ? wavPath : undefined,
        };
      }

      // Never transmit microphone audio to cloud without explicit user consent
      if (settings.allowCloudSpeech && this.cloudSpeechService.isReady()) {
        const cloudResult = await this.cloudSpeechService.transcribe(wavPath, language);
        return {
          ...cloudResult,
          retainedAudioPath: retain ? wavPath : undefined,
        };
      }

      throw new Error(
        'Local faster-whisper is not configured yet, and Cloud Speech consent is off. Set up faster-whisper in AI Model Manager or type your message directly.'
      );
    } finally {
      if (!retain) {
        fs.rmSync(wavPath, { force: true });
      }
    }
  }

  async synthesizeSpeech(params: {
    text: string;
    speed?: number;
    voice?: string;
  }): Promise<SynthesizeSpeechResult> {
    const settings = this.getSettings();
    const avail = await this.piperService.checkAvailability();

    if (avail.available) {
      const wavBuffer = await this.piperService.synthesize(params.text, {
        speed: params.speed ?? settings.speechSpeed,
        voicePath: params.voice,
      });
      return {
        mode: 'piper',
        wavBase64: wavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        detail: avail.detail,
      };
    }

    return {
      mode: 'system-tts',
      detail: avail.detail,
    };
  }
}
