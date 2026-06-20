import {
  AudioModule,
  AudioQuality,
  IOSOutputFormat,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useState } from "react";
import { Platform } from "react-native";

/**
 * Recording config tuned for speech-to-text.
 *
 * OpenRouter's audio input only accepts `wav` / `mp3`, so on iOS we record
 * uncompressed 16kHz mono WAV (LINEARPCM) — the safest, smallest speech format.
 * Android's MediaRecorder can't emit WAV, so it falls back to the default
 * high-quality (m4a) preset; the actual format is derived from the file URI.
 */
const WAV_OPTIONS: RecordingOptions = {
  extension: ".wav",
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 256000,
  android: RecordingPresets.HIGH_QUALITY.android,
  ios: {
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: "audio/webm",
    bitsPerSecond: 128000,
  },
};

export interface VoiceCapture {
  isRecording: boolean;
  durationMs: number;
  error: string | null;
  /** Begin recording. Returns false if mic permission was denied. */
  start: () => Promise<boolean>;
  /** Stop recording and return the clip as base64 + its format, or null. */
  stop: () => Promise<{ audio: string; format: string } | null>;
}

export function useVoiceCapture(): VoiceCapture {
  const recorder = useAudioRecorder(WAV_OPTIONS);
  const state = useAudioRecorderState(recorder);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    setError(null);
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setError("Akses mikrofon ditolak. Aktifkan di Pengaturan.");
        return false;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memulai rekaman.");
      return false;
    }
  }, [recorder]);

  const stop = useCallback(async () => {
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) {
        setError("Rekaman kosong.");
        return null;
      }
      const audio = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const ext = uri.split(".").pop()?.toLowerCase() || "";
      const format =
        Platform.OS === "ios" ? "wav" : ext === "wav" ? "wav" : "m4a";
      return { audio, format };
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan rekaman.");
      return null;
    }
  }, [recorder]);

  return {
    isRecording: state.isRecording,
    durationMs: state.durationMillis ?? 0,
    error,
    start,
    stop,
  };
}
