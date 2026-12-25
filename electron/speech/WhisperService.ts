import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AppSettings } from '../../src/shared/types';
import type { STTAvailability, STTProvider, STTResult, TranscriptionWord } from './types';

const execFileAsync = promisify(execFile);

export class WhisperService implements STTProvider {
  constructor(
    private readonly getSettings: () => AppSettings,
    private readonly workerScriptPath: string
  ) {}

  private resolveStandaloneExe(): string | null {
    const configured = this.getSettings().whisperPath.trim();
    if (configured && configured.toLowerCase().endsWith('.exe') && fs.existsSync(configured)) {
      return configured;
    }
    const localDefault = path.join(
      process.env.LOCALAPPDATA || '',
      'SpeakMateAI',
      'whisper',
      'faster-whisper-xxl.exe'
    );
    if (localDefault && fs.existsSync(localDefault)) {
      return localDefault;
    }
    return null;
  }

  private resolvePythonCommand(): string {
    const configured = this.getSettings().whisperPath.trim();
    if (configured && !configured.toLowerCase().endsWith('.exe') && fs.existsSync(configured)) {
      return configured;
    }
    if (configured && configured.toLowerCase().includes('python') && fs.existsSync(configured)) {
      return configured;
    }
    return 'python';
  }

  async checkAvailability(): Promise<STTAvailability> {
    const exePath = this.resolveStandaloneExe();
    if (exePath) {
      return {
        available: true,
        mode: 'standalone-exe',
        detail: `Using standalone executable at ${exePath}`,
      };
    }

    const pythonCmd = this.resolvePythonCommand();
    try {
      await execFileAsync(
        pythonCmd,
        ['-c', 'import faster_whisper; print(faster_whisper.__version__)'],
        { timeout: 6000, windowsHide: true }
      );
      return {
        available: true,
        mode: 'python-module',
        detail: `Local faster-whisper Python module ready (${pythonCmd})`,
      };
    } catch {
      return {
        available: false,
        mode: 'missing',
        detail:
          'faster-whisper is not installed yet. Install via "pip install faster-whisper" or configure a standalone binary in Model Manager.',
      };
    }
  }

  async transcribe(
    wavFilePath: string,
    options: { model: string; device: 'cpu' | 'cuda'; language?: string }
  ): Promise<STTResult> {
    const start = Date.now();
    const exePath = this.resolveStandaloneExe();

    if (exePath) {
      const outDir = path.dirname(wavFilePath);
      const baseName = path.basename(wavFilePath, path.extname(wavFilePath));
      const args = [
        wavFilePath,
        '--model',
        options.model,
        '--language',
        options.language ?? 'en',
        '--output_format',
        'json',
        '--output_dir',
        outDir,
      ];
      await execFileAsync(exePath, args, { timeout: 90000, windowsHide: true });
      const jsonOut = path.join(outDir, `${baseName}.json`);
      let text = '';
      if (fs.existsSync(jsonOut)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(jsonOut, 'utf8')) as {
            text?: string;
            segments?: Array<{ text?: string }>;
          };
          text =
            parsed.text?.trim() ||
            (parsed.segments ?? [])
              .map((s) => s.text?.trim() ?? '')
              .filter(Boolean)
              .join(' ');
        } finally {
          fs.rmSync(jsonOut, { force: true });
        }
      }
      return {
        text,
        provider: 'faster-whisper',
        durationMs: Date.now() - start,
      };
    }

    const pythonCmd = this.resolvePythonCommand();
    const { stdout } = await execFileAsync(
      pythonCmd,
      [
        this.workerScriptPath,
        '--audio',
        wavFilePath,
        '--model',
        options.model,
        '--device',
        options.device,
        '--language',
        options.language ?? 'en',
      ],
      { timeout: 120000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }
    );

    const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
    const lastLine = lines[lines.length - 1] ?? '{}';
    const parsed = JSON.parse(lastLine) as {
      text?: string;
      words?: TranscriptionWord[];
    };

    return {
      text: (parsed.text ?? '').trim(),
      provider: 'faster-whisper',
      durationMs: Date.now() - start,
      words: parsed.words,
    };
  }
}
