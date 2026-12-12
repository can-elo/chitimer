"use client";

import * as React from "react";
import { Bluetooth, Mic, RotateCcw } from "lucide-react";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useHardwareStore } from "@/store/use-hardware-store";

export function HardwareStatusPill() {
  const t = useTranslation();

  const stackmatStatus = useHardwareStore((s) => s.stackmatStatus);
  const stackmatState = useHardwareStore((s) => s.stackmatState);
  const stackmatSignalLevel = useHardwareStore((s) => s.stackmatSignalLevel);

  const bluetoothStatus = useHardwareStore((s) => s.bluetoothStatus);
  const bluetoothDeviceName = useHardwareStore((s) => s.bluetoothDeviceName);
  const bluetoothBattery = useHardwareStore((s) => s.bluetoothBattery);
  const bluetoothMoves = useHardwareStore((s) => s.bluetoothMoves);
  const resetBluetoothMoves = useHardwareStore((s) => s.resetBluetoothMoves);

  const stackmatActive =
    stackmatStatus === "listening" || stackmatStatus === "connected";
  const btActive = bluetoothStatus === "connected";

  if (!stackmatActive && !btActive) return null;

  return (
    <div
      data-timer-ignore="true"
      onPointerDown={(e) => e.stopPropagation()}
      className="flex flex-wrap items-center justify-center gap-2 px-4 pt-1"
    >
      {stackmatActive && (
        <div className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-mono">
          <Mic
            className={cn(
              "h-3 w-3",
              stackmatStatus === "connected"
                ? "text-[var(--timer-ready)]"
                : "text-[var(--timer-warn)]"
            )}
          />
          <span className="text-fg-secondary">Stackmat</span>
          <span className="text-fg-muted">·</span>
          <span className="text-fg-primary">
            {stackmatStatus === "connected"
              ? stackmatState === "ready"
                ? t.hardware.handsReady
                : stackmatState === "running"
                  ? t.hardware.handsRunning
                  : t.hardware.handsIdle
              : t.hardware.listening}
          </span>
          <span className="h-1.5 w-10 rounded-full bg-elevated overflow-hidden">
            <span
              className="block h-full bg-[var(--timer-ready)] transition-all duration-75"
              style={{ width: `${Math.round(stackmatSignalLevel * 100)}%` }}
            />
          </span>
        </div>
      )}

      {btActive && (
        <div className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-mono">
          <Bluetooth className="h-3 w-3 text-[#3b82f6]" />
          <span className="text-fg-primary truncate max-w-28">
            {bluetoothDeviceName}
          </span>
          {bluetoothBattery !== null && (
            <span className="text-fg-muted">{bluetoothBattery}%</span>
          )}
          {bluetoothMoves.length > 0 && (
            <>
              <span className="text-fg-muted">·</span>
              <span className="text-fg-secondary">
                {bluetoothMoves.slice(-6).join(" ")} ({bluetoothMoves.length})
              </span>
              <button
                type="button"
                aria-label={t.hardware.clearMoves}
                onClick={resetBluetoothMoves}
                className="text-fg-muted hover:text-fg-primary cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
