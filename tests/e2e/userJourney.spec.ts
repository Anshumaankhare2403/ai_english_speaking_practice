import { _electron as electron, expect, test } from '@playwright/test';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

function startMockOllamaServer(): Promise<{
  url: string;
  close: () => Promise<void>;
}> {
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');

    if (req.url === '/api/tags' && req.method === 'GET') {
      res.end(
        JSON.stringify({
          models: [
            {
              name: 'qwen2.5:3b',
              size: 1900000000,
              modified_at: new Date().toISOString(),
            },
          ],
        })
      );
      return;
    }

    if (req.url === '/api/version' && req.method === 'GET') {
      res.end(JSON.stringify({ version: '0.6.0-mock' }));
      return;
    }

    if (req.url === '/api/chat' && req.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.from(chunk));
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        messages?: Array<{ role: string; content: string }>;
        stream?: boolean;
      };
      const lastUserMsg =
        [...(body.messages ?? [])].reverse().find((m) => m.role === 'user')?.content ?? '';

      const payloadObj =
        lastUserMsg === 'ping'
          ? { ok: true, greeting: 'SpeakMate connected' }
          : {
              reply: 'Nice job sharing about your day!',
              corrected_sentence: 'I went to college yesterday.',
              grammar_errors: [
                {
                  original: 'I go college yesterday',
                  correction: 'I went to college yesterday',
                  category: 'Past tense',
                  explanation: 'Yesterday refers to the past, so use went.',
                },
              ],
              new_vocabulary: [
                {
                  word: 'Attended',
                  meaning: 'Was present at an event or class',
                  example: 'I attended my college classes.',
                },
              ],
              encouragement: 'Good attempt! Keep practicing.',
              next_question: 'Which subject did you study?',
            };

      const contentStr = JSON.stringify(payloadObj);
      if (body.stream) {
        res.end(
          JSON.stringify({ message: { role: 'assistant', content: contentStr }, done: true }) +
            '\n'
        );
      } else {
        res.end(
          JSON.stringify({
            message: { role: 'assistant', content: contentStr },
          })
        );
      }
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'not found' }));
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 11434;
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise<void>((done) => {
            server.close(() => done());
          }),
      });
    });
  });
}

test('Primary SpeakMate AI beginner learner user journey', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'speakmate-e2e-'));
  const mockOllama = await startMockOllamaServer();

  const electronApp = await electron.launch({
    args: [
      path.resolve(process.cwd()),
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
    env: {
      ...process.env,
      NODE_ENV: 'production',
      SPEAKMATE_USER_DATA_DIR: userDataDir,
    },
  });

  try {
    const window = await electronApp.firstWindow();
    await window.waitForLoadState('domcontentloaded');

    // 1 & 2 & 3. Launch app, complete onboarding & set beginner level (A1)
    const nameInput = window.getByTestId('wizard-name-input');
    await expect(nameInput).toBeVisible({ timeout: 15000 });
    await nameInput.fill('Riya');
    await window.getByTestId('wizard-level-A1').click();
    await window.getByTestId('wizard-next-btn').click();

    // Select Offline mode in step 2
    await window.getByTestId('wizard-mode-offline').click();
    await window.getByTestId('wizard-next-btn').click();

    // Complete step 3 (mic test inside wizard + finish)
    await window.getByTestId('wizard-test-mic-btn').click();
    await expect(window.getByTestId('wizard-mic-ok')).toBeVisible({ timeout: 5000 });
    await window.getByTestId('wizard-test-mic-btn').click();
    await window.getByTestId('wizard-finish-btn').click();

    await expect(window.getByText('Welcome back, Riya')).toBeVisible();
    await expect(window.getByTestId('user-level-badge')).toHaveText('Level A1');

    // 4 & 5. Configure AI mode (point Ollama to mock server) and test microphone in Model Manager
    await window.getByRole('link', { name: 'AI Model Manager' }).click();
    await expect(window.getByTestId('model-manager-page')).toBeVisible();

    await window.getByTestId('ollama-url-input').fill(mockOllama.url);
    await window.getByTestId('save-ollama-btn').click();
    await window.getByTestId('ai-mode-offline').click();
    await window.getByTestId('test-ai-connection-btn').click();
    await expect(window.getByTestId('ai-connection-test-result')).toContainText(
      'Connected cleanly to ollama'
    );

    await window.getByTestId('test-microphone-btn').click();
    await window.waitForTimeout(350);
    await window.getByTestId('test-microphone-btn').click();
    await expect(window.getByTestId('mic-diagnostic-result')).toContainText('Microphone verified!');

    // 6 & 7. Start a speaking session and receive a grammar correction
    await window.getByRole('link', { name: 'AI Speaking' }).click();
    await window.getByTestId('start-session-btn').click();
    await expect(window.getByTestId('conversation-transcript')).toContainText(
      'What did you do this morning after waking up?'
    );

    await window.getByTestId('speaking-text-input').fill('I go college yesterday');
    await window.getByTestId('speaking-send-btn').click();

    await expect(window.getByTestId('conversation-transcript')).toContainText(
      'I went to college yesterday.',
      { timeout: 10000 }
    );
    await expect(window.getByTestId('conversation-transcript')).toContainText(
      'Which subject did you study?'
    );

    // 8. Save the suggested vocabulary word
    const saveWordBtn = window.getByTestId('save-vocab-Attended');
    await expect(saveWordBtn).toBeVisible();
    await saveWordBtn.click();
    await expect(saveWordBtn).toHaveText(/Saved/i);

    // 9. End the conversation
    await window.getByTestId('end-session-btn').click();

    // 10. View progress on Dashboard
    await window.getByRole('link', { name: 'Dashboard' }).click();
    await expect(window.getByTestId('metric-sessions-count')).toHaveText('1');
    await expect(window.getByTestId('metric-words-learned')).not.toHaveText('0');
    await expect(window.getByTestId('recent-mistakes-list')).toContainText(
      'I went to college yesterday'
    );
  } finally {
    await electronApp.close();
    await mockOllama.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
