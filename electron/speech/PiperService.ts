import { spawn, execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AppSettings } from '../../src/shared/types';
import type { TTSAvailability, TTSProvider } from './types';

const execFileAsync = promisify(execFile);

export class PiperService implements TTSProvider {
  constructor(private readonly getSettings: () => AppSettings) {}

  private resolvePiperExe(): string | null {
    const configured = this.getSettings().piperPath.trim();
    if (configured && fs.existsSync(configured)) {
      return configured;
    }

    const defaultExe = path.join(
      process.env.LOCALAPPDATA || '',
      'SpeakMateAI',
      'piper',
      'piper.exe'
    );
    if (defaultExe && fs.existsSync(defaultExe)) {
      return defaultExe;
    }
    return null;
  }

  private resolveVoiceModelPath(overrideVoice?: string): string | null {
    const candidate = overrideVoice?.trim() || this.getSettings().piperModelPath.trim();
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
    const voiceName = this.getSettings().preferredVoice || 'en_US-lessac-medium';
    const defaultModel = path.join(
      process.env.LOCALAPPDATA || '',
      'SpeakMateAI',
      'voices',
      `${voiceName}.onnx`
    );
    if (defaultModel && fs.existsSync(defaultModel)) {
      return defaultModel;
    }
    return null;
  }

  async checkAvailability(): Promise<TTSAvailability> {
    const exe = this.resolvePiperExe();
    const model = this.resolveVoiceModelPath();

    if (exe && model) {
      return {
        available: true,
        mode: 'standalone-exe',
        voiceModelExists: true,
        detail: `Piper TTS ready (${path.basename(model)})`,
      };
    }

    // Check Python piper-tts module
    try {
      await execFileAsync('python', ['-m', 'piper', '--help'], {
        timeout: 4000,
        windowsHide: true,
      });
      if (model) {
        return {
          available: true,
          mode: 'python-module',
          voiceModelExists: true,
          detail: `Piper Python module ready (${path.basename(model)})`,
        };
      }
      return {
        available: false,
        mode: 'system-fallback',
        voiceModelExists: false,
        detail: 'Piper Python module installed, waiting for .onnx voice model path.',
      };
    } catch {
      return {
        available: false,
        mode: 'system-fallback',
        voiceModelExists: Boolean(model),
        detail:
          'Piper TTS binary/voice not configured yet — using built-in Windows offline speech synthesis fallback.',
      };
    }
  }

  async synthesize(
    text: string,
    options: { speed?: number; voicePath?: string }
  ): Promise<Buffer> {
    const exe = this.resolvePiperExe();
    const model = this.resolveVoiceModelPath(options.voicePath);
    if (!model) {
      throw new Error('Piper voice model (.onnx) not found.');
    }

    const tempOut = path.join(
      os.tmpdir(),
      `speakmate-piper-${crypto.randomUUID()}.wav`
    );

    const speed = Math.max(0.6, Math.min(1.6, options.speed ?? 1.0));
    const lengthScale = (1 / speed).toFixed(2);

    try {
      if (exe) {
        await this.runPiperProcess(exe, [
          '--model',
          model,
          '--output_file',
          tempOut,
          '--length_scale',
          lengthScale,
        ], text);
      } else {
        await this.runPiperProcess('python', [
          '-m',
          'piper',
          '--model',
          model,
          '--output_file',
          tempOut,
          '--length_scale',
          lengthScale,
        ], text);
      }

      return fs.readFileSync(tempOut);
    } finally {
      fs.rmSync(tempOut, { force: true });
    }
  }

  private runPiperProcess(cmd: string, args: string[], inputText: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(cmd, args, {
        windowsHide: true,
        shell: false,
      });

      let stderr = '';
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });
      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Piper exited with code ${code}: ${stderr}`));
        }
      });

      child.stdin.write(inputText + '\n');
      child.stdin.end();
    });
  }
}
