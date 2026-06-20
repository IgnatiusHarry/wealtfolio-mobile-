import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

interface Item {
  href: string;
  title: string;
  desc: string;
  icon: keyof typeof Feather.glyphMap;
}

const SECTIONS: { heading: string; items: Item[] }[] = [
  {
    heading: "Analisis",
    items: [
      {
        href: "/insights",
        title: "Insight",
        desc: "Risiko, diversifikasi & ringkasan AI",
        icon: "pie-chart",
      },
      {
        href: "/wealth-growth",
        title: "Pertumbuhan Kekayaan",
        desc: "Tren net worth & kas vs investasi",
        icon: "trending-up",
      },
      {
        href: "/income",
        title: "Pendapatan & Yield",
        desc: "Dividen dan imbal hasil pasif",
        icon: "dollar-sign",
      },
      {
        href: "/health",
        title: "Skor Kesehatan",
        desc: "Nilai kesehatan finansial",
        icon: "heart",
      },
    ],
  },
  {
    heading: "Kelola",
    items: [
      {
        href: "/goals",
        title: "Target",
        desc: "Buat & lacak tujuan finansial",
        icon: "target",
      },
      {
        href: "/trading",
        title: "Pusat Trading",
        desc: "Rekomendasi saham & kurs FX",
        icon: "activity",
      },
      {
        href: "/fees",
        title: "Pelacak Biaya",
        desc: "Rincian biaya & komisi",
        icon: "percent",
      },
    ],
  },
  {
    heading: "Lainnya",
    items: [
      {
        href: "/settings",
        title: "Pengaturan",
        desc: "Telegram, model AI, akun",
        icon: "settings",
      },
    ],
  },
];

export default function MoreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 16,
          paddingBottom: insets.bottom + 110,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: colors.foreground }]}>Lainnya</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Semua fitur WealthFolio
        </Text>

        {SECTIONS.map((section) => (
          <View key={section.heading} style={{ marginTop: 24 }}>
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
              {section.heading}
            </Text>
            <View
              style={[
                styles.group,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {section.items.map((item, i) => (
                <Pressable
                  key={item.href}
                  onPress={() => router.push(item.href as never)}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                      borderTopColor: colors.border,
                      opacity: pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
                    <Feather name={item.icon} size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.foreground }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.desc, { color: colors.mutedForeground }]}>
                      {item.desc}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.4,
  },
  sub: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    marginTop: 4,
  },
  sectionLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 10,
    marginLeft: 4,
  },
  group: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15.5,
  },
  desc: {
    fontFamily: "Inter_400Regular",
    fontSize: 12.5,
    marginTop: 2,
  },
});
