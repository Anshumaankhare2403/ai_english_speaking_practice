export interface TranscriptionWord {
  word: string;
  start: number;
  end: number;
  probability?: number;
}

export interface STTResult {
  text: string;
  provider: 'faster-whisper' | 'cloud-stt';
  durationMs: number;
  words?: TranscriptionWord[];
}

export interface STTAvailability {
  available: boolean;
  mode: 'python-module' | 'standalone-exe' | 'missing';
  detail: string;
}

export interface STTProvider {
  checkAvailability(): Promise<STTAvailability>;
  transcribe(
    wavFilePath: string,
    options: { model: string; device: 'cpu' | 'cuda'; language?: string }
  ): Promise<STTResult>;
}

export interface TTSAvailability {
  available: boolean;
  mode: 'standalone-exe' | 'python-module' | 'system-fallback';
  voiceModelExists: boolean;
  detail: string;
}

export interface TTSProvider {
  checkAvailability(): Promise<TTSAvailability>;
  synthesize(
    text: string,
    options: { speed?: number; voicePath?: string }
  ): Promise<Buffer>;
}
