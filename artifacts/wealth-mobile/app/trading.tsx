import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { ScreenScaffold, StateBox } from "@/components/ScreenScaffold";
import { Card } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import {
  useFxLive,
  useTradeMatches,
  useWatchlist,
  type FxRate,
  type WatchlistItem,
} from "@/lib/api";
import { compactIdr, formatPct } from "@/lib/format";

function WatchRow({ item }: { item: WatchlistItem }) {
  const colors = useColors();
  const up = (item.changePct ?? 0) >= 0;
  return (
    <View style={[styles.watchRow, { borderTopColor: colors.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.symbol, { color: colors.foreground }]}>{item.symbol}</Text>
        {item.sentiment?.label ? (
          <Text style={[styles.sentiment, { color: colors.mutedForeground }]}>
            {item.sentiment.label}
          </Text>
        ) : null}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={[styles.price, { color: colors.foreground }]}>
          {item.currency === "IDR"
            ? compactIdr(item.price)
            : `${item.price?.toLocaleString()} ${item.currency ?? ""}`}
        </Text>
        <Text style={[styles.change, { color: up ? colors.income : colors.expense }]}>
          {formatPct(item.changePct ?? 0, 2)}
        </Text>
      </View>
    </View>
  );
}

export default function TradingScreen() {
  const colors = useColors();
  const watch = useWatchlist();
  const fx = useFxLive();
  const matches = useTradeMatches();

  const watchlist = watch.data?.watchlist ?? [];
  const rates = fx.data?.rates ?? {};
  const rateEntries = Object.entries(rates) as [string, FxRate][];
  const stats = matches.data?.stats;

  return (
    <ScreenScaffold
      title="Pusat Trading"
      subtitle="Saham, kurs FX & performa"
      refreshing={watch.isRefetching || fx.isRefetching}
      onRefresh={() => {
        watch.refetch();
        fx.refetch();
        matches.refetch();
      }}
    >
      {stats ? (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Card style={{ flex: 1 }}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              P&L terealisasi
            </Text>
            <Text
              style={[
                styles.statValue,
                { color: stats.totalRealized >= 0 ? colors.income : colors.expense },
              ]}
            >
              {compactIdr(stats.totalRealized)}
            </Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
              Win rate
            </Text>
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {Math.round(stats.winRate ?? 0)}%
            </Text>
          </Card>
        </View>
      ) : null}

      <Card>
        <View style={styles.cardHead}>
          <Feather name="trending-up" size={16} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
            Watchlist & rekomendasi
          </Text>
        </View>
        <StateBox
          loading={watch.isLoading}
          error={watch.isError}
          empty={watchlist.length === 0}
          emptyText="Watchlist belum tersedia"
          onRetry={watch.refetch}
        >
          <View style={{ marginTop: 4 }}>
            {watchlist.map((item, i) => (
              <View key={item.symbol} style={i === 0 ? { marginTop: 8 } : undefined}>
                <WatchRow item={item} />
              </View>
            ))}
          </View>
        </StateBox>
      </Card>

      <Card>
        <View style={styles.cardHead}>
          <Feather name="refresh-cw" size={16} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
            Kurs valuta (per IDR)
          </Text>
        </View>
        <StateBox
          loading={fx.isLoading}
          error={fx.isError}
          empty={rateEntries.length === 0}
          emptyText="Kurs belum tersedia"
          onRetry={fx.refetch}
        >
          <View style={{ marginTop: 8 }}>
            {rateEntries.map(([ccy, r], i) => {
              const up = (r.changePct ?? 0) >= 0;
              return (
                <View
                  key={ccy}
                  style={[
                    styles.fxRow,
                    {
                      borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                      borderTopColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.fxCcy, { color: colors.foreground }]}>{ccy}</Text>
                  <Text style={[styles.fxRate, { color: colors.mutedForeground }]}>
                    Rp {Math.round(r.ratePer1 || r.rate).toLocaleString("id-ID")}
                  </Text>
                  <View style={styles.fxChange}>
                    <Feather
                      name={up ? "arrow-up-right" : "arrow-down-right"}
                      size={13}
                      color={up ? colors.income : colors.expense}
                    />
                    <Text
                      style={[
                        styles.fxChangeText,
                        { color: up ? colors.income : colors.expense },
                      ]}
                    >
                      {formatPct(r.changePct ?? 0, 2)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </StateBox>
      </Card>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  statLabel: { fontFamily: "Inter_500Medium", fontSize: 12.5 },
  statValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    marginTop: 6,
    letterSpacing: -0.3,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 16 },
  watchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  symbol: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  sentiment: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  price: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  change: { fontFamily: "Inter_600SemiBold", fontSize: 12.5, marginTop: 2 },
  fxRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12 },
  fxCcy: { fontFamily: "Inter_600SemiBold", fontSize: 14.5, width: 56 },
  fxRate: { fontFamily: "Inter_500Medium", fontSize: 14, flex: 1 },
  fxChange: { flexDirection: "row", alignItems: "center", gap: 4 },
  fxChangeText: { fontFamily: "Inter_600SemiBold", fontSize: 12.5 },
});
