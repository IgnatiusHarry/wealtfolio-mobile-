import { Feather } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BarChart } from "@/components/charts";
import { ScreenScaffold, StateBox } from "@/components/ScreenScaffold";
import { Card } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { useNetWorth, useTransactions, type Transaction } from "@/lib/api";
import { compactIdr, formatPct } from "@/lib/format";

const DIVIDEND_HINTS = ["dividen", "dividend", "bunga", "interest", "kupon", "coupon", "yield"];

function isPassive(t: Transaction): boolean {
  const hay = `${t.category ?? ""} ${t.subcategory ?? ""} ${t.notes ?? ""}`.toLowerCase();
  return DIVIDEND_HINTS.some((h) => hay.includes(h));
}

export default function IncomeScreen() {
  const colors = useColors();
  const { data, isLoading, isError, refetch, isRefetching } = useTransactions({
    limit: 500,
    type: "inflow",
  });
  const nw = useNetWorth();

  const txns: Transaction[] = data?.data ?? [];

  const { passiveTotal, activeTotal, byMonth, byCategory } = useMemo(() => {
    let passive = 0;
    let active = 0;
    const months = new Map<string, number>();
    const cats = new Map<string, number>();
    for (const t of txns) {
      const idr = Number(t.amount_idr) || Number(t.amount) || 0;
      const month = (t.date ?? "").slice(0, 7);
      if (month) months.set(month, (months.get(month) ?? 0) + idr);
      if (isPassive(t)) {
        passive += idr;
        const cat = t.category || "Pasif lainnya";
        cats.set(cat, (cats.get(cat) ?? 0) + idr);
      } else {
        active += idr;
      }
    }
    return {
      passiveTotal: passive,
      activeTotal: active,
      byMonth: [...months.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      byCategory: [...cats.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [txns]);

  const monthBars = byMonth.slice(-6).map(([m, v]) => ({ label: m.slice(5), value: v }));
  const yieldPct = nw.invested > 0 ? (passiveTotal / nw.invested) * 100 : 0;

  return (
    <ScreenScaffold
      title="Pendapatan & Yield"
      subtitle="Pemasukan, dividen & imbal hasil"
      refreshing={isRefetching}
      onRefresh={() => {
        refetch();
        nw.refetch();
      }}
    >
      <Card>
        <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>
          Pendapatan pasif (dividen/bunga)
        </Text>
        <Text style={[styles.bigValue, { color: colors.income }]}>
          {compactIdr(passiveTotal)}
        </Text>
        <View style={styles.yieldRow}>
          <Feather name="percent" size={13} color={colors.primary} />
          <Text style={[styles.yieldText, { color: colors.mutedForeground }]}>
            Yield {formatPct(yieldPct, 2)} dari investasi
          </Text>
        </View>
      </Card>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Total pemasukan
          </Text>
          <Text style={[styles.statValue, { color: colors.foreground }]}>
            {compactIdr(passiveTotal + activeTotal)}
          </Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Pendapatan aktif
          </Text>
          <Text style={[styles.statValue, { color: colors.foreground }]}>
            {compactIdr(activeTotal)}
          </Text>
        </Card>
      </View>

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>
          Tren pemasukan
        </Text>
        <StateBox
          loading={isLoading}
          error={isError}
          empty={monthBars.length === 0}
          emptyText="Belum ada pemasukan tercatat"
          onRetry={refetch}
        >
          <View style={{ marginTop: 14 }}>
            <BarChart data={monthBars} height={150} color={colors.income} />
          </View>
        </StateBox>
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>
          Sumber pendapatan pasif
        </Text>
        <StateBox
          loading={isLoading}
          error={isError}
          empty={byCategory.length === 0}
          emptyText="Belum ada dividen/bunga"
          onRetry={refetch}
        >
          <View style={{ marginTop: 10 }}>
            {byCategory.map(([cat, val], i) => (
              <View
                key={cat}
                style={[
                  styles.catRow,
                  {
                    borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                    borderTopColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.catLabel, { color: colors.foreground }]}>{cat}</Text>
                <Text style={[styles.catValue, { color: colors.income }]}>
                  {compactIdr(val)}
                </Text>
              </View>
            ))}
          </View>
        </StateBox>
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
  yieldRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  yieldText: { fontFamily: "Inter_500Medium", fontSize: 13 },
  statLabel: { fontFamily: "Inter_500Medium", fontSize: 12.5 },
  statValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 19,
    marginTop: 6,
    letterSpacing: -0.3,
  },
  catRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  catLabel: { fontFamily: "Inter_500Medium", fontSize: 14 },
  catValue: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
});
