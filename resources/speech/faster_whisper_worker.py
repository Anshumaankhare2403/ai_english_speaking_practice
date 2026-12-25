#!/usr/bin/env python3
"""
SpeakMate AI - Local faster-whisper transcription helper.
Outputs a single JSON line to stdout:
{"text": "...", "language": "en", "words": [{"word": "...", "start": 0.0, "end": 0.4, "probability": 0.98}]}
"""
import argparse
import json
import sys


def main() -> int:
    parser = argparse.ArgumentParser(description="SpeakMate AI faster-whisper worker")
    parser.add_argument("--audio", required=True, help="Path to 16kHz mono WAV file")
    parser.add_argument("--model", default="base.en", help="Whisper model name (tiny.en, base.en, small.en)")
    parser.add_argument("--device", default="cpu", help="Compute device (cpu or cuda)")
    parser.add_argument("--language", default="en", help="Language code")
    args = parser.parse_args()

    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        sys.stderr.write(f"faster-whisper is not installed: {exc}\n")
        return 2

    compute_type = "float16" if args.device == "cuda" else "int8"
    model = WhisperModel(args.model, device=args.device, compute_type=compute_type)
    segments, info = model.transcribe(
        args.audio,
        language=args.language or "en",
        beam_size=3,
        vad_filter=True,
        word_timestamps=True,
    )

    text_parts = []
    words = []
    for segment in segments:
        seg_text = segment.text.strip()
        if seg_text:
            text_parts.append(seg_text)
        if getattr(segment, "words", None):
            for w in segment.words:
                words.append(
                    {
                        "word": w.word.strip(),
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                        "probability": round(float(getattr(w, "probability", 1.0)), 3),
                    }
                )

    payload = {
        "text": " ".join(text_parts).strip(),
        "language": getattr(info, "language", args.language),
        "words": words,
    }
    sys.stdout.write(json.dumps(payload) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
