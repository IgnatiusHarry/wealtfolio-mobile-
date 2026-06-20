import { Feather } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Gauge } from "@/components/charts";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { Card } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { useNetWorth, useTransactions, type Transaction } from "@/lib/api";

interface Check {
  label: string;
  ok: boolean;
  detail: string;
}

export default function HealthScreen() {
  const colors = useColors();
  const nw = useNetWorth();
  const { data, refetch, isRefetching } = useTransactions({ limit: 500 });
  const txns: Transaction[] = data?.data ?? [];

  const { savingsRate, monthlyExpense } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    const months = new Set<string>();
    for (const t of txns) {
      const idr = Number(t.amount_idr) || Number(t.amount) || 0;
      const type = (t.type || "").toLowerCase();
      const m = (t.date ?? "").slice(0, 7);
      if (m) months.add(m);
      if (type === "inflow") inc += idr;
      else if (type === "outflow") exp += idr;
    }
    const monthCount = Math.max(1, months.size);
    return {
      savingsRate: inc > 0 ? ((inc - exp) / inc) * 100 : 0,
      monthlyExpense: exp / monthCount,
    };
  }, [txns]);

  const emergencyMonths = monthlyExpense > 0 ? nw.cash / monthlyExpense : 0;
  const investedRatio = nw.netWorth > 0 ? (nw.invested / nw.netWorth) * 100 : 0;

  const checks: Check[] = [
    {
      label: "Tingkat menabung ≥ 20%",
      ok: savingsRate >= 20,
      detail: `Saat ini ${savingsRate.toFixed(0)}%`,
    },
    {
      label: "Dana darurat ≥ 3 bulan",
      ok: emergencyMonths >= 3,
      detail: `Setara ${emergencyMonths.toFixed(1)} bulan pengeluaran`,
    },
    {
      label: "Portofolio terinvestasi",
      ok: investedRatio >= 30,
      detail: `${investedRatio.toFixed(0)}% aset diinvestasikan`,
    },
    {
      label: "Imbal hasil positif",
      ok: nw.returnPct >= 0,
      detail: `${nw.returnPct >= 0 ? "+" : ""}${nw.returnPct.toFixed(1)}% all-time`,
    },
    {
      label: "Mencatat transaksi rutin",
      ok: txns.length >= 10,
      detail: `${txns.length} transaksi tercatat`,
    },
  ];

  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  const scoreColor =
    score >= 70 ? colors.income : score >= 40 ? colors.sell : colors.expense;
  const verdict =
    score >= 70 ? "Sehat" : score >= 40 ? "Perlu perhatian" : "Butuh perbaikan";

  return (
    <ScreenScaffold
      title="Skor Kesehatan"
      subtitle="Kesehatan finansial menyeluruh"
      refreshing={isRefetching}
      onRefresh={() => {
        refetch();
        nw.refetch();
      }}
    >
      <Card style={{ alignItems: "center" }}>
        <Gauge value={score} label={verdict} color={scoreColor} suffix="" />
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>
          Daftar praktik terbaik
        </Text>
        <View style={{ marginTop: 8 }}>
          {checks.map((c, i) => (
            <View
              key={c.label}
              style={[
                styles.checkRow,
                {
                  borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                  borderTopColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.checkIcon,
                  {
                    backgroundColor: (c.ok ? colors.income : colors.mutedForeground) + "22",
                  },
                ]}
              >
                <Feather
                  name={c.ok ? "check" : "minus"}
                  size={15}
                  color={c.ok ? colors.income : colors.mutedForeground}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.checkLabel, { color: colors.foreground }]}>
                  {c.label}
                </Text>
                <Text style={[styles.checkDetail, { color: colors.mutedForeground }]}>
                  {c.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 16 },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  checkIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  checkLabel: { fontFamily: "Inter_500Medium", fontSize: 14 },
  checkDetail: { fontFamily: "Inter_400Regular", fontSize: 12.5, marginTop: 2 },
});
