import {
  StackmatStreamDecoder,
  type StackmatPacket,
} from "@/domain/hardware/stackmat-protocol";

export interface StackmatAudioCallbacks {
  onPacket: (packet: StackmatPacket) => void;
  onSignalLevel: (level: number) => void;
  onError: (message: string) => void;
}

export class StackmatAudioClient {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private normalDecoder: StackmatStreamDecoder | null = null;
  private invertedDecoder: StackmatStreamDecoder | null = null;
  private activePolarity: "auto" | "normal" | "inverted" = "auto";
  private lastLevelEmit = 0;

  static isSupported(): boolean {
    return (
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia)
    );
  }

  async connect(callbacks: StackmatAudioCallbacks): Promise<void> {
    if (!StackmatAudioClient.isSupported()) {
      callbacks.onError("Audio input (getUserMedia) is not supported in this browser.");
      return;
    }

    this.disconnect();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) {
      stream.getTracks().forEach((t) => t.stop());
      callbacks.onError("Web Audio API is unavailable.");
      return;
    }

    const audioCtx = new Ctx();
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    const source = audioCtx.createMediaStreamSource(stream);
    const processor = audioCtx.createScriptProcessor(4096, 1, 1);

    this.normalDecoder = new StackmatStreamDecoder(audioCtx.sampleRate, false);
    this.invertedDecoder = new StackmatStreamDecoder(audioCtx.sampleRate, true);
    this.activePolarity = "auto";

    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      const channel = event.inputBuffer.getChannelData(0);

      // Emit throttled RMS signal level for connection diagnostics
      const now = performance.now();
      if (now - this.lastLevelEmit >= 120) {
        this.lastLevelEmit = now;
        let sumSq = 0;
        for (let i = 0; i < channel.length; i += 8) {
          const s = channel[i]!;
          sumSq += s * s;
        }
        const rms = Math.sqrt(sumSq / (channel.length / 8));
        callbacks.onSignalLevel(Math.min(1, rms * 3.5));
      }

      if (this.activePolarity !== "inverted" && this.normalDecoder) {
        const packets = this.normalDecoder.pushSamples(channel);
        if (packets.length > 0) {
          this.activePolarity = "normal";
          callbacks.onPacket(packets[packets.length - 1]!);
          return;
        }
      }

      if (this.activePolarity !== "normal" && this.invertedDecoder) {
        const packets = this.invertedDecoder.pushSamples(channel);
        if (packets.length > 0) {
          this.activePolarity = "inverted";
          callbacks.onPacket(packets[packets.length - 1]!);
        }
      }
    };

    source.connect(processor);
    processor.connect(audioCtx.destination);

    this.stream = stream;
    this.audioCtx = audioCtx;
    this.sourceNode = source;
    this.processorNode = processor;
  }

  disconnect(): void {
    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      this.processorNode.disconnect();
      this.processorNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.normalDecoder = null;
    this.invertedDecoder = null;
    this.activePolarity = "auto";
  }
}
