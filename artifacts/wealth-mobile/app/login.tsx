import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { FieldLabel, PrimaryButton } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const { signIn, signInDemo, configured } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (!email || !password) {
      setError("Masukkan email dan password.");
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  };

  const onDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      await signInDemo();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal masuk demo.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <KeyboardAwareScrollViewCompat
        bottomOffset={24}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 24,
          paddingTop: insets.top + 40,
          paddingBottom: insets.bottom + 40,
        }}
      >
        <LinearGradient
          colors={[colors.primary, colors.accent]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.logo}
        >
          <Feather name="trending-up" size={30} color="#ffffff" />
        </LinearGradient>

        <Text style={[styles.title, { color: colors.foreground }]}>
          WealthFolio
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Catat transaksimu, pantau kekayaanmu.
        </Text>

        <View style={{ marginTop: 36, gap: 18 }}>
          <View>
            <FieldLabel>Email</FieldLabel>
            <TextInput
              testID="email-input"
              value={email}
              onChangeText={setEmail}
              placeholder="you@email.com"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              style={[
                styles.input,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                  color: colors.foreground,
                  borderRadius: colors.radius,
                },
              ]}
            />
          </View>

          <View>
            <FieldLabel>Password</FieldLabel>
            <TextInput
              testID="password-input"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              autoCapitalize="none"
              style={[
                styles.input,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                  color: colors.foreground,
                  borderRadius: colors.radius,
                },
              ]}
            />
          </View>

          {error ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: colors.destructive + "1a",
                  borderRadius: colors.radius,
                },
              ]}
            >
              <Feather name="alert-circle" size={16} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>
                {error}
              </Text>
            </View>
          ) : null}

          <View style={{ marginTop: 6 }}>
            <PrimaryButton
              label="Masuk"
              icon="log-in"
              onPress={onSubmit}
              loading={loading}
            />
          </View>

          {!configured ? (
            <View style={{ gap: 12, marginTop: 2 }}>
              <Pressable
                onPress={onDemo}
                disabled={demoLoading}
                style={({ pressed }) => [
                  styles.demoBtn,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                    borderRadius: colors.radius * 1.5,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                {demoLoading ? (
                  <ActivityIndicator color={colors.foreground} />
                ) : (
                  <>
                    <Feather name="eye" size={18} color={colors.foreground} />
                    <Text
                      style={[styles.demoBtnLabel, { color: colors.foreground }]}
                    >
                      Masuk demo (lihat UI)
                    </Text>
                  </>
                )}
              </Pressable>
              <Text style={[styles.note, { color: colors.mutedForeground }]}>
                Supabase belum dikonfigurasi. Mode demo hanya untuk melihat
                tampilan — datanya akan kosong sampai kredensial Supabase
                ditambahkan.
              </Text>
            </View>
          ) : null}
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 30,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    marginTop: 6,
  },
  input: {
    height: 52,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
  },
  errorText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13.5,
    flex: 1,
  },
  note: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 19,
  },
  demoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 54,
    borderWidth: StyleSheet.hairlineWidth,
  },
  demoBtnLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
  },
});
