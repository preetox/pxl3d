import { z } from "zod";

export const DepthMethodSchema = z.enum([
  "luminance",
  "grayscale",
  "radial",
  "gradient",
  "noise",
  "edge",
  "depth-map",
]);

export type DepthMethod = z.infer<typeof DepthMethodSchema>;

export const DepthConfigSchema = z.object({
  method: DepthMethodSchema.default("luminance"),
  intensity: z.number().min(0).max(5).default(0.8),
  invert: z.boolean().default(false),
  smoothing: z.number().int().min(0).max(6).default(0),
  offset: z.number().min(-5).max(5).default(0),
  range: z.number().min(0).max(10).default(2.0),
  exaggeration: z.number().min(0.1).max(4).default(1.0),
  irregularity: z.number().min(0).max(2).default(0.0),
});

export type DepthConfig = z.infer<typeof DepthConfigSchema>;

export const SamplingConfigSchema = z.object({
  density: z.number().min(0.05).max(1).default(0.65),
  sampleStep: z.number().int().min(1).max(16).default(2),
  alphaThreshold: z.number().min(0).max(255).default(24),
  scale: z.number().min(0.1).max(10).default(4.0),
  edgeAware: z.boolean().default(false),
  maxParticles: z.number().int().min(100).max(2000000).default(500000),
  seed: z.number().int().default(42),
  depth: DepthConfigSchema.default({}),
  preserveColor: z.boolean().default(true),
  brightness: z.number().min(0).max(3).default(1.0),
});

export type SamplingConfig = z.infer<typeof SamplingConfigSchema>;

export interface RawImageData {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

export interface SampledParticleData {
  positions: Float32Array;
  colors: Float32Array;
  alphas: Float32Array;
  depths: Float32Array;
  seeds: Float32Array;
  sizes: Float32Array;
  count: number;
  sourceWidth: number;
  sourceHeight: number;
  aspectRatio: number;
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const DEFAULT_MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const DEFAULT_MAX_DIMENSION = 4096;
