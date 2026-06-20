import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: colors.radius * 2,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          padding: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  return (
    <Text
      style={{
        fontFamily: "Inter_600SemiBold",
        fontSize: 12,
        letterSpacing: 0.3,
        textTransform: "uppercase",
        color: colors.mutedForeground,
        marginBottom: 7,
      }}
    >
      {children}
    </Text>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
  color,
  icon,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  color?: string;
  icon?: keyof typeof Feather.glyphMap;
}) {
  const colors = useColors();
  const bg = color ?? colors.primary;
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 54,
        borderRadius: colors.radius * 1.5,
        backgroundColor: isDisabled ? colors.muted : bg,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={colors.primaryForeground} />
      ) : (
        <>
          {icon ? (
            <Feather
              name={icon}
              size={18}
              color={isDisabled ? colors.mutedForeground : colors.primaryForeground}
            />
          ) : null}
          <Text
            style={{
              fontFamily: "Inter_700Bold",
              fontSize: 16,
              color: isDisabled ? colors.mutedForeground : colors.primaryForeground,
            }}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

interface SelectFieldProps {
  value: string;
  placeholder?: string;
  options: string[];
  onChange: (value: string) => void;
  title: string;
  testID?: string;
}

export function SelectField({
  value,
  placeholder = "Select...",
  options,
  onChange,
  title,
  testID,
}: SelectFieldProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const labelStyle: TextStyle = {
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    color: value ? colors.foreground : colors.mutedForeground,
  };

  return (
    <>
      <Pressable
        testID={testID}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          height: 50,
          paddingHorizontal: 14,
          borderRadius: colors.radius,
          backgroundColor: colors.input,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text style={labelStyle} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Feather name="chevron-down" size={18} color={colors.mutedForeground} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}
          onPress={() => setOpen(false)}
        />
        <View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingBottom: insets.bottom + 12,
            maxHeight: "70%",
          }}
        >
          <View style={styles.sheetHandleWrap}>
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
          </View>
          <Text
            style={{
              fontFamily: "Inter_700Bold",
              fontSize: 18,
              color: colors.foreground,
              paddingHorizontal: 20,
              paddingBottom: 8,
            }}
          >
            {title}
          </Text>
          <FlatList
            data={options}
            keyExtractor={(item) => item}
            renderItem={({ item }) => {
              const selected = item === value;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingHorizontal: 20,
                    paddingVertical: 15,
                    backgroundColor: pressed ? colors.secondary : "transparent",
                  })}
                >
                  <Text
                    style={{
                      fontFamily: selected ? "Inter_600SemiBold" : "Inter_400Regular",
                      fontSize: 16,
                      color: selected ? colors.primary : colors.foreground,
                    }}
                  >
                    {item}
                  </Text>
                  {selected ? (
                    <Feather name="check" size={18} color={colors.primary} />
                  ) : null}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  sheetHandleWrap: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
});
