import { Feather } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Donut, Gauge, Legend, type DonutSlice } from "@/components/charts";
import { ScreenScaffold, StateBox } from "@/components/ScreenScaffold";
import { Card, PrimaryButton } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import {
  useAiInsights,
  useGenerateInsights,
  useNetWorth,
  usePortfolioLive,
  type PortfolioPosition,
} from "@/lib/api";
import { compactIdr, formatPct } from "@/lib/format";

const PALETTE = ["#c7f53e", "#818cf8", "#fbbf24", "#4ade80", "#f87171", "#38bdf8", "#a78bfa"];

function stripMarkdown(text: string): string {
  return text
    .replace(/[#*_`>-]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function InsightsScreen() {
  const colors = useColors();
  const nw = useNetWorth();
  const portfolioQ = usePortfolioLive();
  const ai = useAiInsights();
  const generate = useGenerateInsights();

  const positions: PortfolioPosition[] = portfolioQ.data?.data ?? [];

  const allocation = useMemo<DonutSlice[]>(() => {
    const byType = new Map<string, number>();
    for (const p of positions) {
      const type = p.asset_type || "Lainnya";
      const val = Number(p.current_value_idr) || Number(p.total_invested_idr) || 0;
      byType.set(type, (byType.get(type) ?? 0) + val);
    }
    if (nw.cash > 0) byType.set("Kas", nw.cash);
    return [...byType.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], i) => ({
        label,
        value,
        color: PALETTE[i % PALETTE.length],
      }));
  }, [positions, nw.cash]);

  const total = allocation.reduce((s, a) => s + a.value, 0);

  // Diversification score: lower concentration = higher score (Herfindahl-based).
  const diversification = useMemo(() => {
    if (total <= 0 || allocation.length === 0) return 0;
    const hhi = allocation.reduce((s, a) => s + (a.value / total) ** 2, 0);
    return Math.round((1 - hhi) * 100);
  }, [allocation, total]);

  const aiContent = ai.data?.content ? stripMarkdown(ai.data.content) : "";

  return (
    <ScreenScaffold
      title="Insight"
      subtitle="Risiko, alokasi & ringkasan AI"
      refreshing={portfolioQ.isRefetching}
      onRefresh={() => {
        portfolioQ.refetch();
        nw.refetch();
      }}
    >
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Net worth
          </Text>
          <Text style={[styles.statValue, { color: colors.foreground }]}>
            {nw.isLoading ? "—" : compactIdr(nw.netWorth)}
          </Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            Imbal hasil
          </Text>
          <Text
            style={[
              styles.statValue,
              { color: nw.pnl >= 0 ? colors.income : colors.expense },
            ]}
          >
            {formatPct(nw.returnPct, 1)}
          </Text>
        </Card>
      </View>

      <Card style={{ alignItems: "center" }}>
        <Text style={[styles.cardTitle, { color: colors.foreground, alignSelf: "flex-start" }]}>
          Skor diversifikasi
        </Text>
        <View style={{ marginTop: 8 }}>
          <Gauge
            value={diversification}
            label={diversification >= 60 ? "Terdiversifikasi baik" : "Cukup terkonsentrasi"}
            color={
              diversification >= 60
                ? colors.income
                : diversification >= 35
                  ? colors.sell
                  : colors.expense
            }
          />
        </View>
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Alokasi aset</Text>
        <StateBox
          loading={portfolioQ.isLoading && nw.isLoading}
          empty={total <= 0}
          emptyText="Belum ada aset untuk dialokasikan"
          onRetry={() => portfolioQ.refetch()}
        >
          <View style={styles.allocRow}>
            <Donut
              data={allocation}
              size={140}
              centerValue={compactIdr(total)}
              centerLabel="total"
            />
            <View style={{ flex: 1 }}>
              <Legend
                items={allocation.map((a) => ({
                  label: a.label,
                  color: a.color,
                  value: total > 0 ? `${Math.round((a.value / total) * 100)}%` : "0%",
                }))}
              />
            </View>
          </View>
        </StateBox>
      </Card>

      <Card>
        <View style={styles.aiHead}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Feather name="zap" size={16} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              Ringkasan AI
            </Text>
          </View>
          {ai.data?.generatedAt ? (
            <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>
                {ai.data.cached ? "tersimpan" : "baru"}
              </Text>
            </View>
          ) : null}
        </View>

        {aiContent ? (
          <Text style={[styles.aiText, { color: colors.mutedForeground }]}>
            {aiContent}
          </Text>
        ) : (
          <Text style={[styles.aiEmpty, { color: colors.mutedForeground }]}>
            {ai.isLoading
              ? "Memuat insight..."
              : "Belum ada insight. Hasilkan analisis finansial dari AI."}
          </Text>
        )}

        <View style={{ marginTop: 14 }}>
          <PrimaryButton
            label="Hasilkan insight AI"
            icon="refresh-cw"
            loading={generate.isPending}
            onPress={() => generate.mutate()}
          />
        </View>
        {generate.isError ? (
          <Text style={[styles.errText, { color: colors.expense }]}>
            Gagal menghasilkan insight. Pastikan model AI dikonfigurasi.
          </Text>
        ) : null}
      </Card>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  statLabel: { fontFamily: "Inter_500Medium", fontSize: 12.5 },
  statValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 19,
    marginTop: 6,
    letterSpacing: -0.3,
  },
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 16 },
  allocRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 12,
  },
  aiHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  aiText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13.5,
    lineHeight: 20,
  },
  aiEmpty: {
    fontFamily: "Inter_400Regular",
    fontSize: 13.5,
    lineHeight: 20,
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  badgeText: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  errText: { fontFamily: "Inter_500Medium", fontSize: 12.5, marginTop: 8 },
});
