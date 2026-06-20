import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { formatAmount, typeMeta } from "@/constants/transactions";
import { useColors } from "@/hooks/useColors";
import type { Transaction } from "@/lib/api";

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export function TransactionRow({ tx }: { tx: Transaction }) {
  const colors = useColors();
  const meta = typeMeta((tx.type || "").toLowerCase());
  const tint = colors[meta.colorKey];
  const sign = meta.id === "inflow" ? "+" : meta.id === "outflow" ? "-" : "";

  const title = tx.symbol || tx.category || meta.label;
  const subtitle = [tx.account, formatDate(tx.date)].filter(Boolean).join(" · ");

  return (
    <View style={styles.row}>
      <View
        style={[styles.iconWrap, { backgroundColor: tint + "1f" }]}
      >
        <Feather name={meta.icon} size={18} color={tint} />
      </View>

      <View style={styles.middle}>
        <Text
          style={[styles.title, { color: colors.foreground }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          style={[styles.subtitle, { color: colors.mutedForeground }]}
          numberOfLines={1}
        >
          {meta.label}
          {subtitle ? ` · ${subtitle}` : ""}
        </Text>
      </View>

      <Text style={[styles.amount, { color: tint }]}>
        {sign}
        {formatAmount(Number(tx.amount) || 0, tx.currency || "IDR")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  middle: {
    flex: 1,
  },
  title: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 12.5,
    marginTop: 2,
  },
  amount: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    textAlign: "right",
  },
});
