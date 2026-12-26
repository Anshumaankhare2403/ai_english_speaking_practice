# Installation Guide — SpeakMate AI

## System Requirements

- **OS:** Windows 10 (64-bit) or Windows 11 (64-bit)
- **RAM:** 4 GB minimum (8 GB+ recommended when running local `qwen2.5:3b` LLM alongside `faster-whisper`)
- **Disk Space:** ~250 MB for SpeakMate AI + ~2.2 GB optional local AI & speech models

## Option 1: Install Using the Windows NSIS Installer

1. Run `SpeakMate-AI-1.0.0-Setup-x64.exe` from the `release/` folder.
2. Choose your install directory and desktop/Start Menu shortcut options.
3. Launch **SpeakMate AI** from your Desktop or Start Menu.
4. Complete the **First-Run Setup Wizard** to set your name, English level (`A1`–`C2`), AI mode, and verify your microphone.

### Upgrading & Uninstalling

- Ordinary upgrades preserve your learning database (`%APPDATA%\SpeakMate AI\speakmate.db`) and Windows Credential Manager entries.
- Uninstalling removes application binaries and shortcuts while keeping your study history unless you choose **Delete Learning History** inside **Settings** prior to uninstalling.

## Option 2: Portable Windows Build

Run `SpeakMate-AI-1.0.0-Portable.exe` directly without installation. User learning data is stored under `%APPDATA%\SpeakMate AI\`.

## Installing Optional Local Models (Zero Forced Installer Bloat)

Large models are never bundled inside the Windows installer. Configure whichever components you want from **AI Model Manager**:

1. **Ollama + Qwen2.5 3B (~1.9 GB disk, ~4 GB RAM):**
   - Install Ollama for Windows from `https://ollama.com`
   - Run `ollama pull qwen2.5:3b` (or click **Pull qwen2.5:3b** inside SpeakMate AI -> AI Model Manager)
2. **faster-whisper (~145 MB `base.en` model):**
   - SpeakMate AI automatically detects a dedicated Python 3.11 environment at `%LOCALAPPDATA%\SpeakMateAI\whisper-venv\Scripts\python.exe` (or `python` on PATH with `faster-whisper` installed):
     `py -3.11 -m venv "$env:LOCALAPPDATA\SpeakMateAI\whisper-venv" && & "$env:LOCALAPPDATA\SpeakMateAI\whisper-venv\Scripts\python.exe" -m pip install faster-whisper`
   - Or point **Whisper Path** in AI Model Manager to a standalone `faster-whisper-xxl.exe` or custom Python executable.
3. **Piper TTS (~65 MB voice model):**
   - Place `piper.exe` in `%LOCALAPPDATA%\SpeakMateAI\piper\piper.exe` and a voice `.onnx` + `.onnx.json` pair in `%LOCALAPPDATA%\SpeakMateAI\voices\en_US-lessac-medium.onnx` (or configure custom paths in AI Model Manager).
   - If Piper is not configured yet, SpeakMate AI automatically uses Windows' built-in offline speech synthesis so voice practice works immediately.
