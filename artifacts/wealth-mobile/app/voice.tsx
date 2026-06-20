import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useVoiceAssistant } from "@/lib/api";
import { useVoiceCapture } from "@/lib/useVoiceCapture";

type Phase = "idle" | "recording" | "processing" | "done" | "error";

/**
 * Full-screen quick voice recorder — the deep-link target for the iOS Back Tap
 * Shortcut (wealth-mobile://voice). Auto-starts recording on mount; tap to stop
 * and save, then shows the transcript + result.
 */
export default function VoiceScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const voice = useVoiceCapture();
  const voiceAssistant = useVoiceAssistant();

  const [phase, setPhase] = useState<Phase>("idle");
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [kind, setKind] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState("");
  const startedRef = useRef(false);

  const finish = useCallback(async () => {
    setPhase("processing");
    const clip = await voice.stop();
    if (!clip) {
      setErrorMsg(voice.error || "Rekaman gagal.");
      setPhase("error");
      return;
    }
    try {
      const res = await voiceAssistant.mutateAsync(clip);
      setTranscript(res.transcript || "");
      setReply(res.reply);
      setKind(res.kind);
      setPhase("done");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Transkripsi gagal.");
      setPhase("error");
    }
  }, [voice, voiceAssistant]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    (async () => {
      const ok = await voice.start();
      if (ok) {
        setPhase("recording");
      } else {
        setErrorMsg(voice.error || "Tidak bisa mengakses mikrofon.");
        setPhase("error");
      }
    })();
    // Stop any in-progress recording if the user leaves before finishing,
    // so the mic/audio session is released promptly.
    return () => {
      voice.stop().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const secs = Math.floor(voice.durationMs / 1000);
  const timeLabel = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(
    secs % 60,
  ).padStart(2, "0")}`;

  const isTxn = kind === "transaction";

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top + 12 },
      ]}
    >
      <Stack.Screen options={{ headerShown: false, title: "Catat Suara" }} />

      <Pressable
        onPress={() => router.back()}
        style={styles.close}
        hitSlop={12}
      >
        <Feather name="x" size={26} color={colors.mutedForeground} />
      </Pressable>

      <View style={styles.center}>
        {phase === "recording" ? (
          <>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              Sedang mendengarkan...
            </Text>
            <Text style={[styles.timer, { color: colors.foreground }]}>
              {timeLabel}
            </Text>
            <Pressable
              onPress={finish}
              style={[styles.recBtn, { backgroundColor: colors.destructive }]}
            >
              <Feather name="square" size={34} color="#fff" />
            </Pressable>
            <Text style={[styles.tapHint, { color: colors.mutedForeground }]}>
              Ketuk untuk berhenti & simpan
            </Text>
          </>
        ) : null}

        {phase === "processing" ? (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.hint, { color: colors.mutedForeground, marginTop: 16 }]}>
              Memproses suara...
            </Text>
          </>
        ) : null}

        {phase === "done" ? (
          <View style={styles.result}>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: isTxn ? colors.primary : colors.card,
                  borderColor: isTxn ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name={isTxn ? "check-circle" : "message-circle"}
                size={16}
                color={isTxn ? colors.primaryForeground : colors.foreground}
              />
              <Text
                style={[
                  styles.badgeText,
                  { color: isTxn ? colors.primaryForeground : colors.foreground },
                ]}
              >
                {isTxn ? "Transaksi tercatat" : "Jawaban"}
              </Text>
            </View>

            {transcript ? (
              <Text style={[styles.transcript, { color: colors.mutedForeground }]}>
                “{transcript}”
              </Text>
            ) : null}
            <Text style={[styles.reply, { color: colors.foreground }]}>
              {reply}
            </Text>

            <Pressable
              onPress={() => router.back()}
              style={[styles.doneBtn, { backgroundColor: colors.primary }]}
            >
              <Text
                style={[styles.doneBtnText, { color: colors.primaryForeground }]}
              >
                Selesai
              </Text>
            </Pressable>
          </View>
        ) : null}

        {phase === "error" ? (
          <View style={styles.result}>
            <Feather name="alert-triangle" size={36} color={colors.destructive} />
            <Text style={[styles.reply, { color: colors.foreground, textAlign: "center" }]}>
              {errorMsg}
            </Text>
            <Pressable
              onPress={() => router.back()}
              style={[styles.doneBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth }]}
            >
              <Text style={[styles.doneBtnText, { color: colors.foreground }]}>
                Tutup
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24 },
  close: { alignSelf: "flex-end", padding: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  hint: { fontFamily: "Inter_500Medium", fontSize: 16 },
  timer: {
    fontFamily: "Inter_700Bold",
    fontSize: 52,
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
  recBtn: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  tapHint: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 8 },
  result: { alignItems: "center", gap: 16, width: "100%" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  transcript: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    fontStyle: "italic",
    textAlign: "center",
  },
  reply: {
    fontFamily: "Inter_500Medium",
    fontSize: 18,
    lineHeight: 26,
    textAlign: "center",
  },
  doneBtn: {
    marginTop: 8,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 99,
  },
  doneBtnText: { fontFamily: "Inter_700Bold", fontSize: 16 },
});
