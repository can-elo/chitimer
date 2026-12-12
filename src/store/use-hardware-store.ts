"use client";

import { create } from "zustand";
import type {
  StackmatPacket,
  StackmatStateKind,
} from "@/domain/hardware/stackmat-protocol";
import { BluetoothCubeClient } from "@/infrastructure/hardware/bluetooth-cube";
import { StackmatAudioClient } from "@/infrastructure/hardware/stackmat-audio";
import { useSessionStore } from "./use-session-store";
import { useSettingsStore } from "./use-settings-store";

export type HardwareConnectionStatus =
  | "disconnected"
  | "connecting"
  | "listening"
  | "connected"
  | "error";

interface HardwareStoreState {
  // Stackmat Audio
  stackmatStatus: HardwareConnectionStatus;
  stackmatState: StackmatStateKind;
  stackmatTimeMs: number;
  stackmatSignalLevel: number;
  stackmatError: string | null;

  // Bluetooth Smart Cube
  bluetoothStatus: HardwareConnectionStatus;
  bluetoothDeviceName: string | null;
  bluetoothBattery: number | null;
  bluetoothAutoTimer: boolean;
  bluetoothSolving: boolean;
  bluetoothSolveStartedAt: number | null;
  bluetoothMoves: string[];
  bluetoothError: string | null;

  connectStackmat: () => Promise<void>;
  disconnectStackmat: () => void;

  connectBluetooth: () => Promise<void>;
  disconnectBluetooth: () => void;
  setBluetoothAutoTimer: (enabled: boolean) => void;
  resetBluetoothMoves: () => void;
}

const stackmatClient = new StackmatAudioClient();
const bluetoothClient = new BluetoothCubeClient();

let lastStackmatPacket: StackmatPacket | null = null;
let lastRecordedStackmatTimeMs: number | null = null;

