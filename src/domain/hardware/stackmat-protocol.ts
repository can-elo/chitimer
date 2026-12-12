export type StackmatCommandCode = "I" | "A" | "S" | " " | "L" | "R" | "C";

export type StackmatStateKind =
  | "idle"
  | "left_hand"
  | "right_hand"
  | "both_hands"
  | "ready"
  | "running"
  | "stopped";

export interface StackmatPacket {
  command: StackmatCommandCode;
  state: StackmatStateKind;
  /** Elapsed time reported by the Stackmat display in integer milliseconds. */
  timeMs: number;
  /** True for Gen4 (6 digits, ms precision), false for Gen3 (5 digits, 10ms precision). */
  isGen4: boolean;
}

const VALID_COMMANDS = new Set<string>(["I", "A", "S", " ", "L", "R", "C"]);

function commandToState(cmd: StackmatCommandCode): StackmatStateKind {
  switch (cmd) {
    case "A":
      return "ready";
    case " ":
      return "running";
    case "S":
      return "stopped";
    case "L":
      return "left_hand";
    case "R":
      return "right_hand";
    case "C":
      return "both_hands";
    case "I":
    default:
      return "idle";
  }
}

/**
 * Decodes a raw Gen3 (8-9 byte) or Gen4 (9-10 byte) Stackmat RS232 packet:
 *   Gen3: [cmd, m, s1, s2, c1, c2, checksum, '\n', '\r']
 *   Gen4: [cmd, m, s1, s2, ms1, ms2, ms3, checksum, '\n', '\r']
 * Checksum rule: checksumByte === 64 + sum(digit values).
 */
export function decodeStackmatPacket(
  bytes: readonly number[]
): StackmatPacket | null {
  if (bytes.length < 8) return null;

  const cmdChar = String.fromCharCode(bytes[0]!);
  if (!VALID_COMMANDS.has(cmdChar)) return null;

  // Try Gen4 (6 digits -> indices 1..6, checksum at index 7) first if >= 9 bytes
  if (bytes.length >= 9) {
    const gen4 = tryParseDigits(bytes, 6, cmdChar as StackmatCommandCode);
    if (gen4) return gen4;
  }

  // Fallback to Gen3 (5 digits -> indices 1..5, checksum at index 6)
  return tryParseDigits(bytes, 5, cmdChar as StackmatCommandCode);
}

function tryParseDigits(
  bytes: readonly number[],
  digitCount: 5 | 6,
  command: StackmatCommandCode
): StackmatPacket | null {
  const digits: number[] = [];
  let sum = 0;

  for (let i = 1; i <= digitCount; i += 1) {
    const code = bytes[i]!;
    if (code < 48 || code > 57) return null;
    const digit = code - 48;
    digits.push(digit);
    sum += digit;
  }

  const checksum = bytes[digitCount + 1]!;
  if (checksum !== 64 + sum) return null;

  // Optional trailing LF (10) / CR (13) sanity check if present
  const terminator = bytes[digitCount + 2];
  if (
    terminator !== undefined &&
    terminator !== 10 &&
    terminator !== 13 &&
    terminator !== 0
  ) {
    return null;
  }

  const minutes = digits[0]!;
  const seconds = digits[1]! * 10 + digits[2]!;
  if (seconds >= 60) return null;

  const subMs =
    digitCount === 6
      ? digits[3]! * 100 + digits[4]! * 10 + digits[5]!
      : digits[3]! * 100 + digits[4]! * 10;

  return {
    command,
    state: commandToState(command),
    timeMs: (minutes * 60 + seconds) * 1000 + subMs,
    isGen4: digitCount === 6,
  };
}

/**
 * Stateful 1200-baud RS232 bit/byte decoder for Stackmat audio streams.
 * Processes normalized PCM samples (-1..1) and emits validated StackmatPackets.
 */
export class StackmatStreamDecoder {
  private readonly samplesPerBit: number;
  private readonly inverted: boolean;
  private lastLevel = 1;
  private runLength = 0;
  private bitBuffer: number[] = [];
  private byteBuffer: number[] = [];
  private inFrame = false;

  constructor(sampleRateHz: number, inverted = false) {
    this.samplesPerBit = sampleRateHz / 1200;
    this.inverted = inverted;
  }

  pushSamples(samples: Float32Array | readonly number[]): StackmatPacket[] {
    const packets: StackmatPacket[] = [];
    const threshold = 0.02;

    for (let i = 0; i < samples.length; i += 1) {
      const raw = samples[i]!;
      const value = this.inverted ? -raw : raw;
      const level =
        value > threshold ? 1 : value < -threshold ? 0 : this.lastLevel;

      if (level === this.lastLevel) {
        this.runLength += 1;
      } else {
        this.emitRun(this.lastLevel, this.runLength, packets);
        this.lastLevel = level;
        this.runLength = 1;
      }
    }

    return packets;
  }

  private emitRun(
    level: number,
    length: number,
    outPackets: StackmatPacket[]
  ): void {
    const bitCount = Math.round(length / this.samplesPerBit);
    if (bitCount <= 0) return;

    // Long idle high resets frame alignment
    if (level === 1 && bitCount >= 12) {
      this.bitBuffer = [];
      this.inFrame = false;
      return;
    }

    for (let i = 0; i < Math.min(bitCount, 12); i += 1) {
      if (!this.inFrame) {
        // Wait for RS232 start bit (0)
        if (level === 0) {
          this.inFrame = true;
          this.bitBuffer = [];
        }
        continue;
      }

      this.bitBuffer.push(level);
      if (this.bitBuffer.length === 9) {
        // 8 data bits (LSB first) + 1 stop bit (expected 1)
        const stopBit = this.bitBuffer[8]!;
        if (stopBit === 1) {
          let byte = 0;
          for (let b = 0; b < 8; b += 1) {
            byte |= (this.bitBuffer[b]! & 1) << b;
          }
          this.onByte(byte, outPackets);
        }
        this.inFrame = false;
        this.bitBuffer = [];
      }
    }
  }

  private onByte(byte: number, outPackets: StackmatPacket[]): void {
    const ch = String.fromCharCode(byte);
    if (VALID_COMMANDS.has(ch) && this.byteBuffer.length === 0) {
      this.byteBuffer.push(byte);
      return;
    }

    if (this.byteBuffer.length > 0) {
      this.byteBuffer.push(byte);
      if (byte === 13 || this.byteBuffer.length >= 10) {
        const packet = decodeStackmatPacket(this.byteBuffer);
        if (packet) {
          outPackets.push(packet);
        }
        this.byteBuffer = [];
      } else if (this.byteBuffer.length === 9 && byte === 10) {
        const packet = decodeStackmatPacket(this.byteBuffer);
        if (packet) {
          outPackets.push(packet);
          this.byteBuffer = [];
        }
      }
    }
  }
}
