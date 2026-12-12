import { describe, expect, it } from "vitest";
import {
  decodeStackmatPacket,
  StackmatStreamDecoder,
} from "@/domain/hardware/stackmat-protocol";

function buildPacketBytes(cmd: string, digits: string): number[] {
  const bytes = [cmd.charCodeAt(0)];
  let sum = 0;
  for (const ch of digits) {
    bytes.push(ch.charCodeAt(0));
    sum += Number.parseInt(ch, 10);
  }
  bytes.push(64 + sum);
  bytes.push(10); // LF
  bytes.push(13); // CR
  return bytes;
}

function synthesizeRs232Audio(
  bytes: number[],
  sampleRate: number,
  inverted = false
): Float32Array {
  const samplesPerBit = Math.round(sampleRate / 1200);
  const bits: number[] = [];

  // Leading idle high
  for (let i = 0; i < 16; i += 1) bits.push(1);

  for (const byte of bytes) {
    bits.push(0); // Start bit
    for (let b = 0; b < 8; b += 1) {
      bits.push((byte >> b) & 1);
    }
    bits.push(1); // Stop bit
  }

  // Trailing idle high
  for (let i = 0; i < 16; i += 1) bits.push(1);

  const signal = new Float32Array(bits.length * samplesPerBit);
  for (let i = 0; i < bits.length; i += 1) {
    const level = bits[i] === 1 ? 0.8 : -0.8;
    const val = inverted ? -level : level;
    signal.fill(val, i * samplesPerBit, (i + 1) * samplesPerBit);
  }
  return signal;
}

describe("Stackmat Gen3/Gen4 protocol decoder", () => {
  it("decodes valid Gen4 (6-digit) packets with exact ms precision", () => {
    // 1:05.432 -> digits "105432"
    const bytes = buildPacketBytes("S", "105432");
    const packet = decodeStackmatPacket(bytes);
    expect(packet).toEqual({
      command: "S",
      state: "stopped",
      timeMs: 65432,
      isGen4: true,
    });
  });

  it("decodes valid Gen3 (5-digit) packets with 10ms precision", () => {
    // 0:12.34 -> digits "01234"
    const bytes = buildPacketBytes(" ", "01234");
    const packet = decodeStackmatPacket(bytes);
    expect(packet).toEqual({
      command: " ",
      state: "running",
      timeMs: 12340,
      isGen4: false,
    });
  });

  it("rejects corrupted checksums or invalid command headers", () => {
    const badChecksum = buildPacketBytes("A", "000000");
    badChecksum[7] = badChecksum[7]! + 1;
    expect(decodeStackmatPacket(badChecksum)).toBeNull();

    const badCmd = buildPacketBytes("X", "000000");
    expect(decodeStackmatPacket(badCmd)).toBeNull();
  });

  it("decodes synthesized 1200-baud PCM audio in both normal and inverted polarities", () => {
    const sampleRate = 48000;
    const rawBytes = buildPacketBytes("S", "009876");

    const normalPcm = synthesizeRs232Audio(rawBytes, sampleRate, false);
    const normalDecoder = new StackmatStreamDecoder(sampleRate, false);
    const normalOut = normalDecoder.pushSamples(normalPcm);
    expect(normalOut).toHaveLength(1);
    expect(normalOut[0]?.timeMs).toBe(9876);
    expect(normalOut[0]?.state).toBe("stopped");

    const invertedPcm = synthesizeRs232Audio(rawBytes, sampleRate, true);
    const invertedDecoder = new StackmatStreamDecoder(sampleRate, true);
    const invertedOut = invertedDecoder.pushSamples(invertedPcm);
    expect(invertedOut).toHaveLength(1);
    expect(invertedOut[0]?.timeMs).toBe(9876);
  });
});
