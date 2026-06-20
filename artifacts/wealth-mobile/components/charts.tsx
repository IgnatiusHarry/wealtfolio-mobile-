import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { useColors } from "@/hooks/useColors";

/* ------------------------------------------------------------------ *
 * AreaChart — smooth filled line for time series (net worth, trends).
 * ------------------------------------------------------------------ */

export function AreaChart({
  data,
  height = 160,
  color,
  showAxis = false,
}: {
  data: number[];
  height?: number;
  color?: string;
  showAxis?: boolean;
}) {
  const colors = useColors();
  const stroke = color ?? colors.primary;
  const [width, setWidth] = React.useState(0);
  const gradId = React.useId();

  const clean = data.filter((n) => Number.isFinite(n));
  if (clean.length < 2 || width === 0) {
    return (
      <View
        style={{ height }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      />
    );
  }

  const pad = 6;
  const max = Math.max(...clean);
  const min = Math.min(...clean);
  const range = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const points = clean.map((v, i) => {
    const x = pad + (i / (clean.length - 1)) * innerW;
    const y = pad + innerH - ((v - min) / range) * innerH;
    return { x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
    .join(" ");
  const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(2)},${(
    height - pad
  ).toFixed(2)} L${points[0].x.toFixed(2)},${(height - pad).toFixed(2)} Z`;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stroke} stopOpacity={0.35} />
            <Stop offset="1" stopColor={stroke} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {showAxis ? (
          <Line
            x1={pad}
            y1={height - pad}
            x2={width - pad}
            y2={height - pad}
            stroke={colors.border}
            strokeWidth={1}
          />
        ) : null}
        <Path d={areaPath} fill={`url(#${gradId})`} />
        <Path
          d={linePath}
          fill="none"
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r={3.5}
          fill={stroke}
        />
      </Svg>
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * BarChart — vertical bars for categorical / monthly data.
 * ------------------------------------------------------------------ */

export function BarChart({
  data,
  height = 160,
  color,
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
}) {
  const colors = useColors();
  const fill = color ?? colors.primary;
  const [width, setWidth] = React.useState(0);

  const labelH = 18;
  const chartH = height - labelH;
  const max = Math.max(1, ...data.map((d) => Math.abs(d.value)));
  const gap = 8;
  const barW =
    data.length > 0 ? (width - gap * (data.length - 1)) / data.length : 0;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {data.map((d, i) => {
            const h = (Math.abs(d.value) / max) * (chartH - 6);
            const x = i * (barW + gap);
            const y = chartH - h;
            return (
              <G key={i}>
                <Rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(h, 1)}
                  rx={4}
                  fill={d.value < 0 ? colors.expense : fill}
                  opacity={0.9}
                />
              </G>
            );
          })}
        </Svg>
      ) : null}
      <View style={styles.barLabels}>
        {data.map((d, i) => (
          <Text
            key={i}
            numberOfLines={1}
            style={[styles.barLabel, { color: colors.mutedForeground, flex: 1 }]}
          >
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Gauge — semicircle gauge for scores / risk (0–100).
 * ------------------------------------------------------------------ */

export function Gauge({
  value,
  size = 180,
  label,
  color,
  suffix = "",
  max = 100,
}: {
  value: number;
  size?: number;
  label?: string;
  color?: string;
  suffix?: string;
  max?: number;
}) {
  const colors = useColors();
  const stroke = color ?? colors.primary;
  const strokeW = 14;
  const r = (size - strokeW) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = Math.PI * r; // semicircle
  const pct = Math.max(0, Math.min(1, value / max));

  const startX = cx - r;
  const endX = cx + r;
  const arc = (x1: number) =>
    `M ${x1} ${cy} A ${r} ${r} 0 0 1 ${endX} ${cy}`;

  return (
    <View style={{ alignItems: "center" }}>
      <Svg width={size} height={size / 2 + 10}>
        <Path
          d={arc(startX)}
          stroke={colors.secondary}
          strokeWidth={strokeW}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d={arc(startX)}
          stroke={stroke}
          strokeWidth={strokeW}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={circumference * (1 - pct)}
        />
      </Svg>
      <View style={{ alignItems: "center", marginTop: -size / 2 + 14 }}>
        <Text style={[gaugeStyles.value, { color: colors.foreground }]}>
          {Math.round(value)}
          {suffix}
        </Text>
        {label ? (
          <Text style={[gaugeStyles.label, { color: colors.mutedForeground }]}>
            {label}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Donut — proportional ring for allocation breakdowns.
 * ------------------------------------------------------------------ */

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function Donut({
  data,
  size = 160,
  thickness = 22,
  centerLabel,
  centerValue,
}: {
  data: DonutSlice[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const colors = useColors();
  const r = (size - thickness) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0);

  let offset = 0;
  const slices =
    total > 0
      ? data
          .filter((d) => d.value > 0)
          .map((d) => {
            const frac = d.value / total;
            const seg = {
              color: d.color,
              dash: frac * circumference,
              gap: circumference - frac * circumference,
              rotation: (offset / total) * 360 - 90,
            };
            offset += d.value;
            return seg;
          })
      : [];

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size}>
        <G rotation={0} origin={`${cx}, ${cy}`}>
          <Circle
            cx={cx}
            cy={cy}
            r={r}
            stroke={colors.secondary}
            strokeWidth={thickness}
            fill="none"
          />
          {slices.map((s, i) => (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              stroke={s.color}
              strokeWidth={thickness}
              fill="none"
              strokeDasharray={`${s.dash} ${s.gap}`}
              strokeLinecap="butt"
              origin={`${cx}, ${cy}`}
              rotation={s.rotation}
            />
          ))}
        </G>
      </Svg>
      {centerValue || centerLabel ? (
        <View style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            {centerValue ? (
              <Text style={[gaugeStyles.donutValue, { color: colors.foreground }]}>
                {centerValue}
              </Text>
            ) : null}
            {centerLabel ? (
              <Text style={[gaugeStyles.label, { color: colors.mutedForeground }]}>
                {centerLabel}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Legend — colored dots + labels, pairs with Donut.
 * ------------------------------------------------------------------ */

export function Legend({
  items,
}: {
  items: { label: string; color: string; value?: string }[];
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 8, width: "100%" }}>
      {items.map((it, i) => (
        <View key={i} style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: it.color }]} />
          <Text
            numberOfLines={1}
            style={[styles.legendLabel, { color: colors.mutedForeground }]}
          >
            {it.label}
          </Text>
          {it.value ? (
            <Text style={[styles.legendValue, { color: colors.foreground }]}>
              {it.value}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  barLabels: {
    flexDirection: "row",
    marginTop: 4,
  },
  barLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 10,
    textAlign: "center",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    flex: 1,
  },
  legendValue: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
  },
});

const gaugeStyles = StyleSheet.create({
  value: {
    fontFamily: "Inter_700Bold",
    fontSize: 34,
    letterSpacing: -0.5,
  },
  donutValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: -0.3,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 12.5,
    marginTop: 2,
  },
});
