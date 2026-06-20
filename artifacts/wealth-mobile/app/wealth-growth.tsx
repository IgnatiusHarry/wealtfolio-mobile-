import { Feather } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { AreaChart } from "@/components/charts";
import { ScreenScaffold, StateBox } from "@/components/ScreenScaffold";
import { Card } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { useNetWorth, useSnapshots, type Snapshot } from "@/lib/api";
import { compactIdr, formatPct } from "@/lib/format";

function KpiRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.kpiRow}>
      <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.kpiValue, { color: accent ?? colors.foreground }]}>{value}</Text>
    </View>
  );
}

export default function WealthGrowthScreen() {
  const colors = useColors();
  const { data, isLoading, isError, refetch, isRefetching } = useSnapshots();
  const nw = useNetWorth();

  const snapshots: Snapshot[] = useMemo(() => {
    const rows = data?.data ?? [];
    return [...rows].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );
  }, [data]);

  const totalSeries = snapshots.map((s) => Number(s.total_value) || 0);
  const cashSeries = snapshots.map((s) => Number(s.cash_value) || 0);
  const investSeries = snapshots.map((s) => Number(s.investment_value) || 0);

  const first = totalSeries[0] ?? 0;
  const last = totalSeries[totalSeries.length - 1] ?? nw.netWorth;
  const growthAbs = last - first;
  const growthPct = first > 0 ? (last / first - 1) * 100 : 0;

  const hasHistory = snapshots.length >= 2;

  return (
    <ScreenScaffold
      title="Pertumbuhan Kekayaan"
      subtitle="Tren net worth dari waktu ke waktu"
      refreshing={isRefetching}
      onRefresh={() => {
        refetch();
        nw.refetch();
      }}
    >
      <Card>
        <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>
          Total kekayaan saat ini
        </Text>
        <Text style={[styles.bigValue, { color: colors.foreground }]}>
          {nw.isLoading ? "—" : compactIdr(last)}
        </Text>
        {hasHistory ? (
          <View style={styles.growthBadge}>
            <Feather
              name={growthAbs >= 0 ? "trending-up" : "trending-down"}
              size={14}
              color={growthAbs >= 0 ? colors.income : colors.expense}
            />
            <Text
              style={[
                styles.growthText,
                { color: growthAbs >= 0 ? colors.income : colors.expense },
              ]}
            >
              {compactIdr(growthAbs)} ({formatPct(growthPct)})
            </Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>
          Net worth
        </Text>
        <StateBox
          loading={isLoading}
          error={isError}
          empty={!hasHistory}
          emptyText="Belum ada riwayat snapshot"
          onRetry={refetch}
        >
          <View style={{ marginTop: 12 }}>
            <AreaChart data={totalSeries} height={170} showAxis />
          </View>
        </StateBox>
      </Card>

      {hasHistory ? (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Card style={{ flex: 1 }}>
            <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>
              Kas
            </Text>
            <View style={{ marginTop: 8 }}>
              <AreaChart data={cashSeries} height={70} color={colors.buy} />
            </View>
            <Text style={[styles.miniValue, { color: colors.foreground }]}>
              {compactIdr(cashSeries[cashSeries.length - 1] ?? 0)}
            </Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>
              Investasi
            </Text>
            <View style={{ marginTop: 8 }}>
              <AreaChart data={investSeries} height={70} color={colors.primary} />
            </View>
            <Text style={[styles.miniValue, { color: colors.foreground }]}>
              {compactIdr(investSeries[investSeries.length - 1] ?? 0)}
            </Text>
          </Card>
        </View>
      ) : null}

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Ringkasan</Text>
        <View style={{ marginTop: 8 }}>
          <KpiRow label="Kas" value={compactIdr(nw.cash)} />
          <KpiRow label="Investasi" value={compactIdr(nw.invested)} />
          <KpiRow
            label="Imbal hasil"
            value={formatPct(nw.returnPct, 2)}
            accent={nw.pnl >= 0 ? colors.income : colors.expense}
          />
          <KpiRow label="Jumlah snapshot" value={String(snapshots.length)} />
        </View>
      </Card>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  cardLabel: { fontFamily: "Inter_500Medium", fontSize: 13 },
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 16 },
  bigValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 30,
    marginTop: 6,
    letterSpacing: -0.5,
  },
  miniValue: { fontFamily: "Inter_700Bold", fontSize: 16, marginTop: 8 },
  growthBadge: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  growthText: { fontFamily: "Inter_600SemiBold", fontSize: 13.5 },
  kpiRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
  },
  kpiLabel: { fontFamily: "Inter_500Medium", fontSize: 14 },
  kpiValue: { fontFamily: "Inter_600SemiBold", fontSize: 14.5 },
});
