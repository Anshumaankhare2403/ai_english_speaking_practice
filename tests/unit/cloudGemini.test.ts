import { afterEach, describe, expect, it, vi } from 'vitest';
import { CloudAIProvider } from '../../electron/ai/CloudAIProvider';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('CloudAIProvider Google Gemini Integration', () => {
  it('calls native Gemini generateContent with x-goog-api-key, systemInstruction, and JSON mime type', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '{"reply":"Great job!","corrected_sentence":"I went home.","grammar_errors":[],"new_vocabulary":[],"encouragement":"Nice!","next_question":"What next?"}',
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const provider = new CloudAIProvider(
      () => ({
        provider: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        model: 'gemini-2.5-flash',
        timeoutMs: 15000,
        allowCloudAI: true,
      }),
      () => 'AIza-test-gemini-key'
    );

    const res = await provider.complete({
      expectJson: true,
      messages: [
        { role: 'system', content: 'You are SpeakMate AI.' },
        { role: 'user', content: 'I go home' },
      ],
    });

    expect(res.provider).toBe('cloud');
    expect(res.model).toBe('gemini-2.5-flash');
    expect(res.content).toContain('I went home.');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
    );
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'AIza-test-gemini-key'
    );

    const parsedBody = JSON.parse(String(init.body)) as {
      systemInstruction: { parts: Array<{ text: string }> };
      generationConfig: { responseMimeType: string; maxOutputTokens: number };
      contents: Array<{ role: string }>;
    };
    expect(parsedBody.systemInstruction.parts[0].text).toBe('You are SpeakMate AI.');
    expect(parsedBody.generationConfig.responseMimeType).toBe('application/json');
    expect(parsedBody.generationConfig.maxOutputTokens).toBeGreaterThanOrEqual(1024);
    expect(parsedBody.contents[0].role).toBe('user');
  });

  it('also supports Gemini OpenAI-compatible endpoint with sufficient max_tokens', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok":true}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const provider = new CloudAIProvider(
      () => ({
        provider: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        model: 'gemini-2.5-flash',
        timeoutMs: 15000,
        allowCloudAI: true,
      }),
      () => 'AIza-test-gemini-key'
    );

    const res = await provider.complete({
      expectJson: true,
      maxTokens: 60,
      messages: [{ role: 'user', content: 'ping' }],
    });

    expect(res.content).toBe('{"ok":true}');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    const body = JSON.parse(String(init.body)) as { max_tokens: number };
    expect(body.max_tokens).toBeGreaterThanOrEqual(1024);
  });
});
