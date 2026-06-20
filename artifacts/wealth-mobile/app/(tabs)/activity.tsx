import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TransactionRow } from "@/components/TransactionRow";
import { Card } from "@/components/ui";
import { TYPES, type TxType } from "@/constants/transactions";
import { useColors } from "@/hooks/useColors";
import {
  useAccounts,
  usePortfolioLive,
  usePrices,
  useTransactions,
  type Account,
  type PortfolioPosition,
  type Transaction,
} from "@/lib/api";
import { compactIdr, formatPct } from "@/lib/format";

type Tab = "transactions" | "holdings" | "accounts";
type Filter = "all" | TxType;

const TABS: { id: Tab; label: string }[] = [
  { id: "transactions", label: "Transaksi" },
  { id: "holdings", label: "Aset" },
  { id: "accounts", label: "Akun" },
];

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Semua" },
  ...TYPES.map((t) => ({ id: t.id as Filter, label: t.label })),
];

function StateBlock({
  loading,
  error,
  empty,
  emptyText,
  onRetry,
}: {
  loading?: boolean;
  error?: boolean;
  empty?: boolean;
  emptyText: string;
  onRetry?: () => void;
}) {
  const colors = useColors();
  if (loading)
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  if (error)
    return (
      <View style={styles.stateBox}>
        <Feather name="wifi-off" size={26} color={colors.mutedForeground} />
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          Gagal memuat data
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
  if (empty)
    return (
      <View style={styles.stateBox}>
        <Feather name="inbox" size={28} color={colors.mutedForeground} />
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          {emptyText}
        </Text>
      </View>
    );
  return null;
}

function HoldingRow({
  position,
}: {
  position: PortfolioPosition;
}) {
  const colors = useColors();
  const value = Number(position.current_value_idr) || Number(position.total_invested_idr) || 0;
  const pnl = Number(position.unrealized_pnl_idr) || 0;
  const invested = Number(position.total_invested_idr) || 0;
  const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
  const up = pnl >= 0;

  return (
    <View style={[styles.row, { borderTopColor: colors.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
        <Feather name="trending-up" size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={1}>
          {position.symbol || position.asset_name || "Aset"}
        </Text>
        <Text style={[styles.rowSub, { color: colors.mutedForeground }]} numberOfLines={1}>
          {position.quantity != null ? `${position.quantity} unit` : ""}
          {position.asset_type ? ` · ${position.asset_type}` : ""}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={[styles.rowValue, { color: colors.foreground }]}>
          {compactIdr(value)}
        </Text>
        <Text style={[styles.rowChange, { color: up ? colors.income : colors.expense }]}>
          {formatPct(pnlPct, 1)}
        </Text>
      </View>
    </View>
  );
}

function AccountRow({ account, rate }: { account: Account; rate: number }) {
  const colors = useColors();
  const balanceIdr =
    Number(account.balance_idr) > 0
      ? Number(account.balance_idr)
      : Number(account.balance || 0) * rate;
  return (
    <View style={[styles.row, { borderTopColor: colors.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
        <Feather name="credit-card" size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={1}>
          {account.name}
        </Text>
        <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
          {account.type || "Akun"} · {account.currency}
        </Text>
      </View>
      <Text style={[styles.rowValue, { color: colors.foreground }]}>
        {compactIdr(balanceIdr)}
      </Text>
    </View>
  );
}

export default function ActivityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("transactions");
  const [filter, setFilter] = useState<Filter>("all");

  const txQ = useTransactions({
    limit: 500,
    ...(filter !== "all" ? { type: filter } : {}),
  });
  const holdingsQ = usePortfolioLive();
  const accountsQ = useAccounts();
  const pricesQ = usePrices();

  const transactions: Transaction[] = txQ.data?.data ?? [];
  const livePortfolio = pricesQ.data?.portfolio ?? [];
  const holdings =
    livePortfolio.length > 0 ? livePortfolio : holdingsQ.data?.data ?? [];
  const accounts: Account[] = accountsQ.data?.data ?? [];
  const fxRates: Record<string, number> = { IDR: 1, ...(pricesQ.data?.fxRates ?? {}) };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16 }}>
        <Text style={[styles.heading, { color: colors.foreground }]}>Aktivitas</Text>
      </View>

      <View style={[styles.segment, { backgroundColor: colors.secondary }]}>
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <Pressable
              key={t.id}
              testID={`tab-${t.id}`}
              onPress={() => setTab(t.id)}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: colors.card },
              ]}
            >
              <Text
                style={{
                  fontFamily: active ? "Inter_600SemiBold" : "Inter_500Medium",
                  fontSize: 13.5,
                  color: active ? colors.foreground : colors.mutedForeground,
                }}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === "transactions" ? (
        <>
          <View style={styles.filterBar}>
            <FlatList
              horizontal
              data={FILTERS}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
              renderItem={({ item }) => {
                const active = item.id === filter;
                return (
                  <Pressable
                    testID={`filter-${item.id}`}
                    onPress={() => setFilter(item.id)}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: active ? "Inter_600SemiBold" : "Inter_500Medium",
                        fontSize: 13.5,
                        color: active ? colors.primaryForeground : colors.mutedForeground,
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>

          <StateBlock
            loading={txQ.isLoading}
            error={txQ.isError}
            emptyText="Belum ada transaksi"
            onRetry={txQ.refetch}
          />
          {!txQ.isLoading && !txQ.isError ? (
            <FlatList
              data={transactions}
              keyExtractor={(item, i) => String(item.id) + i}
              onRefresh={txQ.refetch}
              refreshing={txQ.isRefetching}
              scrollEnabled={transactions.length > 0}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingBottom: insets.bottom + 100,
                flexGrow: 1,
              }}
              ItemSeparatorComponent={() => (
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: colors.border,
                  }}
                />
              )}
              ListEmptyComponent={
                <View style={styles.stateBox}>
                  <Feather name="inbox" size={28} color={colors.mutedForeground} />
                  <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
                    Belum ada transaksi
                  </Text>
                </View>
              }
              renderItem={({ item }) => <TransactionRow tx={item} />}
            />
          ) : null}
        </>
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: 16,
            paddingBottom: insets.bottom + 100,
          }}
          showsVerticalScrollIndicator={false}
        >
          {tab === "holdings" ? (
            <Card style={{ paddingVertical: 4 }}>
              <StateBlock
                loading={holdingsQ.isLoading && pricesQ.isLoading}
                empty={holdings.length === 0}
                emptyText="Belum ada aset"
                onRetry={() => {
                  holdingsQ.refetch();
                  pricesQ.refetch();
                }}
              />
              {holdings.map((p, i) => (
                <View key={String(p.asset_id ?? p.symbol ?? i)} style={i === 0 ? { borderTopWidth: 0 } : undefined}>
                  <HoldingRow position={p} />
                </View>
              ))}
            </Card>
          ) : (
            <Card style={{ paddingVertical: 4 }}>
              <StateBlock
                loading={accountsQ.isLoading}
                error={accountsQ.isError}
                empty={accounts.length === 0}
                emptyText="Belum ada akun"
                onRetry={accountsQ.refetch}
              />
              {accounts.map((a, i) => (
                <View key={String(a.id ?? i)} style={i === 0 ? { borderTopWidth: 0 } : undefined}>
                  <AccountRow account={a} rate={Number(fxRates[a.currency || "IDR"]) || 1} />
                </View>
              ))}
            </Card>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.4,
  },
  segment: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 14,
    padding: 4,
    borderRadius: 12,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 9,
  },
  filterBar: {
    marginTop: 14,
    marginBottom: 6,
  },
  chip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  rowSub: { fontFamily: "Inter_400Regular", fontSize: 12.5, marginTop: 2 },
  rowValue: { fontFamily: "Inter_700Bold", fontSize: 14 },
  rowChange: { fontFamily: "Inter_600SemiBold", fontSize: 12.5, marginTop: 2 },
  stateBox: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 50,
  },
  stateText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
});
