import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '@/pages/DashboardPage';
import { GrammarLabPage } from '@/pages/GrammarLabPage';
import { ModelManagerPage } from '@/pages/ModelManagerPage';
import { useAppStore } from '@/store/useAppStore';

// Mock Recharts ResponsiveContainer for jsdom
vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

function installMockSpeakMateBridge() {
  const mockApi = {
    app: { getVersion: vi.fn(async () => '1.0.0'), getStatus: vi.fn(async () => ({ ready: true, platform: 'win32' })) },
    user: {
      getProfile: vi.fn(async () => ({
        id: 1,
        name: 'Aarav',
        level: 'A1' as const,
        learningGoal: 'Speak English confidently',
        dailyTargetMinutes: 15,
        dailyWordTarget: 5,
        onboardingCompleted: true,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      })),
      updateProfile: vi.fn(),
    },
    dashboard: {
      getSummary: vi.fn(async () => ({
        user: {
          id: 1,
          name: 'Aarav',
          level: 'A1' as const,
          learningGoal: 'Speak English confidently',
          dailyTargetMinutes: 15,
          dailyWordTarget: 5,
          onboardingCompleted: true,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
        todayGoal: {
          id: 1,
          userId: 1,
          date: '2026-06-15',
          targetMinutes: 15,
          completedMinutes: 3.5,
          targetWords: 5,
          wordsLearned: 2,
          sentencesCorrected: 4,
          interviewQuestionsCount: 0,
          goalMet: false,
        },
        streak: {
          id: 1,
          userId: 1,
          currentStreak: 4,
          longestStreak: 6,
          lastActiveDate: '2026-06-15',
          totalActiveDays: 10,
        },
        stats: {
          todaySpeakingMinutes: 3.5,
          wordsLearned: 2,
          totalVocabulary: 12,
          grammarAccuracy: null,
          totalGrammarAttempts: 0,
          conversationSessions: 2,
          pronunciationSessions: 1,
        },
        weeklyActivity: [
          {
            date: '2026-06-15',
            label: 'Mon 6/15',
            speakingMinutes: 3.5,
            wordsLearned: 2,
            sentencesPracticed: 4,
          },
        ],
        recentMistakes: [],
        recommendedExercise: {
          id: 1,
          title: 'Past Tense Action Verbs',
          topic: 'Tenses',
          difficulty: 'beginner' as const,
          prompt: 'Fix the verb tense.',
          incorrectSentence: 'I go to college yesterday.',
          expectedSentence: 'I went to college yesterday.',
          grammarRule: 'Use went for yesterday.',
          explanation: 'Yesterday is in the past.',
          examplesJson: JSON.stringify(['I went home.', 'She went there.']),
          hint: 'Past tense of go',
        },
        activeConversation: null,
      })),
      getDailyChallenges: vi.fn(async () => []),
      getAnalytics: vi.fn(),
    },
    conversations: {
      list: vi.fn(async () => []),
      getMessages: vi.fn(async () => []),
      start: vi.fn(),
      sendMessage: vi.fn(),
      cancelRequest: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      end: vi.fn(),
    },
    grammar: {
      getExercises: vi.fn(async () => [
        {
          id: 1,
          title: 'Past Tense Action Verbs',
          topic: 'Tenses',
          difficulty: 'beginner' as const,
          prompt: 'Fix the verb tense.',
          incorrectSentence: 'I go to college yesterday.',
          expectedSentence: 'I went to college yesterday.',
          grammarRule: 'Use simple past went for finished actions.',
          explanation: 'Yesterday indicates a completed past event.',
          examplesJson: JSON.stringify([
            'I went to the library yesterday.',
            'We went for a walk.',
          ]),
          hint: 'Use went',
        },
      ]),
      getMistakes: vi.fn(async () => []),
      markMistakeMastered: vi.fn(),
      analyzeSentence: vi.fn(),
      submitExerciseAttempt: vi.fn(async () => ({
        isCorrect: true,
        attempt: {
          id: 1,
          userId: 1,
          exerciseId: 1,
          topic: 'Tenses',
          difficulty: 'beginner' as const,
          userAnswer: 'I went to college yesterday.',
          isCorrect: true,
          feedback: 'Well done!',
          createdAt: '2026-06-15',
        },
        correction: {
          originalSentence: 'I go to college yesterday.',
          correctedSentence: 'I went to college yesterday.',
          mistakeCategory: 'Tenses',
          explanation: 'Yesterday indicates a completed past event.',
          grammarRule: 'Use simple past went for finished actions.',
          examples: ['I went to the library yesterday.', 'We went for a walk.'] as [string, string],
          practiceExercise: {
            prompt: 'Fix the verb tense.',
            hint: 'Use went',
            expectedAnswer: 'I went to college yesterday.',
          },
        },
      })),
    },
    vocabulary: { list: vi.fn(async () => []), saveWord: vi.fn(), toggleSaved: vi.fn(), reviewWord: vi.fn() },
    pronunciation: { getPrompts: vi.fn(async () => []), evaluateRecording: vi.fn(), evaluateTranscript: vi.fn(), getHistory: vi.fn(async () => []) },
    speech: { transcribe: vi.fn(), synthesize: vi.fn() },
    ai: {
      getStatus: vi.fn(async () => ({
        mode: 'auto' as const,
        ollamaConnected: false,
        ollamaBaseUrl: 'http://127.0.0.1:11434',
        ollamaModels: [],
        selectedOllamaModel: 'qwen2.5:3b',
        selectedModelInstalled: false,
        cloudConfigured: true,
        cloudAllowed: true,
        activeProviderPreview: 'cloud' as const,
      })),
      checkDependencies: vi.fn(async () => ({
        ollama: {
          installed: false,
          running: false,
          version: null,
          modelsCount: 0,
          recommendedModel: 'qwen2.5:3b',
          recommendedRamGb: 4,
          recommendedDiskGb: 2,
        },
        whisper: {
          available: false,
          mode: 'missing' as const,
          detail: 'Not installed',
          recommendedModel: 'base.en',
          recommendedDiskMb: 145,
        },
        piper: {
          available: false,
          mode: 'system-fallback' as const,
          voiceModelExists: false,
          detail: 'Windows fallback',
          recommendedDiskMb: 65,
        },
        credentialStore: {
          backend: 'windows-credential-manager' as const,
          available: true,
        },
      })),
      testConnection: vi.fn(async () => ({
        success: true,
        provider: 'cloud' as const,
        model: 'gpt-4o-mini',
        latencyMs: 55,
        message: 'Connected cleanly to cloud (gpt-4o-mini) in 55 ms.',
      })),
      pullOllamaModel: vi.fn(),
      onPullProgress: vi.fn(() => () => {}),
      onStreamChunk: vi.fn(() => () => {}),
    },
    settings: {
      get: vi.fn(async () => ({
        aiMode: 'auto' as const,
        ollamaBaseUrl: 'http://127.0.0.1:11434',
        ollamaModel: 'qwen2.5:3b',
        cloudProvider: 'openai' as const,
        cloudBaseUrl: 'https://api.openai.com/v1',
        cloudModel: 'gpt-4o-mini',
        cloudTimeoutMs: 25000,
        allowCloudAI: true,
        allowCloudSpeech: false,
        cloudSpeechEndpoint: '',
        whisperPath: '',
        whisperModel: 'base.en' as const,
        whisperDevice: 'cpu' as const,
        piperPath: '',
        piperModelPath: '',
        preferredVoice: 'en_US-lessac-medium',
        speechSpeed: 1.0,
        theme: 'dark' as const,
        microphoneDeviceId: 'default',
        speakerDeviceId: 'default',
        preferLocalInAuto: true,
        retainAudioRecordings: false,
        handsFreeAutoSend: false,
        hasCloudApiKey: true,
        cloudApiKeyMasked: 'sk-••••9999',
        hasCloudSpeechKey: false,
      })),
      update: vi.fn(async (patch) => ({
        ...(await mockApi.settings.get()),
        ...patch,
      })),
      saveApiKey: vi.fn(),
      deleteApiKey: vi.fn(),
      exportData: vi.fn(),
      clearLearningHistory: vi.fn(),
      resetSettings: vi.fn(),
    },
  };

  window.speakmate = mockApi;
  return mockApi;
}

describe('SpeakMate AI React UI Components', () => {
  beforeEach(async () => {
    installMockSpeakMateBridge();
    await useAppStore.getState().bootstrap();
  });

  it('renders Dashboard with learner welcome, real stats, and honest empty grammar state', async () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Welcome back, Aarav/i)).toBeInTheDocument();
    expect(screen.getByTestId('metric-speaking-minutes')).toHaveTextContent('3.5m');
    expect(screen.getByTestId('metric-grammar-accuracy')).toHaveTextContent('—');
    expect(screen.getByText(/Past Tense Action Verbs/i)).toBeInTheDocument();
  });

  it('renders 7-part grammar breakdown after submitting an exercise in Grammar Lab', async () => {
    render(
      <MemoryRouter>
        <GrammarLabPage />
      </MemoryRouter>
    );

    const input = await screen.findByTestId('grammar-exercise-input');
    fireEvent.change(input, { target: { value: 'I went to college yesterday.' } });
    fireEvent.click(screen.getByTestId('grammar-check-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('grammar-7point-card')).toBeInTheDocument();
    });
    expect(screen.getByText(/1\. Original Sentence/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Corrected Sentence/i)).toBeInTheDocument();
    expect(screen.getByText(/5\. Correct Grammar Rule/i)).toBeInTheDocument();
    expect(screen.getByText(/6\. Two Example Sentences/i)).toBeInTheDocument();
  });

  it('renders AI Model Manager with masked API key and runs connection test', async () => {
    render(
      <MemoryRouter>
        <ModelManagerPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Key Saved \(sk-••••9999\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('test-ai-connection-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('ai-connection-test-result')).toHaveTextContent(
        'Connected cleanly to cloud'
      );
    });
  });
});
