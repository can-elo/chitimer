import type { InputMethod } from "@/domain/solves/types";

export interface TimerInputHandlers {
  onPressStart: (now: number) => void;
  onPressEnd: (now: number) => void;
  onStopInput: (now: number) => void;
  onCancel: (now: number) => void;
}

/**
 * Contract for timer input adapters.
 * Phase 1 uses keyboard + touch; Phase 5 plugs Stackmat audio and Bluetooth smart cubes here.
 */
export interface TimerInputSource {
  readonly id: string;
  readonly method: InputMethod;
  connect(handlers: TimerInputHandlers): () => void;
}
