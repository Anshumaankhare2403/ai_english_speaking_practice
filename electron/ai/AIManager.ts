import type {
  AIMode,
  AIResponseMeta,
  AIStatusReport,
  AppSettings,
} from '../../src/shared/types';
import type { TestAIConnectionResult } from '../../src/shared/ipc-api';
import type { AICompletionRequest, AIProvider } from './types';

export interface AIManagerDeps {
  getSettings: () => AppSettings;
  ollamaProvider: AIProvider & {
    listModels?: (signal?: AbortSignal) => Promise<{
      connected: boolean;
      models: Array<{ name: string; sizeBytes: number; modifiedAt: string }>;
      version: string | null;
      error?: string;
    }>;
  };
  cloudProvider: AIProvider;
}

export class AIManager {
  private readonly activeRequests = new Map<string, AbortController>();

  constructor(private readonly deps: AIManagerDeps) {}

  registerRequest(requestId: string): AbortController {
    this.cancelRequest(requestId);
    const controller = new AbortController();
    this.activeRequests.set(requestId, controller);
    return controller;
  }

  finishRequest(requestId: string): void {
    this.activeRequests.delete(requestId);
  }

  cancelRequest(requestId: string): boolean {
    const controller = this.activeRequests.get(requestId);
    if (!controller) return false;
    controller.abort();
    this.activeRequests.delete(requestId);
    return true;
  }

  async getStatusReport(): Promise<AIStatusReport> {
    const settings = this.deps.getSettings();
    const ollamaInfo = this.deps.ollamaProvider.listModels
      ? await this.deps.ollamaProvider.listModels()
      : {
          connected: (await this.deps.ollamaProvider.checkHealth()).available,
          models: [],
          version: null,
        };

    const selectedModelInstalled = ollamaInfo.models.some(
      (m) =>
        m.name === settings.ollamaModel ||
        m.name.startsWith(`${settings.ollamaModel}:`)
    );

    const cloudConfigured = settings.hasCloudApiKey && Boolean(settings.cloudBaseUrl);
    const cloudReady = cloudConfigured && settings.allowCloudAI;
    const localReady = ollamaInfo.connected && selectedModelInstalled;

    let activeProviderPreview: 'ollama' | 'cloud' | 'none';
    if (settings.aiMode === 'offline') {
      activeProviderPreview = localReady ? 'ollama' : 'none';
    } else if (settings.aiMode === 'online') {
      activeProviderPreview = cloudReady ? 'cloud' : 'none';
    } else {
      if (settings.preferLocalInAuto) {
        activeProviderPreview = localReady ? 'ollama' : cloudReady ? 'cloud' : 'none';
      } else {
        activeProviderPreview = cloudReady ? 'cloud' : localReady ? 'ollama' : 'none';
      }
    }

    return {
      mode: settings.aiMode,
      ollamaConnected: ollamaInfo.connected,
      ollamaBaseUrl: settings.ollamaBaseUrl,
      ollamaModels: ollamaInfo.models,
      selectedOllamaModel: settings.ollamaModel,
      selectedModelInstalled,
      cloudConfigured,
      cloudAllowed: settings.allowCloudAI,
      activeProviderPreview,
      ollamaError: ollamaInfo.error,
    };
  }

  async selectProviderOrder(modeOverride?: AIMode): Promise<{
    primary: AIProvider | null;
    fallback: AIProvider | null;
    mode: AIMode;
  }> {
    const settings = this.deps.getSettings();
    const mode = modeOverride ?? settings.aiMode;

    if (mode === 'offline') {
      return {
        primary: this.deps.ollamaProvider,
        fallback: null,
        mode,
      };
    }

    if (mode === 'online') {
      return {
        primary: this.deps.cloudProvider,
        fallback: null,
        mode,
      };
    }

    const [localHealth, cloudHealth] = await Promise.all([
      this.deps.ollamaProvider.checkHealth(),
      this.deps.cloudProvider.checkHealth(),
    ]);

    if (settings.preferLocalInAuto) {
      if (localHealth.available) {
        return {
          primary: this.deps.ollamaProvider,
          fallback: cloudHealth.available ? this.deps.cloudProvider : null,
          mode,
        };
      }
      if (cloudHealth.available) {
        return {
          primary: this.deps.cloudProvider,
          fallback: null,
          mode,
        };
      }
    } else {
      if (cloudHealth.available) {
        return {
          primary: this.deps.cloudProvider,
          fallback: localHealth.available ? this.deps.ollamaProvider : null,
          mode,
        };
      }
      if (localHealth.available) {
        return {
          primary: this.deps.ollamaProvider,
          fallback: null,
          mode,
        };
      }
    }

    return {
      primary: null,
      fallback: null,
      mode,
    };
  }

  async completeWithFallback(
    request: AICompletionRequest,
    modeOverride?: AIMode
  ): Promise<{ content: string; meta: AIResponseMeta }> {
    const { primary, fallback, mode } = await this.selectProviderOrder(modeOverride);

    if (!primary) {
      throw new Error(
        mode === 'auto'
          ? 'No AI provider is ready. Start Ollama with a local model (such as qwen2.5:3b) or configure and allow a Cloud AI provider in AI Model Manager.'
          : 'Selected AI provider is unavailable.'
      );
    }

    try {
      const result = await primary.complete(request);
      return {
        content: result.content,
        meta: {
          provider: result.provider,
          model: result.model,
          latencyMs: result.latencyMs,
          usedFallback: false,
        },
      };
    } catch (primaryErr) {
      if (request.signal?.aborted) {
        throw primaryErr;
      }
      if (fallback) {
        const primaryMsg =
          primaryErr instanceof Error ? primaryErr.message : 'Primary provider failed';
        const fallbackResult = await fallback.complete(request);
        return {
          content: fallbackResult.content,
          meta: {
            provider: fallbackResult.provider,
            model: fallbackResult.model,
            latencyMs: fallbackResult.latencyMs,
            usedFallback: true,
            warning: `Primary AI (${primary.name}) failed (${primaryMsg}); fell back to ${fallback.name}.`,
          },
        };
      }
      throw primaryErr;
    }
  }

  async testActiveConnection(): Promise<TestAIConnectionResult> {
    const settings = this.deps.getSettings();
    try {
      const { meta } = await this.completeWithFallback({
        messages: [
          {
            role: 'system',
            content: 'Reply ONLY with JSON: {"ok": true, "greeting": "SpeakMate connected"}',
          },
          { role: 'user', content: 'ping' },
        ],
        expectJson: true,
        maxTokens: 512,
        temperature: 0,
      });

      return {
        success: true,
        provider: meta.provider,
        model: meta.model,
        latencyMs: meta.latencyMs,
        message: meta.usedFallback
          ? `Connected via fallback (${meta.provider}: ${meta.model}) in ${meta.latencyMs} ms. ${meta.warning ?? ''}`
          : `Connected cleanly to ${meta.provider} (${meta.model}) in ${meta.latencyMs} ms.`,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Connection test failed';
      return {
        success: false,
        provider: 'none',
        model: settings.aiMode === 'online' ? settings.cloudModel : settings.ollamaModel,
        latencyMs: 0,
        message,
      };
    }
  }
}
