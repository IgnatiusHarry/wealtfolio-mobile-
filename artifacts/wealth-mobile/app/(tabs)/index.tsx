import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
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

import { TransactionRow } from "@/components/TransactionRow";
import { Card } from "@/components/ui";
import { formatAmount } from "@/constants/transactions";
import { useColors } from "@/hooks/useColors";
import { useNetWorth, useTransactions, type Transaction } from "@/lib/api";

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(): string {
  return new Date().toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
}

function compactIdr(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2)} M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)} jt`;
  if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(0)} rb`;
  return `${sign}Rp ${abs.toFixed(0)}`;
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { data, isLoading, isError, refetch, isRefetching } = useTransactions({
    limit: 200,
  });
  const nw = useNetWorth();

  const onRefresh = () => {
    refetch();
    nw.refetch();
  };

  const transactions: Transaction[] = data?.data ?? [];

  const { income, expense } = useMemo(() => {
    const month = currentMonth();
    let inc = 0;
    let exp = 0;
    for (const t of transactions) {
      if (!t.date?.startsWith(month)) continue;
      const idr = Number(t.amount_idr) || Number(t.amount) || 0;
      const type = (t.type || "").toLowerCase();
      if (type === "inflow") inc += idr;
      else if (type === "outflow") exp += idr;
    }
    return { income: inc, expense: exp };
  }, [transactions]);

  const net = income - expense;
  const recent = transactions.slice(0, 8);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 110,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.mutedForeground}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
              {monthLabel()}
            </Text>
            <Text style={[styles.appName, { color: colors.foreground }]}>
              WealthFolio
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/settings")}
            hitSlop={10}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Feather name="settings" size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 16 }}>
          <LinearGradient
            colors={["#1f2a08", "#0a0a0a"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.wealthCard,
              { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
            ]}
          >
            <Text style={styles.netLabel}>Total kekayaan</Text>
            <Text style={[styles.wealthValue, { color: colors.foreground }]}>
              {nw.isLoading ? "—" : compactIdr(nw.netWorth)}
            </Text>
            <View style={styles.returnRow}>
              <View
                style={[
                  styles.returnBadge,
                  {
                    backgroundColor:
                      nw.pnl >= 0 ? "rgba(74,222,128,0.16)" : "rgba(248,113,113,0.16)",
                  },
                ]}
              >
                <Feather
                  name={nw.pnl >= 0 ? "trending-up" : "trending-down"}
                  size={13}
                  color={nw.pnl >= 0 ? colors.income : colors.expense}
                />
                <Text
                  style={[
                    styles.returnText,
                    { color: nw.pnl >= 0 ? colors.income : colors.expense },
                  ]}
                >
                  {nw.pnl >= 0 ? "+" : ""}
                  {nw.returnPct.toFixed(2)}%
                </Text>
              </View>
              <Text style={styles.returnSub}>imbal hasil all-time</Text>
            </View>
          </LinearGradient>

          <View style={styles.kpiRow}>
            <Card style={styles.kpiCard}>
              <View style={[styles.kpiIcon, { backgroundColor: colors.secondary }]}>
                <Feather name="credit-card" size={15} color={colors.primary} />
              </View>
              <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>
                Kas
              </Text>
              <Text style={[styles.kpiValue, { color: colors.foreground }]}>
                {nw.isLoading ? "—" : compactIdr(nw.cash)}
              </Text>
              <Text style={[styles.kpiSub, { color: colors.mutedForeground }]}>
                {nw.accountsCount} akun
              </Text>
            </Card>
            <Card style={styles.kpiCard}>
              <View style={[styles.kpiIcon, { backgroundColor: colors.secondary }]}>
                <Feather name="bar-chart-2" size={15} color={colors.primary} />
              </View>
              <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>
                Investasi
              </Text>
              <Text style={[styles.kpiValue, { color: colors.foreground }]}>
                {nw.isLoading ? "—" : compactIdr(nw.invested)}
              </Text>
              <Text style={[styles.kpiSub, { color: colors.mutedForeground }]}>
                {nw.positionsCount} posisi
              </Text>
            </Card>
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, marginTop: 12 }}>
          <LinearGradient
            colors={["#1b1b1d", "#0a0a0a"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.netCard,
              { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
            ]}
          >
            <Text style={styles.netLabel}>Arus kas bulan ini</Text>
            <Text style={[styles.netValue, { color: colors.primary }]}>
              {net >= 0 ? "+" : "-"}
              {formatAmount(Math.abs(net), "IDR")}
            </Text>

            <View style={styles.netSplit}>
              <View style={styles.netSplitItem}>
                <View style={styles.netDot}>
                  <Feather name="arrow-down-left" size={13} color="#ffffff" />
                </View>
                <View>
                  <Text style={styles.netSplitLabel}>Masuk</Text>
                  <Text style={styles.netSplitValue}>
                    {formatAmount(income, "IDR")}
                  </Text>
                </View>
              </View>
              <View style={styles.netSplitItem}>
                <View style={styles.netDot}>
                  <Feather name="arrow-up-right" size={13} color="#ffffff" />
                </View>
                <View>
                  <Text style={styles.netSplitLabel}>Keluar</Text>
                  <Text style={styles.netSplitValue}>
                    {formatAmount(expense, "IDR")}
                  </Text>
                </View>
              </View>
            </View>
          </LinearGradient>
        </View>

        <Pressable
          onPress={() => router.push("/add")}
          style={({ pressed }) => [
            styles.quickAdd,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.quickAddIcon, { backgroundColor: colors.primary }]}>
            <Feather name="plus" size={20} color={colors.primaryForeground} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.quickAddTitle, { color: colors.foreground }]}>
              Catat transaksi
            </Text>
            <Text style={[styles.quickAddSub, { color: colors.mutedForeground }]}>
              Pemasukan, pengeluaran, atau investasi
            </Text>
          </View>
          <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Transaksi terbaru
          </Text>
          <Pressable onPress={() => router.push("/activity")} hitSlop={8}>
            <Text style={{ fontFamily: "Inter_600SemiBold", color: colors.primary }}>
              Semua
            </Text>
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 16 }}>
          <Card style={{ paddingVertical: 4 }}>
            {isLoading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : isError ? (
              <View style={styles.stateBox}>
                <Feather name="wifi-off" size={22} color={colors.mutedForeground} />
                <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
                  Gagal memuat data
                </Text>
                <Pressable onPress={() => refetch()}>
                  <Text style={{ fontFamily: "Inter_600SemiBold", color: colors.primary }}>
                    Coba lagi
                  </Text>
                </Pressable>
              </View>
            ) : recent.length === 0 ? (
              <View style={styles.stateBox}>
                <Feather name="inbox" size={24} color={colors.mutedForeground} />
                <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
                  Belum ada transaksi
                </Text>
              </View>
            ) : (
              recent.map((tx, i) => (
                <View key={String(tx.id) + i}>
                  {i > 0 ? (
                    <View
                      style={{
                        height: StyleSheet.hairlineWidth,
                        backgroundColor: colors.border,
                      }}
                    />
                  ) : null}
                  <TransactionRow tx={tx} />
                </View>
              ))
            )}
          </Card>
        </View>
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
    paddingBottom: 16,
  },
  greeting: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    textTransform: "capitalize",
  },
  appName: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    letterSpacing: -0.4,
    marginTop: 2,
  },
  wealthCard: {
    borderRadius: 22,
    padding: 20,
  },
  wealthValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 34,
    marginTop: 6,
    letterSpacing: -0.6,
  },
  returnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  returnBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  returnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
  },
  returnSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: "rgba(255,255,255,0.55)",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  kpiCard: {
    flex: 1,
  },
  kpiIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  kpiLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 12.5,
  },
  kpiValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    marginTop: 3,
    letterSpacing: -0.3,
  },
  kpiSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 11.5,
    marginTop: 2,
  },
  netCard: {
    borderRadius: 22,
    padding: 20,
  },
  netLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
  },
  netValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 32,
    color: "#ffffff",
    marginTop: 6,
    letterSpacing: -0.5,
  },
  netSplit: {
    flexDirection: "row",
    gap: 22,
    marginTop: 20,
  },
  netSplitItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  netDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  netSplitLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: "rgba(255,255,255,0.8)",
  },
  netSplitValue: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13.5,
    color: "#ffffff",
  },
  quickAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickAddIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  quickAddTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15.5,
  },
  quickAddSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 12.5,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginTop: 26,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 17,
  },
  stateBox: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 36,
  },
  stateText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
});
