import { z } from "zod";

export const EasingNameSchema = z.enum([
  "linear",
  "easeIn",
  "easeOut",
  "easeInOut",
  "easeInQuad",
  "easeOutQuad",
  "easeInOutQuad",
  "easeInCubic",
  "easeOutCubic",
  "easeInOutCubic",
  "easeInQuart",
  "easeOutQuart",
  "easeOutBack",
  "easeOutElastic",
  "easeOutBounce",
]);

export type EasingName = z.infer<typeof EasingNameSchema>;

export const AnimatablePropertySchema = z.enum([
  "particleSize",
  "opacity",
  "depthIntensity",
  "explosion",
  "morphProgress",
  "waveAmplitude",
  "vortexStrength",
  "rotationY",
  "cameraDistance",
  "cameraYaw",
  "cameraPitch",
  "brightness",
  "glow",
]);

export type AnimatableProperty = z.infer<typeof AnimatablePropertySchema>;

export const KeyframeSchema = z.object({
  id: z.string(),
  time: z.number().min(0),
  value: z.number(),
  easing: EasingNameSchema.default("easeInOut"),
});

export type Keyframe = z.infer<typeof KeyframeSchema>;

export const AnimationTrackSchema = z.object({
  id: z.string(),
  property: AnimatablePropertySchema,
  label: z.string(),
  enabled: z.boolean().default(true),
  keyframes: z.array(KeyframeSchema).default([]),
});

export type AnimationTrack = z.infer<typeof AnimationTrackSchema>;

export const TimelineDataSchema = z.object({
  duration: z.number().min(0.5).max(300).default(10),
  fps: z.number().int().min(12).max(120).default(60),
  loop: z.boolean().default(true),
  reverse: z.boolean().default(false),
  tracks: z.array(AnimationTrackSchema).default([]),
});

export type TimelineData = z.infer<typeof TimelineDataSchema>;

export function applyEasing(name: EasingName, t: number): number {
  const x = Math.max(0, Math.min(1, t));
  switch (name) {
    case "linear":
      return x;
    case "easeIn":
    case "easeInQuad":
      return x * x;
    case "easeOut":
    case "easeOutQuad":
      return 1 - (1 - x) * (1 - x);
    case "easeInOut":
    case "easeInOutQuad":
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case "easeInCubic":
      return x * x * x;
    case "easeOutCubic":
      return 1 - Math.pow(1 - x, 3);
    case "easeInOutCubic":
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case "easeInQuart":
      return x * x * x * x;
    case "easeOutQuart":
      return 1 - Math.pow(1 - x, 4);
    case "easeOutBack": {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case "easeOutElastic": {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case "easeOutBounce": {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) return n1 * (x - 1.5 / d1) * (x - 1.5 / d1) + 0.75;
      if (x < 2.5 / d1) return n1 * (x - 2.25 / d1) * (x - 2.25 / d1) + 0.9375;
      return n1 * (x - 2.625 / d1) * (x - 2.625 / d1) + 0.984375;
    }
  }
}

export function sortKeyframes(keyframes: Keyframe[]): Keyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

export function evaluateTrack(track: AnimationTrack, time: number): number | undefined {
  if (!track.enabled || track.keyframes.length === 0) return undefined;
  const kfs = sortKeyframes(track.keyframes);
  const first = kfs[0]!;
  const last = kfs[kfs.length - 1]!;
  if (time <= first.time) return first.value;
  if (time >= last.time) return last.value;

  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i]!;
    const b = kfs[i + 1]!;
    if (time >= a.time && time <= b.time) {
      const span = b.time - a.time;
      const rawT = span > 0 ? (time - a.time) / span : 0;
      const eased = applyEasing(a.easing, rawT);
      return a.value + (b.value - a.value) * eased;
    }
  }
  return last.value;
}

export function evaluateTimeline(
  timeline: TimelineData,
  time: number,
): Partial<Record<AnimatableProperty, number>> {
  const result: Partial<Record<AnimatableProperty, number>> = {};
  for (const track of timeline.tracks) {
    const val = evaluateTrack(track, time);
    if (val !== undefined) {
      result[track.property] = val;
    }
  }
  return result;
}

export function createDefaultTimeline(): TimelineData {
  return {
    duration: 10,
    fps: 60,
    loop: true,
    reverse: false,
    tracks: [
      {
        id: "track-explosion",
        property: "explosion",
        label: "Explosion",
        enabled: true,
        keyframes: [
          { id: "kf-exp-1", time: 0, value: 0, easing: "easeInOutCubic" },
          { id: "kf-exp-2", time: 3.5, value: 0, easing: "easeOutCubic" },
          { id: "kf-exp-3", time: 5.5, value: 0.65, easing: "easeInOutCubic" },
          { id: "kf-exp-4", time: 8.5, value: 0, easing: "easeInOutCubic" },
        ],
      },
      {
        id: "track-depth",
        property: "depthIntensity",
        label: "Depth Intensity",
        enabled: true,
        keyframes: [
          { id: "kf-dep-1", time: 0, value: 0.8, easing: "easeInOut" },
          { id: "kf-dep-2", time: 5, value: 1.4, easing: "easeInOut" },
          { id: "kf-dep-3", time: 10, value: 0.8, easing: "easeInOut" },
        ],
      },
      {
        id: "track-wave",
        property: "waveAmplitude",
        label: "Wave Amplitude",
        enabled: false,
        keyframes: [
          { id: "kf-wav-1", time: 0, value: 0.0, easing: "easeInOut" },
          { id: "kf-wav-2", time: 5, value: 0.35, easing: "easeInOut" },
          { id: "kf-wav-3", time: 10, value: 0.0, easing: "easeInOut" },
        ],
      },
      {
        id: "track-rot",
        property: "rotationY",
        label: "Rotation Y",
        enabled: false,
        keyframes: [
          { id: "kf-rot-1", time: 0, value: 0, easing: "linear" },
          { id: "kf-rot-2", time: 10, value: 6.28318, easing: "linear" },
        ],
      },
    ],
  };
}

export class TimelineController {
  private time = 0;
  private playing = false;
  private data: TimelineData;

  constructor(data: TimelineData = createDefaultTimeline()) {
    this.data = data;
  }

  getData(): TimelineData {
    return this.data;
  }

  setData(data: TimelineData): void {
    this.data = data;
    if (this.time > data.duration) this.time = data.duration;
  }

  getTime(): number {
    return this.time;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  play(): void {
    this.playing = true;
  }

  pause(): void {
    this.playing = false;
  }

  stop(): void {
    this.playing = false;
    this.time = this.data.reverse ? this.data.duration : 0;
  }

  seek(time: number): void {
    this.time = Math.max(0, Math.min(this.data.duration, time));
  }

  step(deltaSeconds: number): Partial<Record<AnimatableProperty, number>> {
    if (this.playing) {
      const dir = this.data.reverse ? -1 : 1;
      this.time += deltaSeconds * dir;
      if (this.time > this.data.duration) {
        if (this.data.loop) {
          this.time %= this.data.duration;
        } else {
          this.time = this.data.duration;
          this.playing = false;
        }
      } else if (this.time < 0) {
        if (this.data.loop) {
          this.time = this.data.duration + (this.time % this.data.duration);
        } else {
          this.time = 0;
          this.playing = false;
        }
      }
    }
    return evaluateTimeline(this.data, this.time);
  }
}
