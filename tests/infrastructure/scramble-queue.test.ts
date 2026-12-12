import { describe, expect, it, vi } from "vitest";
import { ScrambleQueue } from "@/infrastructure/scramble/scramble-queue";

describe("ScrambleQueue", () => {
  it("generates scrambles, pre-buffers ahead, and supports previous/next history", async () => {
    let seq = 0;
    const generator = vi.fn(async (eventId: string) => {
      seq += 1;
      return `${eventId}-SCRAMBLE-${seq}`;
    });

    const queue = new ScrambleQueue(generator, 2);

    const first = await queue.getCurrent("333");
    expect(first).toBe("333-SCRAMBLE-1");
    expect(queue.canGoPrevious("333")).toBe(false);

    // Wait a microtask tick so background refill completes
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(generator.mock.calls.length).toBeGreaterThanOrEqual(3);

    const second = await queue.next("333");
    expect(second).toBe("333-SCRAMBLE-2");
    expect(queue.canGoPrevious("333")).toBe(true);

    // Step back in history
    expect(queue.previous("333")).toBe("333-SCRAMBLE-1");
    expect(queue.canGoPrevious("333")).toBe(false);

    // Step forward returns cached history item without consuming buffer
    expect(await queue.next("333")).toBe("333-SCRAMBLE-2");
  });

  it("isolates history and buffers per WCA event", async () => {
    const generator = vi.fn(async (eventId: string) => `${eventId}-A`);
    const queue = new ScrambleQueue(generator, 1);

    expect(await queue.getCurrent("333")).toBe("333-A");
    expect(await queue.getCurrent("222")).toBe("222-A");
  });
});
