import { Feather } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useAssistant, useVoiceAssistant } from "@/lib/api";
import { useVoiceCapture } from "@/lib/useVoiceCapture";

interface Msg {
  id: string;
  role: "user" | "assistant";
  text: string;
  kind?: string;
}

const SUGGESTIONS = [
  "keluar 50rb makan siang",
  "masuk gaji 8jt",
  "beli BBCA 100 @ 9500",
];

let counter = 0;
const uid = () => `${Date.now()}-${counter++}`;

function Bubble({ msg }: { msg: Msg }) {
  const colors = useColors();
  const isUser = msg.role === "user";
  const isTxn = msg.kind === "transaction";

  return (
    <View
      style={{
        alignSelf: isUser ? "flex-end" : "flex-start",
        maxWidth: "85%",
      }}
    >
      <View
        style={{
          backgroundColor: isUser ? colors.primary : colors.card,
          borderWidth: isUser ? 0 : StyleSheet.hairlineWidth,
          borderColor: isTxn ? colors.primary : colors.border,
          borderRadius: 18,
          borderBottomRightRadius: isUser ? 4 : 18,
          borderBottomLeftRadius: isUser ? 18 : 4,
          paddingHorizontal: 14,
          paddingVertical: 10,
        }}
      >
        {isTxn ? (
          <View style={styles.txnTag}>
            <Feather name="check-circle" size={13} color={colors.primary} />
            <Text style={[styles.txnTagText, { color: colors.primary }]}>
              Tercatat
            </Text>
          </View>
        ) : null}
        <Text
          style={{
            fontFamily: "Inter_500Medium",
            fontSize: 15,
            lineHeight: 21,
            color: isUser ? colors.primaryForeground : colors.foreground,
          }}
        >
          {msg.text}
        </Text>
      </View>
    </View>
  );
}

function TypingDots() {
  const colors = useColors();
  return (
    <View
      style={{
        alignSelf: "flex-start",
        backgroundColor: colors.card,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        borderRadius: 18,
        borderBottomLeftRadius: 4,
        paddingHorizontal: 16,
        paddingVertical: 14,
      }}
    >
      <ActivityIndicator size="small" color={colors.mutedForeground} />
    </View>
  );
}

export default function AssistantScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const assistant = useAssistant();
  const voiceAssistant = useVoiceAssistant();
  const voice = useVoiceCapture();
  const listRef = useRef<FlatList<Msg>>(null);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: "greeting",
      role: "assistant",
      text: "Halo! Aku asisten WealthFolio. Ketik transaksimu dengan bahasa biasa dan aku catat otomatis — atau tanya apa saja soal keuanganmu.",
    },
  ]);

  const scrollToEnd = () =>
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || assistant.isPending) return;
    setInput("");
    setMessages((m) => [...m, { id: uid(), role: "user", text: trimmed }]);
    scrollToEnd();
    try {
      const res = await assistant.mutateAsync(trimmed);
      setMessages((m) => [
        ...m,
        { id: uid(), role: "assistant", text: res.reply, kind: res.kind },
      ]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: "assistant",
          text: e instanceof Error ? e.message : "Maaf, terjadi kesalahan.",
        },
      ]);
    }
    scrollToEnd();
  };

  const handleMic = async () => {
    if (voice.isRecording) {
      const clip = await voice.stop();
      if (!clip) {
        if (voice.error) {
          setMessages((m) => [
            ...m,
            { id: uid(), role: "assistant", text: voice.error as string },
          ]);
        }
        return;
      }
      setMessages((m) => [
        ...m,
        { id: uid(), role: "user", text: "🎤 (rekaman suara)" },
      ]);
      scrollToEnd();
      try {
        const res = await voiceAssistant.mutateAsync(clip);
        setMessages((m) => [
          ...m,
          ...(res.transcript
            ? [{ id: uid(), role: "user" as const, text: res.transcript }]
            : []),
          { id: uid(), role: "assistant", text: res.reply, kind: res.kind },
        ]);
      } catch (e) {
        setMessages((m) => [
          ...m,
          {
            id: uid(),
            role: "assistant",
            text: e instanceof Error ? e.message : "Maaf, transkripsi gagal.",
          },
        ]);
      }
      scrollToEnd();
    } else {
      await voice.start();
    }
  };

  const voiceBusy = voiceAssistant.isPending;
  const canSend = Boolean(input.trim()) && !assistant.isPending;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 16,
          paddingBottom: 8,
        }}
      >
        <Text style={[styles.title, { color: colors.foreground }]}>
          AI Assistant
        </Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Catat & tanya lewat chat
        </Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.bottom + 60}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          onContentSizeChange={scrollToEnd}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => <Bubble msg={item} />}
          ListFooterComponent={assistant.isPending ? <TypingDots /> : null}
        />

        {messages.length <= 1 ? (
          <View style={styles.suggestRow}>
            {SUGGESTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => send(s)}
                style={({ pressed }) => [
                  styles.suggestChip,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text
                  style={{
                    color: colors.mutedForeground,
                    fontFamily: "Inter_500Medium",
                    fontSize: 12.5,
                  }}
                >
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View
          style={[
            styles.inputBar,
            {
              borderTopColor: colors.border,
              backgroundColor: colors.background,
              paddingBottom: insets.bottom + 72,
            },
          ]}
        >
          <Pressable
            testID="assistant-mic"
            onPress={handleMic}
            disabled={voiceBusy}
            style={[
              styles.micBtn,
              {
                backgroundColor: voice.isRecording
                  ? colors.destructive ?? colors.primary
                  : colors.card,
                borderColor: voice.isRecording
                  ? colors.destructive ?? colors.primary
                  : colors.border,
              },
            ]}
          >
            {voiceBusy ? (
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            ) : (
              <Feather
                name={voice.isRecording ? "square" : "mic"}
                size={20}
                color={
                  voice.isRecording
                    ? colors.primaryForeground
                    : colors.foreground
                }
              />
            )}
          </Pressable>
          <TextInput
            testID="assistant-input"
            value={input}
            onChangeText={setInput}
            placeholder="Tulis transaksi atau pertanyaan..."
            placeholderTextColor={colors.mutedForeground}
            style={[
              styles.input,
              {
                backgroundColor: colors.input,
                color: colors.foreground,
                borderColor: colors.border,
                borderRadius: 22,
              },
            ]}
            onSubmitEditing={() => send(input)}
            returnKeyType="send"
            multiline
          />
          <Pressable
            testID="assistant-send"
            onPress={() => send(input)}
            disabled={!canSend}
            style={[
              styles.sendBtn,
              { backgroundColor: canSend ? colors.primary : colors.muted },
            ]}
          >
            <Feather
              name="arrow-up"
              size={20}
              color={canSend ? colors.primaryForeground : colors.mutedForeground}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.4,
  },
  sub: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    marginTop: 4,
  },
  txnTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 5,
  },
  txnTagText: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  suggestRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  suggestChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: StyleSheet.hairlineWidth,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
  },
});
