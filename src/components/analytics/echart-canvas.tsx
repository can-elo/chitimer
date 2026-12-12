"use client";

import * as React from "react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, ScatterChart } from "echarts/charts";
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ECBasicOption } from "echarts/types/dist/shared";
import { cn } from "@/lib/cn";

echarts.use([
  ScatterChart,
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

export interface ChartThemePalette {
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  surface: string;
  elevated: string;
  gridLine: string;
  scatterDot: string;
}

export function getChartPalette(theme: "dark" | "light"): ChartThemePalette {
  if (theme === "light") {
    return {
      textPrimary: "#111113",
      textSecondary: "#52525b",
      textMuted: "#71717a",
      borderSubtle: "#e4e4ea",
      surface: "#ffffff",
      elevated: "#f4f4f6",
      gridLine: "rgba(0, 0, 0, 0.06)",
      scatterDot: "rgba(24, 24, 27, 0.35)",
    };
  }

  return {
    textPrimary: "#f4f4f6",
    textSecondary: "#a1a1aa",
    textMuted: "#71717a",
    borderSubtle: "#23232a",
    surface: "#111113",
    elevated: "#17171b",
    gridLine: "rgba(255, 255, 255, 0.06)",
    scatterDot: "rgba(244, 244, 246, 0.38)",
  };
}

interface EChartCanvasProps {
  option: ECBasicOption;
  className?: string;
}

export function EChartCanvas({ option, className }: EChartCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const chartRef = React.useRef<echarts.ECharts | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = instance;

    const ro = new ResizeObserver(() => {
      instance.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.setOption(option, { notMerge: true, lazyUpdate: true });
  }, [option]);

  return <div ref={containerRef} className={cn("w-full h-full", className)} />;
}
