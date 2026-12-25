import type { CloudProviderPreset } from '../../src/shared/types';
import type {
  AICompletionRequest,
  AICompletionResult,
  AIProvider,
  AIProviderHealth,
} from './types';

export interface CloudProviderConfig {
  provider: CloudProviderPreset;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  allowCloudAI: boolean;
}

export class CloudAIProvider implements AIProvider {
  readonly kind = 'cloud' as const;
  readonly name = 'Cloud AI Provider';

  constructor(
    private readonly getConfig: () => CloudProviderConfig,
    private readonly getApiKey: () => string | null
  ) {}

  getModelName(): string {
    return this.getConfig().model;
  }

  async checkHealth(): Promise<AIProviderHealth> {
    const cfg = this.getConfig();
    if (!cfg.allowCloudAI) {
      return {
        available: false,
        detail: 'Cloud AI sharing is disabled in Privacy / Model settings',
      };
    }
    const key = this.getApiKey();
    if (!key) {
      return {
        available: false,
        detail: 'No Cloud API key stored in Windows Credential Manager',
      };
    }
    if (!cfg.baseUrl || !cfg.model) {
      return {
        available: false,
        detail: 'Cloud base URL or model is incomplete',
      };
    }
    return {
      available: true,
      detail: `Cloud provider (${cfg.provider}: ${cfg.model}) configured`,
    };
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResult> {
    const cfg = this.getConfig();
    if (!cfg.allowCloudAI) {
      throw new Error('Cloud AI access is turned off in Settings.');
    }
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('No Cloud API key is configured. Add one in AI Model Manager.');
    }

    const start = Date.now();
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), cfg.timeoutMs || 25000);
    const signal = request.signal
      ? AbortSignal.any([request.signal, timeoutController.signal])
      : timeoutController.signal;

    try {
      if (cfg.provider === 'anthropic') {
        const content = await this.completeAnthropic(cfg, apiKey, request, signal);
        return {
          content,
          provider: 'cloud',
          model: cfg.model,
          latencyMs: Date.now() - start,
        };
      }

      const content = await this.completeOpenAICompatible(cfg, apiKey, request, signal);
      return {
        content,
        provider: 'cloud',
        model: cfg.model,
        latencyMs: Date.now() - start,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async completeOpenAICompatible(
    cfg: CloudProviderConfig,
    apiKey: string,
    request: AICompletionRequest,
    signal: AbortSignal
  ): Promise<string> {
    const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const bodyPayload: Record<string, unknown> = {
      model: cfg.model,
      messages: request.messages,
      temperature: request.temperature ?? 0.4,
      max_tokens: request.maxTokens ?? 700,
    };

    if (request.expectJson && (cfg.provider === 'openai' || cfg.provider === 'groq')) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal,
      body: JSON.stringify(bodyPayload),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Cloud AI error (${response.status}): ${errText || response.statusText}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content ?? '';
    if (!text) {
      throw new Error('Cloud AI returned an empty response');
    }
    if (request.onChunk) {
      request.onChunk(text);
    }
    return text;
  }

  private async completeAnthropic(
    cfg: CloudProviderConfig,
    apiKey: string,
    request: AICompletionRequest,
    signal: AbortSignal
  ): Promise<string> {
    const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/messages`;
    const systemPrompt = request.messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');
    const chatMessages = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }));

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      signal,
      body: JSON.stringify({
        model: cfg.model,
        system: systemPrompt || undefined,
        messages: chatMessages,
        max_tokens: request.maxTokens ?? 700,
        temperature: request.temperature ?? 0.4,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Anthropic API error (${response.status}): ${errText || response.statusText}`);
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = data.content?.find((b) => b.type === 'text')?.text ?? '';
    if (!text) {
      throw new Error('Anthropic returned an empty response');
    }
    if (request.onChunk) {
      request.onChunk(text);
    }
    return text;
  }
}
