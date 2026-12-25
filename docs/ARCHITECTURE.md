# Architecture Overview — SpeakMate AI

## Process Isolation & Security

SpeakMate AI separates presentation, desktop orchestration, persistence, and AI/speech execution:

- **React Presentation Layer (`src/`)**: Pure UI rendered inside Electron with `contextIsolation: true` and `nodeIntegration: false`. Communicates exclusively through `window.speakmate` exposed by `electron/preload.ts`.
- **Preload Bridge (`electron/preload.ts`)**: Exposes typed IPC methods using `contextBridge.exposeInMainWorld`.
- **Validated IPC Layer (`electron/ipc/`)**: Every `ipcMain.handle` payload is validated by strict Zod schemas (`electron/ipc/schemas.ts`) before touching backend services.
- **Navigation & Media Security (`electron/security/windowSecurity.ts`)**: Denies popup windows (`setWindowOpenHandler`) and blocks external `will-navigate` transitions.

## Backend Modular Services (`electron/`)

- `electron/database/`: `better-sqlite3` WAL-mode connection, versioned migrations (`001_initial_schema` covering all 12 tables), and domain repositories (`UserRepository`, `ConversationRepository`, `GrammarRepository`, `VocabularyRepository`, `PronunciationRepository`, `ProgressRepository`, `SettingsRepository`).
- `electron/ai/`: Reusable `AIProvider` interface implemented by `OllamaProvider` and `CloudAIProvider`, orchestrated by `AIManager` (`offline`, `online`, `auto`) with `AbortController` cancellation and Zod-validated `responseParser`.
- `electron/speech/`: `WhisperService` (`faster-whisper`), `PiperService` (Piper TTS), `CloudSpeechService` (opt-in Cloud STT), coordinated by `SpeechManager` with automatic temp `.wav` cleanup.
- `electron/learning/`: Adaptive 8-week `CurriculumEngine`, `SpacedRepetition` (SM-2), `DailyChallengeService`, `PronunciationComparer`, and `SeedCatalog`.
