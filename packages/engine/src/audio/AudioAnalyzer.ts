import type { AudioMetrics } from "../types/index.js";

/**
 * Local-only Web Audio API analyzer for audio-reactive particles.
 * No audio data ever leaves the browser.
 */
export class AudioAnalyzer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private sourceNode: MediaElementAudioSourceNode | MediaStreamAudioSourceNode | null = null;
  private mediaStream: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private smoothBass = 0;
  private smoothMid = 0;
  private smoothTreble = 0;
  private muted = false;
  private active = false;

  async startMicrophone(): Promise<void> {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone input is not supported in this browser.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.mediaStream = stream;
    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.sourceNode = this.ctx.createMediaStreamSource(stream);
    this.sourceNode.connect(this.analyser);
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.active = true;
  }

  async startSystemAudio(onEnded?: () => void): Promise<void> {
    this.stop();
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error(
        "Tab/system audio capture isn't supported in this browser. Try desktop Chrome or Edge.",
      );
    }
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
    });
    const audioTracks = stream.getAudioTracks();
    // Stop video tracks immediately — we only analyze the audio stream locally.
    stream.getVideoTracks().forEach((t) => t.stop());

    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error(
        'No audio track was shared. Please pick a browser tab or screen and check "Share audio".',
      );
    }

    const audioOnlyStream = new MediaStream(audioTracks);
    audioTracks[0]?.addEventListener("ended", () => {
      this.stop();
      onEnded?.();
    });

    this.mediaStream = audioOnlyStream;
    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.sourceNode = this.ctx.createMediaStreamSource(audioOnlyStream);
    this.sourceNode.connect(this.analyser);
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.active = true;
  }

  async startFile(file: File): Promise<void> {
    this.stop();
    this.objectUrl = URL.createObjectURL(file);
    const el = new Audio(this.objectUrl);
    el.loop = true;
    el.crossOrigin = "anonymous";
    this.audioEl = el;
    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.sourceNode = this.ctx.createMediaElementSource(el);
    this.sourceNode.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    await el.play();
    this.active = true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audioEl) {
      this.audioEl.muted = muted;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  isActive(): boolean {
    return this.active;
  }

  sample(smoothing = 0.8, sensitivity = 1.0): AudioMetrics {
    if (!this.active || !this.analyser || !this.freqData || this.muted) {
      this.smoothBass *= 0.9;
      this.smoothMid *= 0.9;
      this.smoothTreble *= 0.9;
      return {
        bass: this.smoothBass,
        mid: this.smoothMid,
        treble: this.smoothTreble,
        amplitude: (this.smoothBass + this.smoothMid + this.smoothTreble) / 3,
        active: this.active,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const n = this.freqData.length;
    const bassEnd = Math.max(1, Math.floor(n * 0.12));
    const midEnd = Math.max(bassEnd + 1, Math.floor(n * 0.45));

    let bSum = 0;
    let mSum = 0;
    let tSum = 0;
    for (let i = 0; i < n; i++) {
      const v = (this.freqData[i] ?? 0) / 255;
      if (i < bassEnd) bSum += v;
      else if (i < midEnd) mSum += v;
      else tSum += v;
    }

    const rawBass = Math.min(1, (bSum / bassEnd) * sensitivity);
    const rawMid = Math.min(1, (mSum / Math.max(1, midEnd - bassEnd)) * sensitivity);
    const rawTreble = Math.min(1, (tSum / Math.max(1, n - midEnd)) * sensitivity);

    const k = Math.max(0, Math.min(0.98, smoothing));
    this.smoothBass = this.smoothBass * k + rawBass * (1 - k);
    this.smoothMid = this.smoothMid * k + rawMid * (1 - k);
    this.smoothTreble = this.smoothTreble * k + rawTreble * (1 - k);

    return {
      bass: this.smoothBass,
      mid: this.smoothMid,
      treble: this.smoothTreble,
      amplitude: (this.smoothBass + this.smoothMid + this.smoothTreble) / 3,
      active: true,
    };
  }

  stop(): void {
    this.active = false;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = "";
      this.audioEl = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.freqData = null;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothTreble = 0;
  }
}
