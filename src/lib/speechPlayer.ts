import { speakmate } from './speakmateClient';

let activeAudio: HTMLAudioElement | null = null;

export function stopSpeakingPlayback(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakTutorText(params: {
  text: string;
  speed?: number;
  speakerDeviceId?: string;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<{ mode: 'piper' | 'system-tts' | 'silent' }> {
  stopSpeakingPlayback();
  const cleanText = params.text.trim();
  if (!cleanText) {
    params.onEnd?.();
    return { mode: 'silent' };
  }

  try {
    const result = await speakmate.speech.synthesize({
      text: cleanText,
      speed: params.speed,
    });

    if (result.mode === 'piper' && result.wavBase64) {
      const binary = atob(result.wavBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: result.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      activeAudio = audio;

      const sinkAudio = audio as HTMLAudioElement & {
        setSinkId?: (sinkId: string) => Promise<void>;
      };
      if (
        params.speakerDeviceId &&
        params.speakerDeviceId !== 'default' &&
        typeof sinkAudio.setSinkId === 'function'
      ) {
        try {
          await sinkAudio.setSinkId(params.speakerDeviceId);
        } catch {
          // Ignore unsupported output routing
        }
      }

      params.onStart?.();
      await new Promise<void>((resolve) => {
        audio.onended = () => {
          URL.revokeObjectURL(url);
          activeAudio = null;
          params.onEnd?.();
          resolve();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          activeAudio = null;
          params.onEnd?.();
          resolve();
        };
        void audio.play().catch(() => {
          URL.revokeObjectURL(url);
          activeAudio = null;
          params.onEnd?.();
          resolve();
        });
      });

      return { mode: 'piper' };
    }
  } catch {
    // Fall back to system speech synthesis below
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    params.onStart?.();
    await new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'en-US';
      utterance.rate = params.speed ?? 1.0;
      utterance.onend = () => {
        params.onEnd?.();
        resolve();
      };
      utterance.onerror = () => {
        params.onEnd?.();
        resolve();
      };
      window.speechSynthesis.speak(utterance);
    });
    return { mode: 'system-tts' };
  }

  params.onEnd?.();
  return { mode: 'silent' };
}
