import { describe, expect, it } from 'vitest';
import {
  pullOllamaModelSchema,
  saveApiKeySchema,
  sendMessageSchema,
  updateSettingsSchema,
} from '../../electron/ipc/schemas';
import { isAllowedNavigationUrl } from '../../electron/security/windowSecurity';

describe('IPC Validation & Window Security Guards', () => {
  it('rejects command-injection style Ollama model names', () => {
    expect(pullOllamaModelSchema.safeParse('qwen2.5:3b').success).toBe(true);
    expect(pullOllamaModelSchema.safeParse('qwen2.5:3b; calc.exe').success).toBe(false);
    expect(pullOllamaModelSchema.safeParse('model && rm -rf /').success).toBe(false);
  });

  it('rejects invalid URLs, excessive speech speed, and unexpected fields in settings', () => {
    expect(
      updateSettingsSchema.safeParse({
        ollamaBaseUrl: 'not-a-url',
      }).success
    ).toBe(false);

    expect(
      updateSettingsSchema.safeParse({
        speechSpeed: 4.5,
      }).success
    ).toBe(false);

    expect(
      updateSettingsSchema.safeParse({
        arbitraryShellCommand: 'whoami',
      }).success
    ).toBe(false);
  });

  it('validates conversation message length and API key minimum length', () => {
    expect(sendMessageSchema.safeParse({ conversationId: 1, text: '' }).success).toBe(false);
    expect(saveApiKeySchema.safeParse({ kind: 'cloud-llm', apiKey: '123' }).success).toBe(false);
    expect(
      saveApiKeySchema.safeParse({ kind: 'cloud-llm', apiKey: 'sk-valid-key-12345' }).success
    ).toBe(true);
  });

  it('restricts Electron window navigation to local origins only', () => {
    expect(isAllowedNavigationUrl('file:///D:/app/dist/index.html', null)).toBe(true);
    expect(isAllowedNavigationUrl('http://localhost:5173/#/speaking', 'http://localhost:5173')).toBe(
      true
    );
    expect(isAllowedNavigationUrl('https://evil.example.com/phish', 'http://localhost:5173')).toBe(
      false
    );
  });
});
