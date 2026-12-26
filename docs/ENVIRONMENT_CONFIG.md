# Environment & Security Configuration Guide

## Secure Credential Storage

SpeakMate AI **never** stores Cloud API keys in SQLite, `localStorage`, `.env` files, or frontend JavaScript bundles.

- On Windows 10/11, API keys entered in **AI Model Manager** are written to **Windows Credential Manager** via `@napi-rs/keyring` under service name `SpeakMateAI`.
- If Windows Credential Manager is unavailable in a restricted environment, SpeakMate AI falls back to Electron `safeStorage` (Windows DPAPI encryption bound to your Windows user account).
- The React renderer only ever receives masked indicators (e.g. `sk-••••1234`).

## Privacy & Audio Controls

All privacy switches live in **Settings -> Offline Preferences, Privacy & Data Management**:

- **Allow Cloud Text AI (Default: Off):** Required before any text prompt is sent to an external Cloud LLM endpoint.
- **Allow Cloud Speech Transcription (Default: Off):** Ensures microphone audio is never transmitted to cloud APIs without explicit opt-in.
- **Retain Microphone Audio Files (Default: Off):** Temporary `.wav` audio recordings are created inside `%TEMP%\speakmate-audio\` and deleted immediately after transcription finishes. Enabling retention saves `.wav` clips in `%APPDATA%\SpeakMate AI\recordings\`.

## Supported Cloud Providers

In **AI Model Manager -> Cloud AI Provider**, choose a preset or enter any OpenAI-compatible base URL:

- **Google Gemini (Default Cloud Preset):** `https://generativelanguage.googleapis.com/v1beta` (`gemini-2.5-flash`) — OpenAI-compatible URL `https://generativelanguage.googleapis.com/v1beta/openai` is also supported.
- **OpenAI:** `https://api.openai.com/v1` (`gpt-4o-mini`)
- **Groq:** `https://api.groq.com/openai/v1` (`llama-3.1-8b-instant`)
- **OpenRouter:** `https://openrouter.ai/api/v1` (`qwen/qwen-2.5-7b-instruct`)
- **Anthropic Claude:** `https://api.anthropic.com/v1` (`claude-3-5-haiku-latest`)

## Optional Development Environment Variables

See `.env.example`:
- `SPEAKMATE_DEV_URL`: Override Vite dev server URL (`http://localhost:5173`).
- `SPEAKMATE_USER_DATA_DIR`: Isolate SQLite DB and DPAPI vault in a custom folder for testing.
