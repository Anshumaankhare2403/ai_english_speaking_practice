import type { SpeakMateAPI } from '@/shared/ipc-api';

declare global {
  interface Window {
    speakmate?: SpeakMateAPI;
  }
}

export const speakmate: SpeakMateAPI = new Proxy({} as SpeakMateAPI, {
  get(_target, prop) {
    const bridge = typeof window !== 'undefined' ? window.speakmate : undefined;
    if (!bridge) {
      throw new Error(
        'SpeakMate desktop bridge (window.speakmate) is unavailable. Launch the app inside Electron.'
      );
    }
    return bridge[prop as keyof SpeakMateAPI];
  },
});
