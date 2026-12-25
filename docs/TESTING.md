# Testing Documentation — SpeakMate AI

## Test Layers

1. **Unit & Backend Integration Tests (`tests/unit/`, Vitest `node` environment)**
   - `aiManager.test.ts`: Offline, Online, Auto provider selection, automatic fallback, failure surfacing, request cancellation.
   - `responseParser.test.ts`: Zod validation and resilient recovery for `TutorResponse` and 7-part `GrammarCorrectionDetail`.
   - `database.test.ts`: SQLite schema creation across all 12 tables, foreign keys, mistake deduplication, SM-2 review persistence, credential separation.
   - `spacedRepetition.test.ts`: SM-2 interval calculation and ease-factor bounds.
   - `progressAndChallenges.test.ts`: Honest empty-state progress, streak progression/reset, daily challenges calculation.
   - `pronunciationComparer.test.ts`: Word alignment diffing and transparent transcript-based flag.
   - `speechServices.test.ts`: Temp WAV deletion, Cloud STT consent enforcement, Piper TTS WAV output.
   - `ipcSecurity.test.ts`: Zod IPC input validation and Electron navigation restriction rules.

2. **React Component Tests (`tests/ui/`, Vitest `jsdom` + React Testing Library)**
   - `components.test.tsx`: Verifies Dashboard metrics/empty states, Grammar Lab 7-part card rendering, and Model Manager masked credentials + connection tests.

3. **Electron End-to-End Test (`tests/e2e/userJourney.spec.ts`, Playwright `_electron`)**
   - Starts a local HTTP mock Ollama server and launches the compiled Electron desktop app in an isolated `SPEAKMATE_USER_DATA_DIR` with fake Web Audio capture flags.
   - Verifies the full 10-step beginner journey: Onboarding -> Level A1 -> Offline AI setup -> AI connection test -> Microphone test -> Speaking session -> Grammar correction -> Save vocabulary word -> End session -> Dashboard progress verification.

## Running Tests

```powershell
# TypeScript checks & ESLint
npm.cmd run typecheck
npm.cmd run lint

# Unit + React UI tests
npm.cmd test

# Build & Electron E2E test
npm.cmd run build
npm.cmd run test:e2e
```
