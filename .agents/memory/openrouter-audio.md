---
name: OpenRouter audio (speech-to-text)
description: How to do voice transcription through OpenRouter, since it has no STT endpoint.
---

OpenRouter has **no** dedicated speech-to-text / `/audio/transcriptions` endpoint.

To transcribe speech, send the audio to a multimodal model (e.g. `google/gemini-2.5-flash`)
through the normal `/chat/completions` endpoint, as a user message content block:
`{ type: "input_audio", input_audio: { data: <base64>, format: "wav" } }`.
You can ask the same call to both transcribe AND extract structured data (one round-trip),
using `response_format: { type: "json_object" }`.

**Format constraint:** OpenRouter's audio input only accepts `wav` and `mp3`. `m4a`/AAC is
NOT reliably accepted — record WAV when targeting this path.

**Why:** discovered while adding voice expense entry. Saves an extra STT hop and there is no
STT endpoint to call anyway.

**How to apply:** any "transcribe audio via OpenRouter" task — don't look for a Whisper/STT
route; use multimodal chat-completions and feed base64 audio as `input_audio`.
