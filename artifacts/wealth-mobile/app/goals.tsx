import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ScreenScaffold, StateBox } from "@/components/ScreenScaffold";
import { Card, FieldLabel, PrimaryButton } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import {
  useCreateGoal,
  useDeleteGoal,
  useGoals,
  type Goal,
} from "@/lib/api";
import { compactIdr } from "@/lib/format";

function GoalCard({ goal, onDelete }: { goal: Goal; onDelete: () => void }) {
  const colors = useColors();
  const target = Number(goal.target_amount) || 0;
  const current = Number(goal.current_amount) || 0;
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  const accent = goal.color || colors.primary;

  return (
    <Card>
      <View style={styles.goalHead}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.goalTitle, { color: colors.foreground }]} numberOfLines={1}>
            {goal.title}
          </Text>
          {goal.target_date ? (
            <Text style={[styles.goalDate, { color: colors.mutedForeground }]}>
              Target: {goal.target_date}
            </Text>
          ) : null}
        </View>
        <Pressable onPress={onDelete} hitSlop={10}>
          <Feather name="trash-2" size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <View style={[styles.track, { backgroundColor: colors.secondary }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: accent }]} />
      </View>

      <View style={styles.goalFoot}>
        <Text style={[styles.goalCurrent, { color: colors.foreground }]}>
          {compactIdr(current)}
        </Text>
        <Text style={[styles.goalTarget, { color: colors.mutedForeground }]}>
          / {compactIdr(target)} · {pct.toFixed(0)}%
        </Text>
      </View>
    </Card>
  );
}

export default function GoalsScreen() {
  const colors = useColors();
  const { data, isLoading, isError, refetch, isRefetching } = useGoals();
  const createGoal = useCreateGoal();
  const deleteGoal = useDeleteGoal();

  const goals: Goal[] = data?.data ?? [];

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [current, setCurrent] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const inputBase = {
    backgroundColor: colors.input,
    borderColor: colors.border,
    color: colors.foreground,
    borderRadius: colors.radius,
  };

  const submit = async () => {
    if (!title.trim() || !(Number(target) > 0)) {
      setError("Isi judul dan nominal target.");
      return;
    }
    setError(null);
    try {
      await createGoal.mutateAsync({
        title: title.trim(),
        target_amount: Number(target),
        current_amount: Number(current) || 0,
        ...(date ? { target_date: date } : {}),
      });
      setTitle("");
      setTarget("");
      setCurrent("");
      setDate("");
      setShowForm(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan target.");
    }
  };

  return (
    <ScreenScaffold
      title="Target"
      subtitle="Tujuan finansial & progres"
      refreshing={isRefetching}
      onRefresh={refetch}
      headerRight={
        <Pressable onPress={() => setShowForm((s) => !s)} hitSlop={10}>
          <Feather name={showForm ? "x" : "plus"} size={24} color={colors.primary} />
        </Pressable>
      }
    >
      {showForm ? (
        <Card style={{ gap: 14 }}>
          <Text style={[styles.formTitle, { color: colors.foreground }]}>Target baru</Text>
          <View>
            <FieldLabel>Judul</FieldLabel>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Dana darurat"
              placeholderTextColor={colors.mutedForeground}
              style={[styles.input, inputBase]}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <FieldLabel>Target (Rp)</FieldLabel>
              <TextInput
                value={target}
                onChangeText={setTarget}
                placeholder="50000000"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                style={[styles.input, inputBase]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel>Saat ini (Rp)</FieldLabel>
              <TextInput
                value={current}
                onChangeText={setCurrent}
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                style={[styles.input, inputBase]}
              />
            </View>
          </View>
          <View>
            <FieldLabel>Tanggal target</FieldLabel>
            <TextInput
              value={date}
              onChangeText={setDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.mutedForeground}
              style={[styles.input, inputBase]}
            />
          </View>
          {error ? <Text style={{ color: colors.expense, fontSize: 13 }}>{error}</Text> : null}
          <PrimaryButton
            label="Simpan target"
            icon="check"
            loading={createGoal.isPending}
            onPress={submit}
          />
        </Card>
      ) : null}

      <StateBox
        loading={isLoading}
        error={isError}
        empty={goals.length === 0}
        emptyText="Belum ada target. Tambahkan satu!"
        onRetry={refetch}
      >
        <View style={{ gap: 16 }}>
          {goals.map((g) => (
            <GoalCard
              key={String(g.id)}
              goal={g}
              onDelete={() => deleteGoal.mutate(g.id)}
            />
          ))}
        </View>
      </StateBox>

      {deleteGoal.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : null}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  goalHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  goalTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  goalDate: { fontFamily: "Inter_400Regular", fontSize: 12.5, marginTop: 3 },
  track: { height: 10, borderRadius: 5, overflow: "hidden" },
  fill: { height: 10, borderRadius: 5 },
  goalFoot: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 12 },
  goalCurrent: { fontFamily: "Inter_700Bold", fontSize: 18 },
  goalTarget: { fontFamily: "Inter_500Medium", fontSize: 13 },
  formTitle: { fontFamily: "Inter_700Bold", fontSize: 16 },
  input: {
    height: 48,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
  },
});
