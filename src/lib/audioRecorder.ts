/**
 * Browser Web Audio PCM WAV recorder with real-time AnalyserNode waveform access
 * and 16kHz mono PCM encoding for faster-whisper / Cloud STT compatibility.
 */
export function encodeWav16kMono(samples: Float32Array, sourceSampleRate: number): Uint8Array {
  const targetSampleRate = 16000;
  let mono = samples;

  if (sourceSampleRate !== targetSampleRate && sourceSampleRate > 0) {
    const ratio = sourceSampleRate / targetSampleRate;
    const targetLength = Math.max(1, Math.round(samples.length / ratio));
    const resampled = new Float32Array(targetLength);
    for (let i = 0; i < targetLength; i += 1) {
      const srcIdx = Math.min(samples.length - 1, Math.floor(i * ratio));
      resampled[i] = samples[srcIdx];
    }
    mono = resampled;
  }

  const dataByteLength = mono.length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < mono.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, mono[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export class MicrophoneRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private sampleRate = 48000;
  private recording = false;

  async start(options?: {
    deviceId?: string;
    onEnergy?: (rms: number) => void;
  }): Promise<AnalyserNode> {
    if (this.recording) {
      this.cleanup();
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone capture is not available in this environment.');
    }

    const constraints: MediaStreamConstraints = {
      audio:
        options?.deviceId && options.deviceId !== 'default'
          ? { deviceId: { exact: options.deviceId } }
          : true,
    };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Microphone access failed (${msg}). Please connect a microphone and allow access in Windows Privacy settings.`,
        { cause: err }
      );
    }

    this.audioCtx = new AudioContext();
    this.sampleRate = this.audioCtx.sampleRate || 48000;
    this.source = this.audioCtx.createMediaStreamSource(this.stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;

    this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
    this.chunks = [];
    this.recording = true;

    this.processor.onaudioprocess = (event) => {
      if (!this.recording) return;
      const input = event.inputBuffer.getChannelData(0);
      const copy = new Float32Array(input.length);
      copy.set(input);
      this.chunks.push(copy);

      if (options?.onEnergy) {
        let sum = 0;
        for (let i = 0; i < copy.length; i += 1) {
          sum += copy[i] * copy[i];
        }
        options.onEnergy(Math.sqrt(sum / copy.length));
      }
    };

    this.source.connect(this.analyser);
    this.analyser.connect(this.processor);
    this.processor.connect(this.audioCtx.destination);

    return this.analyser;
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  stop(): { wavBytes: Uint8Array; peakRms: number; durationSec: number } {
    this.recording = false;
    const totalLen = this.chunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    let peakSq = 0;

    for (const chunk of this.chunks) {
      merged.set(chunk, offset);
      for (let i = 0; i < chunk.length; i += 1) {
        const sq = chunk[i] * chunk[i];
        if (sq > peakSq) peakSq = sq;
      }
      offset += chunk.length;
    }

    const durationSec = this.sampleRate > 0 ? totalLen / this.sampleRate : 0;
    const wavBytes = encodeWav16kMono(merged, this.sampleRate);
    this.cleanup();

    return {
      wavBytes,
      peakRms: Math.sqrt(peakSq),
      durationSec,
    };
  }

  cleanup(): void {
    this.recording = false;
    try {
      this.processor?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.analyser?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.source?.disconnect();
    } catch {
      // ignore
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close();
    }
    this.processor = null;
    this.analyser = null;
    this.source = null;
    this.stream = null;
    this.audioCtx = null;
    this.chunks = [];
  }
}

export async function listAudioDevices(): Promise<{
  microphones: MediaDeviceInfo[];
  speakers: MediaDeviceInfo[];
}> {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return { microphones: [], speakers: [] };
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  return {
    microphones: devices.filter((d) => d.kind === 'audioinput'),
    speakers: devices.filter((d) => d.kind === 'audiooutput'),
  };
}
