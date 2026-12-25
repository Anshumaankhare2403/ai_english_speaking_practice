import type { OllamaModelInfo } from '../../src/shared/types';
import type {
  AICompletionRequest,
  AICompletionResult,
  AIProvider,
  AIProviderHealth,
} from './types';

export interface OllamaProviderConfig {
  baseUrl: string;
  model: string;
  timeoutMs?: number;
}

export class OllamaProvider implements AIProvider {
  readonly kind = 'ollama' as const;
  readonly name = 'Ollama Local LLM';

  constructor(private readonly getConfig: () => OllamaProviderConfig) {}

  getModelName(): string {
    return this.getConfig().model;
  }

  private normalizeBaseUrl(): string {
    return this.getConfig().baseUrl.replace(/\/+$/, '');
  }

  async listModels(signal?: AbortSignal): Promise<{
    connected: boolean;
    models: OllamaModelInfo[];
    version: string | null;
    error?: string;
  }> {
    const baseUrl = this.normalizeBaseUrl();
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), 3000);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutController.signal])
      : timeoutController.signal;

    try {
      const tagsResp = await fetch(`${baseUrl}/api/tags`, {
        method: 'GET',
        signal: combinedSignal,
      });

      if (!tagsResp.ok) {
        return {
          connected: false,
          models: [],
          version: null,
          error: `Ollama responded with HTTP ${tagsResp.status}`,
        };
      }

      const tagsJson = (await tagsResp.json()) as {
        models?: Array<{ name: string; size?: number; modified_at?: string }>;
      };

      let version: string | null = null;
      try {
        const verResp = await fetch(`${baseUrl}/api/version`, {
          method: 'GET',
          signal: AbortSignal.timeout(1500),
        });
        if (verResp.ok) {
          const verJson = (await verResp.json()) as { version?: string };
          version = verJson.version ?? null;
        }
      } catch {
        // Version endpoint optional
      }

      const models: OllamaModelInfo[] = (tagsJson.models ?? []).map((m) => ({
        name: m.name,
        sizeBytes: m.size ?? 0,
        modifiedAt: m.modified_at ?? '',
      }));

      return {
        connected: true,
        models,
        version,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to reach Ollama server';
      return {
        connected: false,
        models: [],
        version: null,
        error: message,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async checkHealth(signal?: AbortSignal): Promise<AIProviderHealth> {
    const info = await this.listModels(signal);
    if (!info.connected) {
      return {
        available: false,
        detail: info.error ?? 'Ollama is not running',
      };
    }
    const targetModel = this.getModelName();
    const installedNames = info.models.map((m) => m.name);
    const hasExactOrPrefix = installedNames.some(
      (name) => name === targetModel || name.startsWith(`${targetModel}:`)
    );
    return {
      available: hasExactOrPrefix,
      detail: hasExactOrPrefix
        ? `Connected to Ollama (${targetModel} ready)`
        : `Ollama is running, but model "${targetModel}" is not pulled yet`,
      models: installedNames,
    };
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResult> {
    const cfg = this.getConfig();
    const baseUrl = this.normalizeBaseUrl();
    const start = Date.now();
    const timeoutMs = cfg.timeoutMs ?? 180000;
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);
    const combinedSignal = request.signal
      ? AbortSignal.any([request.signal, timeoutController.signal])
      : timeoutController.signal;

    const useStream = Boolean(request.onChunk);

    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: combinedSignal,
        body: JSON.stringify({
          model: cfg.model,
          messages: request.messages,
          stream: useStream,
          format: request.expectJson ? 'json' : undefined,
          keep_alive: '15m',
          options: {
            temperature: request.temperature ?? 0.4,
            num_predict: request.maxTokens ?? 450,
            num_ctx: 2048,
          },
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`Ollama error (${response.status}): ${errBody || response.statusText}`);
      }

      if (!useStream) {
        const payload = (await response.json()) as {
          message?: { content?: string };
          response?: string;
        };
        const content = payload.message?.content ?? payload.response ?? '';
        return {
          content,
          provider: 'ollama',
          model: cfg.model,
          latencyMs: Date.now() - start,
        };
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Ollama streaming response body missing');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const chunk = JSON.parse(trimmed) as {
              message?: { content?: string };
              done?: boolean;
            };
            const token = chunk.message?.content ?? '';
            if (token) {
              fullText += token;
              request.onChunk?.(token);
            }
          } catch {
            // Skip malformed NDJSON fragments
          }
        }
      }

      return {
        content: fullText,
        provider: 'ollama',
        model: cfg.model,
        latencyMs: Date.now() - start,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async pullModel(
    modelName: string,
    onProgress: (info: {
      model: string;
      status: string;
      completed?: number;
      total?: number;
    }) => void,
    signal?: AbortSignal
  ): Promise<{ started: boolean; status: string }> {
    const baseUrl = this.normalizeBaseUrl();
    const response = await fetch(`${baseUrl}/api/pull`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ model: modelName, stream: true }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Failed to pull model ${modelName}: ${body || response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      return { started: true, status: 'Pull requested' };
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let lastStatus = 'downloading';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const obj = JSON.parse(trimmed) as {
            status?: string;
            completed?: number;
            total?: number;
            error?: string;
          };
          if (obj.error) {
            throw new Error(obj.error);
          }
          if (obj.status) {
            lastStatus = obj.status;
            onProgress({
              model: modelName,
              status: obj.status,
              completed: obj.completed,
              total: obj.total,
            });
          }
        } catch (err) {
          if (err instanceof Error && !err.message.includes('JSON')) {
            throw err;
          }
        }
      }
    }

    return { started: true, status: lastStatus };
  }
}
