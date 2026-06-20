import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { Card, FieldLabel, PrimaryButton, SelectField } from "@/components/ui";
import {
  ACCOUNTS,
  CURRENCIES,
  TYPES,
  type TxType,
  categoriesFor,
  formatAmount,
  isBuySell,
  typeMeta,
} from "@/constants/transactions";
import { useColors } from "@/hooks/useColors";
import { useCreateTransaction, type NewTransaction } from "@/lib/api";

const todayISO = () => new Date().toISOString().split("T")[0];

export default function AddScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const createTx = useCreateTransaction();

  const [type, setType] = useState<TxType>("outflow");
  const [date, setDate] = useState(todayISO());
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("IDR");
  const [category, setCategory] = useState(categoriesFor("outflow")[0]);
  const [account, setAccount] = useState("");
  const [notes, setNotes] = useState("");
  const [symbol, setSymbol] = useState("");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [feedback, setFeedback] = useState<
    { kind: "success" | "error"; msg: string } | null
  >(null);

  const buySell = isBuySell(type);
  const categories = useMemo(() => categoriesFor(type), [type]);
  const meta = typeMeta(type);
  const tint = colors[meta.colorKey];

  const computedAmount = buySell
    ? (Number(qty) || 0) * (Number(price) || 0)
    : Number(amount) || 0;

  const onSelectType = (next: TxType) => {
    if (Platform.OS !== "web") {
      Haptics.selectionAsync();
    }
    setType(next);
    setCategory(categoriesFor(next)[0]);
    setFeedback(null);
  };

  const reset = () => {
    setAmount("");
    setSymbol("");
    setQty("");
    setPrice("");
    setNotes("");
  };

  const canSubmit = buySell
    ? Boolean(symbol && Number(qty) > 0 && Number(price) > 0)
    : Number(amount) > 0;

  const onSubmit = async () => {
    if (!canSubmit) {
      setFeedback({ kind: "error", msg: "Lengkapi nominal transaksi dulu." });
      return;
    }
    setFeedback(null);

    const body: NewTransaction = {
      type,
      date,
      amount: computedAmount,
      currency,
      category,
      account,
      notes,
      ...(buySell
        ? { symbol: symbol.toUpperCase(), qty: Number(qty), price: Number(price) }
        : {}),
    };

    try {
      await createTx.mutateAsync(body);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setFeedback({
        kind: "success",
        msg: `${meta.label} ${formatAmount(computedAmount, currency)} tersimpan.`,
      });
      reset();
    } catch (e) {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      setFeedback({
        kind: "error",
        msg: e instanceof Error ? e.message : "Gagal menyimpan transaksi.",
      });
    }
  };

  const inputBase = {
    backgroundColor: colors.input,
    borderColor: colors.border,
    color: colors.foreground,
    borderRadius: colors.radius,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAwareScrollViewCompat
        bottomOffset={24}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: insets.top + 14,
          paddingBottom: insets.bottom + 120,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: colors.foreground }]}>
          Transaksi Baru
        </Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Catat pemasukan, pengeluaran, dan investasi.
        </Text>

        <View style={styles.typeRow}>
          {TYPES.map((t) => {
            const active = t.id === type;
            const c = colors[t.colorKey];
            return (
              <Pressable
                key={t.id}
                testID={`type-${t.id}`}
                onPress={() => onSelectType(t.id)}
                style={({ pressed }) => [
                  styles.typeChip,
                  {
                    borderColor: active ? c : colors.border,
                    backgroundColor: active ? c + "1f" : colors.card,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Feather
                  name={t.icon}
                  size={18}
                  color={active ? c : colors.mutedForeground}
                />
                <Text
                  style={{
                    fontFamily: active ? "Inter_700Bold" : "Inter_500Medium",
                    fontSize: 13,
                    color: active ? c : colors.mutedForeground,
                  }}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Card style={{ marginTop: 16, gap: 16 }}>
          {!buySell ? (
            <View>
              <FieldLabel>Nominal</FieldLabel>
              <View style={styles.amountRow}>
                <TextInput
                  testID="amount-input"
                  value={amount}
                  onChangeText={setAmount}
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                  style={[styles.amountInput, inputBase]}
                />
                <View style={{ width: 110 }}>
                  <SelectField
                    title="Mata Uang"
                    value={currency}
                    options={CURRENCIES}
                    onChange={setCurrency}
                  />
                </View>
              </View>
            </View>
          ) : (
            <>
              <View>
                <FieldLabel>Symbol</FieldLabel>
                <TextInput
                  testID="symbol-input"
                  value={symbol}
                  onChangeText={(t) => setSymbol(t.toUpperCase())}
                  placeholder="BBCA.JK"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="characters"
                  style={[styles.textInput, inputBase, { fontFamily: "Inter_600SemiBold" }]}
                />
              </View>
              <View style={styles.gridRow}>
                <View style={{ flex: 1 }}>
                  <FieldLabel>Qty</FieldLabel>
                  <TextInput
                    value={qty}
                    onChangeText={setQty}
                    placeholder="100"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="numeric"
                    style={[styles.textInput, inputBase]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldLabel>Harga</FieldLabel>
                  <TextInput
                    value={price}
                    onChangeText={setPrice}
                    placeholder="8500"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="numeric"
                    style={[styles.textInput, inputBase]}
                  />
                </View>
                <View style={{ width: 90 }}>
                  <FieldLabel>Mata Uang</FieldLabel>
                  <SelectField
                    title="Mata Uang"
                    value={currency}
                    options={CURRENCIES}
                    onChange={setCurrency}
                  />
                </View>
              </View>
              <View
                style={[
                  styles.totalBox,
                  { backgroundColor: colors.secondary, borderRadius: colors.radius },
                ]}
              >
                <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>
                  Total
                </Text>
                <Text style={[styles.totalValue, { color: colors.foreground }]}>
                  {formatAmount(computedAmount, currency)}
                </Text>
              </View>
            </>
          )}

          <View>
            <FieldLabel>Kategori</FieldLabel>
            <SelectField
              testID="category-select"
              title="Kategori"
              value={category}
              options={categories}
              onChange={setCategory}
            />
          </View>

          <View style={styles.gridRow}>
            <View style={{ flex: 1 }}>
              <FieldLabel>Akun</FieldLabel>
              <SelectField
                testID="account-select"
                title="Akun"
                value={account}
                placeholder="Pilih akun"
                options={ACCOUNTS}
                onChange={setAccount}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel>Tanggal</FieldLabel>
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.mutedForeground}
                style={[styles.textInput, inputBase]}
              />
            </View>
          </View>

          <View>
            <FieldLabel>Catatan</FieldLabel>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Opsional"
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[
                styles.textInput,
                inputBase,
                { height: 70, paddingTop: 12, textAlignVertical: "top" },
              ]}
            />
          </View>
        </Card>

        {feedback ? (
          <View
            style={[
              styles.feedback,
              {
                backgroundColor:
                  (feedback.kind === "success" ? colors.income : colors.destructive) +
                  "1a",
                borderRadius: colors.radius,
              },
            ]}
          >
            <Feather
              name={feedback.kind === "success" ? "check-circle" : "alert-circle"}
              size={16}
              color={feedback.kind === "success" ? colors.income : colors.destructive}
            />
            <Text
              style={[
                styles.feedbackText,
                {
                  color:
                    feedback.kind === "success" ? colors.income : colors.destructive,
                },
              ]}
            >
              {feedback.msg}
            </Text>
          </View>
        ) : null}

        <View style={{ marginTop: 18 }}>
          <PrimaryButton
            label={`Simpan ${meta.label}`}
            icon="check"
            color={tint}
            loading={createTx.isPending}
            disabled={!canSubmit}
            onPress={onSubmit}
          />
        </View>

        <Pressable
          onPress={() => router.push("/activity")}
          style={{ alignItems: "center", paddingVertical: 16 }}
        >
          <Text style={{ fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>
            Lihat semua transaksi
          </Text>
        </Pressable>
      </KeyboardAwareScrollViewCompat>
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
  typeRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 18,
  },
  typeChip: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  amountRow: {
    flexDirection: "row",
    gap: 10,
  },
  amountInput: {
    flex: 1,
    height: 56,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontFamily: "Inter_700Bold",
    fontSize: 22,
  },
  textInput: {
    height: 50,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
  },
  gridRow: {
    flexDirection: "row",
    gap: 10,
  },
  totalBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  totalLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  totalValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 17,
  },
  feedback: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    marginTop: 16,
  },
  feedbackText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13.5,
    flex: 1,
  },
});
