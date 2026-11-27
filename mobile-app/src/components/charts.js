import i18n from "../i18n";
import React, { useState } from "react";
import { View, Text, StyleSheet, LayoutChangeEvent } from "react-native";
import Svg, { Path, Circle, Line, G, Text as SvgText } from "react-native-svg";
import { colors } from "../theme";

/**
 * Courbe en aire, une ou deux séries (ex. décaissé vs remboursé).
 * data : [{ label, value }] ; secondary : [{ label, value }] optionnel, même longueur.
 */
export function AreaChart({ data = [], secondary, height = 180, color = colors.gold, secondaryColor = colors.success, formatValue = String }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e) => setWidth(e.nativeEvent.layout.width);

  const padTop = 12;
  const padBottom = 24;
  const n = data.length;
  const all = [...data.map((d) => d.value), ...(secondary || []).map((d) => d.value)];
  const max = Math.max(1, ...all);

  const x = (i) => (n <= 1 ? width / 2 : (i * width) / (n - 1));
  const y = (v) => height - padBottom - (v / max) * (height - padTop - padBottom);

  function buildPaths(series) {
    if (!series.length || !width) return { line: "", area: "", points: [] };
    const points = series.map((d, i) => ({ x: x(i), y: y(d.value) }));
    const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const area = `${line} L${points[points.length - 1].x.toFixed(1)},${height - padBottom} L${points[0].x.toFixed(1)},${height - padBottom} Z`;
    return { line, area, points };
  }

  const primary = buildPaths(data);
  const second = secondary ? buildPaths(secondary) : null;
  const step = Math.max(1, Math.ceil(n / 6));

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 && (
        <Svg width={width} height={height}>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} x1={0} x2={width} y1={padTop + f * (height - padTop - padBottom)} y2={padTop + f * (height - padTop - padBottom)} stroke={colors.line} strokeWidth={1} strokeDasharray="4 4" />
          ))}
          <Path d={primary.area} fill={color} fillOpacity={0.14} />
          <Path d={primary.line} stroke={color} strokeWidth={2.5} fill="none" />
          {second && (
            <>
              <Path d={second.area} fill={secondaryColor} fillOpacity={0.1} />
              <Path d={second.line} stroke={secondaryColor} strokeWidth={2} fill="none" strokeDasharray="6 4" />
            </>
          )}
          {primary.points.map((p, i) => (
            <Circle key={`p${i}`} cx={p.x} cy={p.y} r={3.5} fill={colors.white} stroke={color} strokeWidth={2} />
          ))}
          {data.map((d, i) =>
            i % step === 0 ? (
              <SvgText key={`l${i}`} x={x(i)} y={height - 6} fontSize={10} fill={colors.inkSoft} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>
                {d.label}
              </SvgText>
            ) : null
          )}
        </Svg>
      )}
      {!!data.length && (
        <Text style={styles.maxHint}>{i18n.t("common.max")} : {formatValue(max)}</Text>
      )}
    </View>
  );
}

/**
 * Anneau de répartition. segments : [{ label, value, color }]
 */
export function Donut({ segments = [], size = 150, thickness = 16, centerValue, centerLabel }) {
  const total = segments.reduce((s, seg) => s + (seg.value || 0), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <View style={{ alignItems: "center" }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.paper2} strokeWidth={thickness} fill="none" />
          {total > 0 &&
            segments.map((seg, i) => {
              const len = (seg.value / total) * c;
              const el = (
                <Circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={seg.color}
                  strokeWidth={thickness}
                  fill="none"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </Svg>
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
          <Text style={styles.donutValue}>{centerValue}</Text>
          {!!centerLabel && <Text style={styles.donutLabel}>{centerLabel}</Text>}
        </View>
      </View>
      <View style={styles.legend}>
        {segments.map((seg) => (
          <View key={seg.label} style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: seg.color }]} />
            <Text style={styles.legendText}>
              {seg.label} · {seg.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Jauge de risque (0 à 100). Vert < low, orange < high, rouge au-delà.
 */
export function Gauge({ value = 0, size = 200, low = 5, high = 15, label }) {
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const point = (a) => ({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) });
  const arc = (a0, a1) => {
    const p0 = point(a0);
    const p1 = point(a1);
    const large = Math.abs(a0 - a1) > Math.PI ? 1 : 0;
    return `M${p0.x.toFixed(1)},${p0.y.toFixed(1)} A${r},${r} 0 ${large} 1 ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  };
  const color = value <= low ? colors.success : value <= high ? colors.warn : colors.danger;
  const valueEnd = Math.PI * (1 - pct);

  return (
    <View style={{ alignItems: "center" }}>
      <Svg width={size} height={size / 2 + stroke}>
        <G>
          <Path d={arc(Math.PI, 0)} stroke={colors.paper2} strokeWidth={stroke} fill="none" strokeLinecap="round" />
          {pct > 0 && <Path d={arc(Math.PI, valueEnd)} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" />}
        </G>
      </Svg>
      <Text style={[styles.gaugeValue, { color }]}>{value.toFixed(1)}%</Text>
      {!!label && <Text style={styles.gaugeLabel}>{label}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  maxHint: { fontSize: 10.5, color: colors.inkSoft, marginTop: 4 },
  donutValue: { fontSize: 20, fontWeight: "800", color: colors.ink },
  donutLabel: { fontSize: 11, color: colors.inkSoft, marginTop: 2 },
  legend: { marginTop: 12, width: "100%", gap: 6 },
  legendRow: { flexDirection: "row", alignItems: "center" },
  dot: { width: 9, height: 9, borderRadius: 5, marginRight: 8 },
  legendText: { fontSize: 12.5, color: colors.inkSoft },
  gaugeValue: { fontSize: 24, fontWeight: "800", marginTop: -28 },
  gaugeLabel: { fontSize: 12, color: colors.inkSoft, marginTop: 4 },
});
