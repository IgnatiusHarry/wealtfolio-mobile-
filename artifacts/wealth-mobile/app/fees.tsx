import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BarChart } from "@/components/charts";
import { ScreenScaffold, StateBox } from "@/components/ScreenScaffold";
import { Card } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { useFeeSummary } from "@/lib/api";
import { compactIdr } from "@/lib/format";

export default function FeesScreen() {
  const colors = useColors();
  const { data, isLoading, isError, refetch, isRefetching } = useFeeSummary();

  const summary = data?.summary;
  const byCategory = data?.byCategory ?? [];
  const trend = data?.trend ?? [];

  const trendBars = useMemo(
    () =>
      trend.slice(-6).map((t) => ({
        label: t.month.slice(5),
        value: Number(t.total) || 0,
      })),
    [trend],
  );

  const maxCat = Math.max(1, ...byCategory.map((c) => Number(c.total) || 0));
  const isEmpty = !summary || summary.transactionCount === 0;

  return (
    <ScreenScaffold
      title="Pelacak Biaya"
      subtitle="Rincian biaya & komisi transaksi"
      refreshing={isRefetching}
      onRefresh={refetch}
    >
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Total biaya
          </Text>
          <Text style={[styles.statValue, { color: colors.expense }]}>
            {compactIdr(summary?.totalFees ?? 0)}
          </Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Rasio biaya
          </Text>
          <Text style={[styles.statValue, { color: colors.foreground }]}>
            {summary?.feeRatio ?? "0.000"}%
          </Text>
        </Card>
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Rata-rata/bulan
          </Text>
          <Text style={[styles.statValueSm, { color: colors.foreground }]}>
            {compactIdr(summary?.monthlyAvg ?? 0)}
          </Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Jumlah transaksi
          </Text>
          <Text style={[styles.statValueSm, { color: colors.foreground }]}>
            {summary?.transactionCount ?? 0}
          </Text>
        </Card>
      </View>

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>
          Tren 6 bulan
        </Text>
        <StateBox
          loading={isLoading}
          error={isError}
          empty={isEmpty || trendBars.length === 0}
          emptyText="Belum ada data biaya"
          onRetry={refetch}
        >
          <View style={{ marginTop: 14 }}>
            <BarChart data={trendBars} height={150} color={colors.expense} />
          </View>
        </StateBox>
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>
          Per kategori
        </Text>
        <StateBox
          loading={isLoading}
          error={isError}
          empty={byCategory.length === 0}
          emptyText="Belum ada data kategori"
          onRetry={refetch}
        >
          <View style={{ marginTop: 12, gap: 14 }}>
            {byCategory.map((c) => {
              const pct = (Number(c.total) / maxCat) * 100;
              return (
                <View key={c.category}>
                  <View style={styles.catHead}>
                    <Text style={[styles.catLabel, { color: colors.foreground }]}>
                      {c.category || "Lainnya"}
                    </Text>
                    <Text style={[styles.catValue, { color: colors.mutedForeground }]}>
                      {compactIdr(Number(c.total) || 0)}
                    </Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: colors.secondary }]}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${pct}%`, backgroundColor: colors.expense },
                      ]}
                    />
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
    fontSize: 22,
    marginTop: 6,
    letterSpacing: -0.4,
  },
  statValueSm: { fontFamily: "Inter_700Bold", fontSize: 18, marginTop: 6 },
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 16 },
  catHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 7,
  },
  catLabel: { fontFamily: "Inter_500Medium", fontSize: 13.5 },
  catValue: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
});
