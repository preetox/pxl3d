import type { ProjectData } from "@pxl3d/project-format";
import type { RawImageData } from "@pxl3d/image-processing";

export type QualityTier = "low" | "medium" | "high" | "ultra" | "auto";
export type CameraPresetView = "front" | "side" | "top" | "isometric" | "reset";

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  quality?: QualityTier;
  initialProject?: ProjectData;
  preserveDrawingBuffer?: boolean;
}

export interface EngineStats {
  fps: number;
  frameTimeMs: number;
  particleCount: number;
  pixelRatio: number;
  quality: QualityTier;
  drawCalls: number;
  webglVersion: number;
  contextLost: boolean;
}

export interface ParticleBufferSet {
  positions: Float32Array;
  colors: Float32Array;
  alphas: Float32Array;
  depths: Float32Array;
  seeds: Float32Array;
  sizes: Float32Array;
  count: number;
}

export interface GeneratorContext {
  count: number;
  scale: number;
  seed: number;
  depthIntensity: number;
  depthMethod: ProjectData["generation"]["depthMethod"];
  depthInvert: boolean;
  depthSmoothing: number;
  depthOffset: number;
  depthRange: number;
  depthExaggeration: number;
  surfaceIrregularity: number;
  density: number;
  sampleStep: number;
  alphaThreshold: number;
  edgeAware: boolean;
  volumeThickness: number;
  volumeDistribution: "uniform" | "gaussian" | "layered";
  image?: RawImageData | null;
  depthMap?: RawImageData | null;
}

export interface ParticleGenerator {
  id: string;
  name: string;
  description: string;
  category: "image" | "geometry" | "cosmic" | "experimental";
  requiresImage?: boolean;
  generate: (ctx: GeneratorContext) => ParticleBufferSet;
}

export interface AudioMetrics {
  bass: number;
  mid: number;
  treble: number;
  amplitude: number;
  active: boolean;
}

export interface AudioReactivityConfig {
  enabled: boolean;
  sensitivity: number;
  smoothing: number;
  targetSize: boolean;
  targetWave: boolean;
  targetExplosion: boolean;
  targetBrightness: boolean;
}

export interface PngExportOptions {
  scale: 1 | 2 | 4;
  transparent: boolean;
}

export interface VideoExportOptions {
  width: number;
  height: number;
  fps: number;
  duration: number;
  transparent?: boolean;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

export interface GifExportOptions {
  width: number;
  height: number;
  fps: number;
  duration: number;
  quality?: number;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

export interface EngineEventMap {
  stats: EngineStats;
  ready: { webglVersion: number; maxPointSize: number };
  generated: { mode: string; count: number; durationMs: number };
  error: { message: string; source: string };
  contextLost: void;
  contextRestored: void;
  timelineTick: { time: number; playing: boolean };
  audio: AudioMetrics;
}

export type QualityLimits = {
  maxParticles: number;
  pixelRatioCap: number;
};

export const QUALITY_PRESETS: Record<Exclude<QualityTier, "auto">, QualityLimits> = {
  low: { maxParticles: 100000, pixelRatioCap: 1.0 },
  medium: { maxParticles: 250000, pixelRatioCap: 1.5 },
  high: { maxParticles: 500000, pixelRatioCap: 2.0 },
  ultra: { maxParticles: 1000000, pixelRatioCap: 2.5 },
};
