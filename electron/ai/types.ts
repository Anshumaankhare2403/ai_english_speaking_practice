export interface ChatTurnMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AICompletionRequest {
  messages: ChatTurnMessage[];
  temperature?: number;
  maxTokens?: number;
  expectJson?: boolean;
  signal?: AbortSignal;
  onChunk?: (chunk: string) => void;
}

export interface AICompletionResult {
  content: string;
  provider: 'ollama' | 'cloud';
  model: string;
  latencyMs: number;
}

export interface AIProviderHealth {
  available: boolean;
  detail: string;
  models?: string[];
}

export interface AIProvider {
  readonly kind: 'ollama' | 'cloud';
  readonly name: string;
  getModelName(): string;
  checkHealth(signal?: AbortSignal): Promise<AIProviderHealth>;
  complete(request: AICompletionRequest): Promise<AICompletionResult>;
}
