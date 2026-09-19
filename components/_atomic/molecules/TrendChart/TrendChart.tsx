import { Typography } from "@/components/ui/Typography";
import { alpha, colors } from "@/constants/tokens";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import type { TrendChartProps } from "./TrendChart.types";

/** Room above the tallest point, so the amber dot isn't clipped. */
const TOP = 8;
const BAR_GAP = 8;
const BAR_RADIUS = 6;
/** A day with no sales still gets a stub, so the week reads as seven days. */
const STUB = 4;
const LABEL_WIDTH = 56;

/**
 * A single-series trend, drawn with react-native-svg: ink bars for a week with
 * today in amber, or an ink line over a soft amber wash ending in an amber dot.
 * One series, so no legend; the numbers around it carry the scale. Colours come
 * from colors.chart only.
 */
export function TrendChart({ values, labels, kind, highlightIndex, height = 112, accessibilityLabel }: TrendChartProps) {
  const [width, setWidth] = useState(0);
  const count = values.length;
  const focus = highlightIndex ?? count - 1;
  const max = Math.max(...values, 0);
  const plot = height - TOP;
  const y = (value: number) => TOP + (max > 0 ? plot - (value / max) * plot : plot);

  const barWidth = count > 0 ? (width - BAR_GAP * (count - 1)) / count : 0;
  const x = (index: number) => (count > 1 ? (index / (count - 1)) * width : width / 2);
  const line = values.map((value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(" ");

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 && count > 0 ? (
        <Svg width={width} height={height}>
          {kind === "bars" ? (
            values.map((value, index) => {
              const barHeight = max > 0 && value > 0 ? Math.max(STUB, (value / max) * plot) : STUB;
              return (
                <Rect
                  key={index}
                  x={index * (barWidth + BAR_GAP)}
                  y={height - barHeight}
                  width={barWidth}
                  height={barHeight}
                  rx={Math.min(BAR_RADIUS, barWidth / 2)}
                  fill={value <= 0 ? colors.line : index === focus ? colors.chart.amber : colors.chart.ink}
                />
              );
            })
          ) : max > 0 ? (
            <>
              <Path d={`${line} L${width} ${height} L0 ${height} Z`} fill={alpha(colors.chart.amber, 0.12)} />
              <Path d={line} fill="none" stroke={colors.chart.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              <Circle
                cx={Math.min(Math.max(x(focus), 5), width - 5)}
                cy={y(values[focus] ?? 0)}
                r={4}
                fill={colors.chart.amber}
                stroke={colors.white}
                strokeWidth={2}
              />
            </>
          ) : (
            <Line x1={0} y1={height - 1} x2={width} y2={height - 1} stroke={colors.line} strokeWidth={2} />
          )}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}

      {kind === "bars" ? (
        <View style={styles.barLabels}>
          {labels.map((label, index) => (
            // caption = 12/16
            <Typography key={index} variation="caption" style={[styles.barLabel, index === focus && styles.labelOn]}>
              {label}
            </Typography>
          ))}
        </View>
      ) : (
        <View style={styles.lineLabels}>
          {width > 0
            ? labels.map((label, index) =>
                label ? (
                  <Typography
                    key={index}
                    variation="caption"
                    numberOfLines={1}
                    style={[styles.lineLabel, { left: Math.min(Math.max(x(index) - LABEL_WIDTH / 2, 0), width - LABEL_WIDTH) }]}
                  >
                    {label}
                  </Typography>
                ) : null,
              )
            : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  barLabels: { flexDirection: "row", gap: BAR_GAP, marginTop: 8 },
  barLabel: { flex: 1, textAlign: "center", color: colors.inkFaint },
  labelOn: { color: colors.ink },
  lineLabels: { height: 16, marginTop: 8 },
  lineLabel: { position: "absolute", width: LABEL_WIDTH, textAlign: "center", color: colors.inkFaint },
});
