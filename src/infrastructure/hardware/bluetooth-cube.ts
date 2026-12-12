import type { BluetoothPuzzle } from "cubing/bluetooth";

export interface BluetoothMoveInfo {
  move: string;
  timestampMs: number;
}

export interface BluetoothCubeCallbacks {
  onMove: (info: BluetoothMoveInfo) => void;
  onSolvedDetected: () => void;
  onDisconnected: () => void;
}

export class BluetoothCubeClient {
  private puzzle: BluetoothPuzzle | null = null;
  private connected = false;

  static isSupported(): boolean {
    return typeof navigator !== "undefined" && "bluetooth" in navigator;
  }

  async connect(callbacks: BluetoothCubeCallbacks): Promise<{
    deviceName: string;
    batteryPercent: number | null;
  }> {
    if (!BluetoothCubeClient.isSupported()) {
      throw new Error(
        "Web Bluetooth is not supported in this browser (use Chrome, Edge, or Brave)."
      );
    }

    this.disconnect();

    const { connectSmartPuzzle } = await import("cubing/bluetooth");
    const puzzle = await connectSmartPuzzle();
    this.puzzle = puzzle;
    this.connected = true;

    puzzle.addAlgLeafListener((event) => {
      if (!this.connected) return;
      const move = event.latestAlgLeaf.toString().trim();
      callbacks.onMove({
        move,
        timestampMs: performance.now(),
      });

      // Check solved state asynchronously on cubes that expose KPattern
      void puzzle
        .getPattern()
        .then((pattern) => {
          if (
            this.connected &&
            pattern.experimentalIsSolved({
              ignorePuzzleOrientation: true,
              ignoreCenterOrientation: true,
            })
          ) {
            callbacks.onSolvedDetected();
          }
        })
        .catch(() => {
          // Some smart cubes do not report full state continuously
        });
    });

    puzzle.addEventListener("disconnect", () => {
      this.connected = false;
      this.puzzle = null;
      callbacks.onDisconnected();
    });

    let batteryPercent: number | null = null;
    const maybeBattery = puzzle as unknown as {
      getBattery?: () => Promise<number>;
    };
    if (typeof maybeBattery.getBattery === "function") {
      try {
        const level = await maybeBattery.getBattery();
        if (typeof level === "number" && Number.isFinite(level)) {
          batteryPercent = Math.round(level);
        }
      } catch {
        batteryPercent = null;
      }
    }

    return {
      deviceName: puzzle.name() || "Smart Cube",
      batteryPercent,
    };
  }

  disconnect(): void {
    this.connected = false;
    if (this.puzzle) {
      try {
        this.puzzle.disconnect();
      } catch {
        // Ignore already disconnected GATT errors
      }
      this.puzzle = null;
    }
  }
}
