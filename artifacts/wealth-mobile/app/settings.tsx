import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, FieldLabel, SelectField } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import {
  useModels,
  useSettings,
  useTelegramConnect,
  useTelegramDisconnect,
  useTelegramStatus,
  useUpdateSettings,
} from "@/lib/api";

const CURRENCIES = ["IDR", "USD", "EUR", "SGD", "JPY"];

function SectionTitle({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
      {children}
    </Text>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const settingsQ = useSettings();
  const updateSettings = useUpdateSettings();
  const modelsQ = useModels();
  const tgStatus = useTelegramStatus();
  const tgConnect = useTelegramConnect();
  const tgDisconnect = useTelegramDisconnect();

  const settings = settingsQ.data?.settings;
  const currency = settings?.currency ?? "IDR";
  const aiModel = settings?.aiModel ?? "";

  const modelOptions = useMemo(() => {
    const ids: string[] = [];
    for (const p of modelsQ.data?.providers ?? []) {
      for (const m of p.models ?? []) ids.push(m.id);
    }
    return ids;
  }, [modelsQ.data]);

  const tgConnection = tgStatus.data?.connection;
  const tgActive = Boolean(tgConnection?.is_active);
  const tgCode = tgConnection?.link_code;
  const tgStartLink = tgStatus.data?.links?.telegramStart;

  const onSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Feather name="chevron-left" size={26} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>Pengaturan</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 40,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Feather name="user" size={22} color={colors.primaryForeground} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
              {user?.email ?? "Tamu"}
            </Text>
            <Text style={[styles.role, { color: colors.mutedForeground }]}>
              Akun terhubung
            </Text>
          </View>
        </Card>

        {/* Preferences */}
        <View>
          <SectionTitle>Preferensi</SectionTitle>
          <Card style={{ gap: 16 }}>
            <View>
              <FieldLabel>Mata uang utama</FieldLabel>
              <SelectField
                title="Mata uang"
                value={currency}
                options={CURRENCIES}
                onChange={(v) => updateSettings.mutate({ currency: v })}
              />
            </View>
            <View style={styles.staticRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Feather name="moon" size={18} color={colors.mutedForeground} />
                <Text style={[styles.staticLabel, { color: colors.foreground }]}>
                  Tema gelap
                </Text>
              </View>
              <Text style={[styles.staticValue, { color: colors.mutedForeground }]}>
                Aktif
              </Text>
            </View>
          </Card>
        </View>

        {/* AI model */}
        <View>
          <SectionTitle>Model AI</SectionTitle>
          <Card style={{ gap: 12 }}>
            {modelsQ.isLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : modelOptions.length > 0 ? (
              <View>
                <FieldLabel>Model asisten</FieldLabel>
                <SelectField
                  title="Pilih model"
                  value={aiModel}
                  placeholder="Default server"
                  options={modelOptions}
                  onChange={(v) => updateSettings.mutate({ aiModel: v })}
                />
              </View>
            ) : (
              <Text style={[styles.muted, { color: colors.mutedForeground }]}>
                Tidak ada model AI yang dikonfigurasi di server.
              </Text>
            )}
          </Card>
        </View>

        {/* Telegram */}
        <View>
          <SectionTitle>Telegram</SectionTitle>
          <Card style={{ gap: 12 }}>
            {tgStatus.isLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <View style={styles.staticRow}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Feather name="send" size={18} color={colors.primary} />
                    <Text style={[styles.staticLabel, { color: colors.foreground }]}>
                      Status
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          (tgActive ? colors.income : colors.mutedForeground) + "22",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: tgActive ? colors.income : colors.mutedForeground },
                      ]}
                    >
                      {tgActive ? "Terhubung" : "Belum terhubung"}
                    </Text>
                  </View>
                </View>

                {tgCode ? (
                  <View style={[styles.codeBox, { backgroundColor: colors.secondary }]}>
                    <View>
                      <Text style={[styles.codeLabel, { color: colors.mutedForeground }]}>
                        Kode tautan
                      </Text>
                      <Text style={[styles.codeValue, { color: colors.foreground }]}>
                        {tgCode}
                      </Text>
                    </View>
                    <Feather name="hash" size={18} color={colors.mutedForeground} />
                  </View>
                ) : null}

                {tgStartLink ? (
                  <Text style={[styles.muted, { color: colors.mutedForeground }]}>
                    Buka bot Telegram lalu kirim kode di atas untuk menautkan akun.
                  </Text>
                ) : null}

                {tgActive ? (
                  <Pressable
                    onPress={() => tgDisconnect.mutate()}
                    style={[styles.tgBtn, { borderColor: colors.border }]}
                  >
                    {tgDisconnect.isPending ? (
                      <ActivityIndicator color={colors.destructive} />
                    ) : (
                      <Text style={[styles.tgBtnText, { color: colors.destructive }]}>
                        Putuskan tautan
                      </Text>
                    )}
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => tgConnect.mutate()}
                    style={[styles.tgBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                  >
                    {tgConnect.isPending ? (
                      <ActivityIndicator color={colors.primaryForeground} />
                    ) : (
                      <Text style={[styles.tgBtnText, { color: colors.primaryForeground }]}>
                        {tgCode ? "Buat ulang kode" : "Hubungkan Telegram"}
                      </Text>
                    )}
                  </Pressable>
                )}
              </>
            )}
          </Card>
        </View>

        <Pressable
          onPress={onSignOut}
          style={({ pressed }) => [
            styles.signOut,
            {
              backgroundColor: colors.destructive + "1a",
              borderRadius: colors.radius * 1.5,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Feather name="log-out" size={18} color={colors.destructive} />
          <Text style={[styles.signOutText, { color: colors.destructive }]}>Keluar</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontFamily: "Inter_700Bold", fontSize: 18 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  role: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 2 },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 10,
    marginLeft: 4,
  },
  staticRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  staticLabel: { fontFamily: "Inter_500Medium", fontSize: 14.5 },
  staticValue: { fontFamily: "Inter_500Medium", fontSize: 14 },
  muted: { fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 19 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  statusText: { fontFamily: "Inter_600SemiBold", fontSize: 12.5 },
  codeBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 12,
  },
  codeLabel: { fontFamily: "Inter_500Medium", fontSize: 12 },
  codeValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    letterSpacing: 2,
    marginTop: 3,
  },
  tgBtn: {
    height: 48,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  tgBtnText: { fontFamily: "Inter_700Bold", fontSize: 15 },
  signOut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    marginTop: 8,
  },
  signOutText: { fontFamily: "Inter_700Bold", fontSize: 15 },
});
