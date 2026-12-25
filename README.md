# SpeakMate AI

**SpeakMate AI** is a production-quality Windows 10/11 desktop English-speaking tutor designed for beginners (A1–A2) progressing toward intermediate and professional fluency.

> **Product Mission:** Help beginners become confident English speakers through daily AI-powered conversations, practical grammar correction, and personalized learning.

## Key Capabilities

- **Hybrid AI Operation (`Offline` / `Online` / `Auto`)**
  - Local LLM inference via **Ollama** (recommended lightweight model: `qwen2.5:3b`)
  - Configurable Cloud LLM providers (OpenAI, Groq, Google Gemini OpenAI-compatible, OpenRouter, Anthropic Claude, or custom endpoints)
  - Automatic mode with seamless fallback and explicit user consent controls
- **AI Speaking Practice Room**
  - Voice assistant workspace with live Web Audio waveform, Click-to-Record, Push-to-Talk (Spacebar), and Hands-Free Auto-Send modes
  - 10 real-life conversation categories (`Daily Life`, `Self-Introduction`, `College Life`, `Shopping`, `Travel`, `Friends & Family`, `Technology`, `Workplace`, `Job Interviews`, `Group Discussions`)
  - Non-interrupting gentle coaching cards separating conversational replies from grammar tips and new vocabulary
- **Local Speech Pipeline**
  - **faster-whisper** local speech-to-text (Python worker or standalone executable) with temporary WAV cleanup immediately after transcription
  - **Piper TTS** local voice synthesis (with built-in Windows offline speech fallback)
  - Optional Cloud Speech transcription gated strictly behind explicit user consent
- **Grammar Lab & Mistake Tracker**
  - Beginner, intermediate, and advanced drills + AI sentence analysis returning full 7-part grammar breakdowns
  - Tracks recurring mistakes in SQLite so the tutor and dashboard reinforce weak areas
- **Pronunciation Coach, Vocabulary Builder (SM-2), Interview Prep & Analytics**
  - Word-level ASR transcript comparison with transparent disclosure (no fabricated acoustic phoneme scores)
  - SM-2 spaced repetition flashcards and daily challenges
  - 8-week adaptive curriculum and real SQLite-backed progress analytics

## Quick Start (Development)

```powershell
# 1. Install dependencies
npm.cmd install

# 2. Build and launch Electron + Vite dev mode
npm.cmd run dev
```

## Build & Windows Packaging

```powershell
# Typecheck, lint, and run unit + UI tests
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test

# Build production bundles & Playwright Electron E2E test
npm.cmd run build
npm.cmd run test:e2e

# Create Windows NSIS installer and Portable executable in release/
npm.cmd run dist:win
```

## Documentation

- [Installation Guide](docs/INSTALLATION.md)
- [Environment & Model Configuration](docs/ENVIRONMENT_CONFIG.md)
- [Testing Guide](docs/TESTING.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
