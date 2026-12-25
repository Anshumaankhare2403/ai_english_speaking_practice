import { describe, expect, it, vi } from 'vitest';
import { AIManager } from '../../electron/ai/AIManager';
import type { AIProvider } from '../../electron/ai/types';
import type { AppSettings } from '../../src/shared/types';

function makeSettings(overrides: Partial<AppSettings> = {}): AppSettings {
  return {
    aiMode: 'auto',
    ollamaBaseUrl: 'http://127.0.0.1:11434',
    ollamaModel: 'qwen2.5:3b',
    cloudProvider: 'openai',
    cloudBaseUrl: 'https://api.openai.com/v1',
    cloudModel: 'gpt-4o-mini',
    cloudTimeoutMs: 10000,
    allowCloudAI: true,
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
    hasCloudApiKey: true,
    cloudApiKeyMasked: 'sk-••••1234',
    hasCloudSpeechKey: false,
    ...overrides,
  };
}

function makeMockProvider(
  kind: 'ollama' | 'cloud',
  options: {
    healthy: boolean;
    reply?: string;
    failComplete?: boolean;
  }
): AIProvider {
  return {
    kind,
    name: kind === 'ollama' ? 'Ollama Local LLM' : 'Cloud AI Provider',
    getModelName: () => (kind === 'ollama' ? 'qwen2.5:3b' : 'gpt-4o-mini'),
    checkHealth: vi.fn(async () => ({
      available: options.healthy,
      detail: options.healthy ? 'ok' : 'down',
    })),
    complete: vi.fn(async () => {
      if (options.failComplete) {
        throw new Error(`${kind} network failure`);
      }
      return {
        content: options.reply ?? `{"reply":"from ${kind}"}`,
        provider: kind,
        model: kind === 'ollama' ? 'qwen2.5:3b' : 'gpt-4o-mini',
        latencyMs: 12,
      };
    }),
  };
}

describe('AIManager Hybrid Selection & Fallback', () => {
  it('selects only Ollama in offline mode', async () => {
    const ollama = makeMockProvider('ollama', { healthy: true });
    const cloud = makeMockProvider('cloud', { healthy: true });
    const manager = new AIManager({
      getSettings: () => makeSettings({ aiMode: 'offline' }),
      ollamaProvider: ollama,
      cloudProvider: cloud,
    });

    const result = await manager.completeWithFallback({
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(result.meta.provider).toBe('ollama');
    expect(result.meta.usedFallback).toBe(false);
    expect(cloud.complete).not.toHaveBeenCalled();
  });

  it('selects only Cloud in online mode and throws on cloud failure', async () => {
    const ollama = makeMockProvider('ollama', { healthy: true });
    const cloud = makeMockProvider('cloud', { healthy: true, failComplete: true });
    const manager = new AIManager({
      getSettings: () => makeSettings({ aiMode: 'online' }),
      ollamaProvider: ollama,
      cloudProvider: cloud,
    });

    await expect(
      manager.completeWithFallback({
        messages: [{ role: 'user', content: 'Hello' }],
      })
    ).rejects.toThrow('cloud network failure');
    expect(ollama.complete).not.toHaveBeenCalled();
  });

  it('falls back to Cloud in auto mode when Ollama completion fails and cloud is healthy', async () => {
    const ollama = makeMockProvider('ollama', { healthy: true, failComplete: true });
    const cloud = makeMockProvider('cloud', { healthy: true });
    const manager = new AIManager({
      getSettings: () => makeSettings({ aiMode: 'auto', preferLocalInAuto: true }),
      ollamaProvider: ollama,
      cloudProvider: cloud,
    });

    const result = await manager.completeWithFallback({
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(result.meta.provider).toBe('cloud');
    expect(result.meta.usedFallback).toBe(true);
    expect(result.meta.warning).toContain('fell back');
  });

  it('falls back to Ollama in auto mode when Cloud is preferred but fails', async () => {
    const ollama = makeMockProvider('ollama', { healthy: true });
    const cloud = makeMockProvider('cloud', { healthy: true, failComplete: true });
    const manager = new AIManager({
      getSettings: () => makeSettings({ aiMode: 'auto', preferLocalInAuto: false }),
      ollamaProvider: ollama,
      cloudProvider: cloud,
    });

    const result = await manager.completeWithFallback({
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(result.meta.provider).toBe('ollama');
    expect(result.meta.usedFallback).toBe(true);
  });

  it('throws clear setup error when neither local nor cloud is available in auto mode', async () => {
    const ollama = makeMockProvider('ollama', { healthy: false });
    const cloud = makeMockProvider('cloud', { healthy: false });
    const manager = new AIManager({
      getSettings: () => makeSettings({ aiMode: 'auto', allowCloudAI: false }),
      ollamaProvider: ollama,
      cloudProvider: cloud,
    });

    await expect(
      manager.completeWithFallback({
        messages: [{ role: 'user', content: 'Hello' }],
      })
    ).rejects.toThrow('No AI provider is ready');
  });

  it('cancels active registered request via AbortController', () => {
    const manager = new AIManager({
      getSettings: () => makeSettings(),
      ollamaProvider: makeMockProvider('ollama', { healthy: true }),
      cloudProvider: makeMockProvider('cloud', { healthy: true }),
    });

    const controller = manager.registerRequest('req-123');
    expect(controller.signal.aborted).toBe(false);
    const cancelled = manager.cancelRequest('req-123');
    expect(cancelled).toBe(true);
    expect(controller.signal.aborted).toBe(true);
  });
});
