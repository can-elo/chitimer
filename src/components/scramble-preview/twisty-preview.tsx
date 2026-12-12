"use client";

import * as React from "react";
import { Activity, Box } from "lucide-react";
import { getWcaEvent, type WcaEventId } from "@/domain/events/wca-events";
import { MiniTrendChart } from "@/components/analytics/mini-trend-widget";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSettingsStore } from "@/store/use-settings-store";
import { Square1Preview } from "./square1-preview";

interface TwistyPreviewProps {
  eventId: WcaEventId;
  scramble: string;
  onOpenAnalytics: () => void;
  className?: string;
}

interface TwistyPlayerElement extends HTMLElement {
  experimentalSetupAlg: string;
  visualization: string;
}

type ResizeAxis = "corner" | "top" | "side";

export function TwistyPreview({
  eventId,
  scramble,
  onOpenAnalytics,
  className,
}: TwistyPreviewProps) {
  const t = useTranslation();
  const previewMode = useSettingsStore((s) => s.previewMode);
  const cornerWidget = useSettingsStore((s) => s.cornerWidget);
  const cornerWidgetPosition = useSettingsStore((s) => s.cornerWidgetPosition);
  const widthPx = useSettingsStore((s) => s.cornerWidgetWidthPx);
  const heightPx = useSettingsStore((s) => s.cornerWidgetHeightPx);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const playerRef = React.useRef<TwistyPlayerElement | null>(null);
  const [loadError, setLoadError] = React.useState(false);
  const [isResizing, setIsResizing] = React.useState(false);

  const dragRef = React.useRef<{
    pointerId: number;
    axis: ResizeAxis;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);

  const event = getWcaEvent(eventId);
  const isSquare1 = eventId === "sq1";
  const supports3D = eventId !== "clock";
  const effectiveMode: "2D" | "3D" =
    supports3D && previewMode === "3D" ? "3D" : "2D";
  const isBottomLeft = cornerWidgetPosition === "bottom-left";

  // Mount/recreate cubing.js TwistyPlayer cleanly for non-Square-1 puzzles
  React.useEffect(() => {
    if (isSquare1 || cornerWidget !== "scramble") {
      playerRef.current = null;
      return;
    }

    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    setLoadError(false);

    void (async () => {
      try {
        const { TwistyPlayer } = await import("cubing/twisty");
        if (cancelled || !containerRef.current) return;

        containerRef.current.innerHTML = "";
        const player = new TwistyPlayer({
          puzzle: event.twistyPuzzle,
          experimentalSetupAlg: scramble || "",
          visualization: effectiveMode,
          background: "none",
          controlPanel: "none",
          hintFacelets: "none",
          experimentalSetupAnchor: "start",
        }) as unknown as TwistyPlayerElement;

        player.style.width = "100%";
        player.style.height = "100%";
        containerRef.current.appendChild(player);
        playerRef.current = player;
      } catch {
        if (!cancelled) {
          setLoadError(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      playerRef.current = null;
      if (container) {
        container.innerHTML = "";
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.twistyPuzzle, isSquare1, cornerWidget]);

  // Update scramble alg without rebuilding the WebGL/SVG canvas
  React.useEffect(() => {
    if (isSquare1 || !playerRef.current) return;
    try {
      playerRef.current.experimentalSetupAlg = scramble || "";
    } catch {
      // Ignore transient invalid manual scramble strings while editing
    }
  }, [scramble, isSquare1]);

  // Update 2D / 3D visualization mode dynamically
  React.useEffect(() => {
    if (isSquare1 || !playerRef.current) return;
    playerRef.current.visualization = effectiveMode;
  }, [effectiveMode, isSquare1]);

  const beginResize = (
    axis: ResizeAxis,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsResizing(true);
    dragRef.current = {
      pointerId: e.pointerId,
      axis,
      startX: e.clientX,
      startY: e.clientY,
      startW: widthPx,
      startH: heightPx,
    };
  };

  const moveResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const { axis, startX, startY, startW, startH } = dragRef.current;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    const patch: {
      cornerWidgetWidthPx?: number;
      cornerWidgetHeightPx?: number;
    } = {};

    if (axis === "corner" || axis === "side") {
      // For bottom-right widget, dragging left (-dx) widens; for bottom-left, dragging right (+dx) widens
      const deltaW = isBottomLeft ? dx : -dx;
      patch.cornerWidgetWidthPx = Math.min(
        520,
        Math.max(180, Math.round(startW + deltaW))
      );
    }

    if (axis === "corner" || axis === "top") {
      // Both bottom-docked positions grow upward when dragging up (-dy)
      patch.cornerWidgetHeightPx = Math.min(
        440,
        Math.max(140, Math.round(startH - dy))
      );
    }

    updateSettings(patch);
  };

  const endResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsResizing(false);
    }
  };

  const resetSize = () => {
    updateSettings({
      cornerWidgetWidthPx: 244,
      cornerWidgetHeightPx: 196,
    });
  };

  return (
    <div
      data-timer-ignore="true"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
      className={cn(
        "group/widget relative flex flex-col rounded-lg border panel-translucent backdrop-blur-md overflow-hidden select-none",
        isResizing ? "border-border-strong" : "border-border-subtle",
        className
      )}
    >
      {/* Top Edge Resize Handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize widget height"
        onPointerDown={(e) => beginResize("top", e)}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onDoubleClick={resetSize}
        className="absolute inset-x-3 top-0 z-20 h-1.5 cursor-ns-resize touch-none"
      />

      {/* Inner Side Edge Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize widget width"
        onPointerDown={(e) => beginResize("side", e)}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onDoubleClick={resetSize}
        className={cn(
          "absolute inset-y-3 z-20 w-1.5 cursor-ew-resize touch-none",
          isBottomLeft ? "right-0" : "left-0"
        )}
      />

      {/* Diagonal Corner Resize Grip (visible on hover) */}
      <div
        role="separator"
        aria-label="Resize widget"
        onPointerDown={(e) => beginResize("corner", e)}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onDoubleClick={resetSize}
        title="Drag to resize · Double-click to reset"
        className={cn(
          "absolute top-0 z-30 h-4 w-4 touch-none flex items-center justify-center transition-opacity",
          isBottomLeft
            ? "right-0 cursor-nesw-resize"
            : "left-0 cursor-nwse-resize",
          isResizing
            ? "opacity-100"
            : "opacity-0 group-hover/widget:opacity-100"
        )}
      >
        <span
          className={cn(
            "block h-2 w-2 border-t-2 border-fg-secondary",
            isBottomLeft
              ? "border-r-2 rounded-tr-[2px]"
              : "border-l-2 rounded-tl-[2px]"
          )}
        />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between border-b border-border-subtle px-2 py-1.5 gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="inline-flex rounded border border-border-subtle bg-canvas/80 p-0.5">
            <button
              type="button"
              aria-label={t.scramble.previewTitle}
              onClick={() => updateSettings({ cornerWidget: "scramble" })}
              className={cn(
                "p-1 rounded-sm transition-colors cursor-pointer",
                cornerWidget === "scramble"
                  ? "bg-elevated text-fg-primary"
                  : "text-fg-muted hover:text-fg-secondary"
              )}
            >
              <Box className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label={t.analytics.miniTrendTitle}
              onClick={() => updateSettings({ cornerWidget: "trend" })}
              className={cn(
                "p-1 rounded-sm transition-colors cursor-pointer",
                cornerWidget === "trend"
                  ? "bg-elevated text-fg-primary"
                  : "text-fg-muted hover:text-fg-secondary"
              )}
            >
              <Activity className="h-3 w-3" />
            </button>
          </div>

          <span className="text-[11px] font-medium text-fg-secondary tracking-tight truncate">
            {cornerWidget === "scramble"
              ? `${event.shortName} · ${t.scramble.previewTitle}`
              : `${event.shortName} · ${t.analytics.miniTrendTitle}`}
          </span>
        </div>

        {cornerWidget === "scramble" && (
          <div
            role="group"
            aria-label={t.settings.previewMode}
            className="inline-flex rounded border border-border-subtle bg-canvas/80 p-0.5 shrink-0"
          >
            {(["2D", "3D"] as const).map((mode) => {
              const disabled = mode === "3D" && !supports3D;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={disabled}
                  onClick={() => updateSettings({ previewMode: mode })}
                  className={cn(
                    "px-1.5 py-0.5 text-[10px] font-mono font-medium rounded-sm transition-colors",
                    disabled
                      ? "opacity-35 cursor-not-allowed text-fg-muted"
                      : "cursor-pointer",
                    effectiveMode === mode
                      ? "bg-elevated text-fg-primary"
                      : !disabled && "text-fg-muted hover:text-fg-secondary"
                  )}
                >
                  {mode === "2D" ? t.scramble.view2D : t.scramble.view3D}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Resizable Body */}
      <div className="relative flex-1 min-h-0 w-full p-2 flex items-center justify-center">
        {cornerWidget === "trend" ? (
          <MiniTrendChart onOpenAnalytics={onOpenAnalytics} />
        ) : isSquare1 ? (
          <Square1Preview scramble={scramble} mode={effectiveMode} />
        ) : loadError ? (
          <span className="text-[11px] text-fg-muted text-center px-2">
            {t.scramble.error}
          </span>
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}
      </div>
    </div>
  );
}
