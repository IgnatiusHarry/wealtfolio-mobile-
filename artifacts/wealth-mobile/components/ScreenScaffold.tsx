import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + 8, borderBottomColor: colors.border },
      ]}
    >
      <Pressable onPress={() => router.back()} hitSlop={12}>
        <Feather name="chevron-left" size={26} color={colors.foreground} />
      </Pressable>
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? <View style={{ width: 26 }} />}
    </View>
  );
}

export function ScreenScaffold({
  title,
  subtitle,
  headerRight,
  children,
  refreshing,
  onRefresh,
}: {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={title} subtitle={subtitle} right={headerRight} />
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 40,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
              tintColor={colors.mutedForeground}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function StateBox({
  loading,
  error,
  empty,
  emptyText = "Belum ada data",
  errorText = "Gagal memuat data",
  onRetry,
  children,
}: {
  loading?: boolean;
  error?: boolean;
  empty?: boolean;
  emptyText?: string;
  errorText?: string;
  onRetry?: () => void;
  children?: React.ReactNode;
}) {
  const colors = useColors();

  if (loading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.stateBox}>
        <Feather name="wifi-off" size={24} color={colors.mutedForeground} />
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          {errorText}
        </Text>
        {onRetry ? (
          <Pressable onPress={onRetry}>
            <Text style={{ fontFamily: "Inter_600SemiBold", color: colors.primary }}>
              Coba lagi
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }
  if (empty) {
    return (
      <View style={styles.stateBox}>
        <Feather name="inbox" size={26} color={colors.mutedForeground} />
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          {emptyText}
        </Text>
      </View>
    );
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 12.5,
    marginTop: 1,
  },
  stateBox: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 40,
  },
  stateText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
});