export const useHardwareStore = create<HardwareStoreState>((set, get) => ({
  stackmatStatus: "disconnected",
  stackmatState: "idle",
  stackmatTimeMs: 0,
  stackmatSignalLevel: 0,
  stackmatError: null,

  bluetoothStatus: "disconnected",
  bluetoothDeviceName: null,
  bluetoothBattery: null,
  bluetoothAutoTimer: true,
  bluetoothSolving: false,
  bluetoothSolveStartedAt: null,
  bluetoothMoves: [],
  bluetoothError: null,

  connectStackmat: async () => {
    set({
      stackmatStatus: "connecting",
      stackmatError: null,
      stackmatSignalLevel: 0,
    });

    try {
      await stackmatClient.connect({
        onSignalLevel: (level) => {
          set({ stackmatSignalLevel: level });
        },
        onError: (message) => {
          set({ stackmatStatus: "error", stackmatError: message });
        },
        onPacket: (packet) => {
          const prev = lastStackmatPacket;
          lastStackmatPacket = packet;

          set({
            stackmatStatus: "connected",
            stackmatState: packet.state,
            stackmatTimeMs: packet.timeMs,
            stackmatError: null,
          });

          // Detect Stackmat running -> stopped transition with non-zero time to record solve once
          const wasRunning =
            prev?.state === "running" ||
            (prev !== null && packet.timeMs > prev.timeMs);

          if (
            packet.state === "stopped" &&
            packet.timeMs > 0 &&
            wasRunning &&
            lastRecordedStackmatTimeMs !== packet.timeMs
          ) {
            lastRecordedStackmatTimeMs = packet.timeMs;
            const eventId = useSettingsStore.getState().activeEventId;
            const scramble = useSessionStore.getState().currentScramble;
            void useSessionStore.getState().recordSolve({
              eventId,
              timeMs: packet.timeMs,
              penalty: "OK",
              scramble,
              inputMethod: "stackmat",
            });
          } else if (packet.state === "idle" || packet.state === "ready") {
            lastRecordedStackmatTimeMs = null;
          }
        },
      });

      if (get().stackmatStatus === "connecting") {
        set({ stackmatStatus: "listening" });
      }
    } catch (error) {
      set({
        stackmatStatus: "error",
        stackmatError:
          error instanceof Error
            ? error.message
            : "Microphone access denied or unavailable.",
      });
    }
  },

  disconnectStackmat: () => {
    stackmatClient.disconnect();
    lastStackmatPacket = null;
    lastRecordedStackmatTimeMs = null;
    set({
      stackmatStatus: "disconnected",
      stackmatState: "idle",
      stackmatTimeMs: 0,
      stackmatSignalLevel: 0,
      stackmatError: null,
    });
  },

  connectBluetooth: async () => {
    set({
      bluetoothStatus: "connecting",
      bluetoothError: null,
    });

    try {
      const info = await bluetoothClient.connect({
        onMove: ({ move, timestampMs }) => {
          const state = get();
          const nextMoves = [...state.bluetoothMoves.slice(-99), move];

          if (state.bluetoothAutoTimer && !state.bluetoothSolving) {
            set({
              bluetoothSolving: true,
              bluetoothSolveStartedAt: timestampMs,
              bluetoothMoves: [move],
            });
            useSessionStore.getState().setFocusMode(true);
            return;
          }

          set({ bluetoothMoves: nextMoves });
        },
        onSolvedDetected: () => {
          const state = get();
          if (
            !state.bluetoothAutoTimer ||
            !state.bluetoothSolving ||
            state.bluetoothSolveStartedAt === null
          ) {
            return;
          }

          const elapsedMs = Math.max(
            1,
            Math.floor(performance.now() - state.bluetoothSolveStartedAt)
          );
          const moveCount = state.bluetoothMoves.length;
          const tps =
            elapsedMs > 0
              ? Math.round((moveCount / (elapsedMs / 1000)) * 100) / 100
              : 0;

          set({
            bluetoothSolving: false,
            bluetoothSolveStartedAt: null,
          });
          useSessionStore.getState().setFocusMode(false);

          const eventId = useSettingsStore.getState().activeEventId;
          const scramble = useSessionStore.getState().currentScramble;
          void useSessionStore.getState().recordSolve({
            eventId,
            timeMs: elapsedMs,
            penalty: "OK",
            scramble,
            inputMethod: "bluetooth",
            comment: `${moveCount} moves · ${tps} TPS`,
          });
        },
        onDisconnected: () => {
          useSessionStore.getState().setFocusMode(false);
          set({
            bluetoothStatus: "disconnected",
            bluetoothDeviceName: null,
            bluetoothBattery: null,
            bluetoothSolving: false,
            bluetoothSolveStartedAt: null,
          });
        },
      });

      set({
        bluetoothStatus: "connected",
        bluetoothDeviceName: info.deviceName,
        bluetoothBattery: info.batteryPercent,
        bluetoothMoves: [],
        bluetoothError: null,
      });
    } catch (error) {
      set({
        bluetoothStatus: "error",
        bluetoothError:
          error instanceof Error
            ? error.message
            : "Could not connect to smart cube.",
      });
    }
  },

  disconnectBluetooth: () => {
    bluetoothClient.disconnect();
    useSessionStore.getState().setFocusMode(false);
    set({
      bluetoothStatus: "disconnected",
      bluetoothDeviceName: null,
      bluetoothBattery: null,
      bluetoothSolving: false,
      bluetoothSolveStartedAt: null,
      bluetoothMoves: [],
      bluetoothError: null,
    });
  },

  setBluetoothAutoTimer: (enabled) => {
    set({ bluetoothAutoTimer: enabled });
  },

  resetBluetoothMoves: () => {
    useSessionStore.getState().setFocusMode(false);
    set({
      bluetoothMoves: [],
      bluetoothSolving: false,
      bluetoothSolveStartedAt: null,
    });
  },
}));
