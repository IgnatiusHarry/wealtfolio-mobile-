---
name: expo-audio WAV recording
description: Recording WAV with expo-audio across platforms, and reading the clip as base64.
---

To record uncompressed WAV with `expo-audio` (needed because OpenRouter STT only takes wav/mp3):
set `RecordingOptions.ios.outputFormat = IOSOutputFormat.LINEARPCM` with `linearPCMBitDepth: 16`,
`sampleRate: 16000`, `numberOfChannels: 1`, `extension: ".wav"`.

**Android caveat:** Android's MediaRecorder cannot emit WAV/LINEARPCM — it falls back to m4a.
Derive the real format from the recorded file URI extension rather than assuming wav. (This app
targets iPhone, so WAV is the primary path.)

Read the recorded file as base64 with the legacy FS API in expo-file-system v19:
`import * as FileSystem from "expo-file-system/legacy"` then
`FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 })`.

**Why:** the new expo-file-system File API surface shifted in v19; the `/legacy` submodule keeps
`readAsStringAsync` available and reliable.
