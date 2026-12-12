import { getWcaEvent, type WcaEventId } from "@/domain/events/wca-events";

export type ScrambleGeneratorFn = (eventId: WcaEventId) => Promise<string>;

interface CubingScrambleModule {
  randomScrambleForEvent: (eventId: string) => Promise<{ toString(): string }>;
}

let cubingScrambleModulePromise: Promise<CubingScrambleModule> | null = null;

function loadBrowserCubingScramble(): Promise<CubingScrambleModule> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Scramble generation requires a browser environment.")
    );
  }
  if (!cubingScrambleModulePromise) {
    const moduleUrl = `${window.location.origin}/vendor/cubing/scramble/index.js`;
    cubingScrambleModulePromise = import(
      /* webpackIgnore: true */
      /* @vite-ignore */
      moduleUrl
    ) as Promise<CubingScrambleModule>;
  }
  return cubingScrambleModulePromise;
}

async function defaultCubingScrambleGenerator(
  eventId: WcaEventId
): Promise<string> {
  const { randomScrambleForEvent } = await loadBrowserCubingScramble();
  const event = getWcaEvent(eventId);
  const alg = await randomScrambleForEvent(event.cubingEventId);
  return alg.toString().trim();
}

interface EventScrambleBucket {
  history: string[];
  cursor: number;
  buffer: string[];
  refilling: boolean;
}

const DEFAULT_BUFFER_SIZE = 2;
const MAX_HISTORY_SIZE = 50;

export class ScrambleQueue {
  private readonly buckets = new Map<WcaEventId, EventScrambleBucket>();
  private readonly generator: ScrambleGeneratorFn;
  private readonly bufferSize: number;

  constructor(
    generator: ScrambleGeneratorFn = defaultCubingScrambleGenerator,
    bufferSize = DEFAULT_BUFFER_SIZE
  ) {
    this.generator = generator;
    this.bufferSize = Math.max(1, bufferSize);
  }

  private getBucket(eventId: WcaEventId): EventScrambleBucket {
    let bucket = this.buckets.get(eventId);
    if (!bucket) {
      bucket = {
        history: [],
        cursor: -1,
        buffer: [],
        refilling: false,
      };
      this.buckets.set(eventId, bucket);
    }
    return bucket;
  }

  private scheduleRefill(eventId: WcaEventId): void {
    const bucket = this.getBucket(eventId);
    if (bucket.refilling || bucket.buffer.length >= this.bufferSize) {
      return;
    }

    bucket.refilling = true;
    void (async () => {
      try {
        while (bucket.buffer.length < this.bufferSize) {
          const scramble = await this.generator(eventId);
          bucket.buffer.push(scramble);
        }
      } catch {
        // Defer error handling to explicit foreground requests
      } finally {
        bucket.refilling = false;
      }
    })();
  }

  async getCurrent(eventId: WcaEventId): Promise<string> {
    const bucket = this.getBucket(eventId);
    if (bucket.cursor >= 0 && bucket.cursor < bucket.history.length) {
      this.scheduleRefill(eventId);
      return bucket.history[bucket.cursor]!;
    }
    return this.next(eventId);
  }

  async next(eventId: WcaEventId): Promise<string> {
    const bucket = this.getBucket(eventId);

    // If user stepped back in history, advance forward along existing history first
    if (bucket.cursor < bucket.history.length - 1) {
      bucket.cursor += 1;
      return bucket.history[bucket.cursor]!;
    }

    let scramble: string;
    if (bucket.buffer.length > 0) {
      scramble = bucket.buffer.shift()!;
    } else {
      scramble = await this.generator(eventId);
    }

    bucket.history.push(scramble);
    if (bucket.history.length > MAX_HISTORY_SIZE) {
      bucket.history.shift();
    }
    bucket.cursor = bucket.history.length - 1;

    this.scheduleRefill(eventId);
    return scramble;
  }

  previous(eventId: WcaEventId): string | null {
    const bucket = this.getBucket(eventId);
    if (bucket.cursor <= 0) {
      return null;
    }
    bucket.cursor -= 1;
    return bucket.history[bucket.cursor] ?? null;
  }

  canGoPrevious(eventId: WcaEventId): boolean {
    const bucket = this.getBucket(eventId);
    return bucket.cursor > 0;
  }

  setCustomScramble(eventId: WcaEventId, scramble: string): string {
    const trimmed = scramble.trim();
    const bucket = this.getBucket(eventId);
    if (bucket.cursor >= 0 && bucket.cursor < bucket.history.length) {
      bucket.history[bucket.cursor] = trimmed;
    } else {
      bucket.history.push(trimmed);
      bucket.cursor = bucket.history.length - 1;
    }
    return trimmed;
  }

  prefetch(eventId: WcaEventId): void {
    this.scheduleRefill(eventId);
  }
}

export const scrambleQueue = new ScrambleQueue();
