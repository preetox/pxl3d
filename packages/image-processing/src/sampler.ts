import {
  ALLOWED_IMAGE_MIME_TYPES,
  DEFAULT_MAX_DIMENSION,
  DEFAULT_MAX_FILE_BYTES,
  type DepthConfig,
  type ImageValidationResult,
  type RawImageData,
  type SampledParticleData,
  type SamplingConfig,
  SamplingConfigSchema,
} from "./types.js";
import { createSeededRandom, fbm2D } from "./noise.js";

/**
 * Relative luminance (Rec. 709) normalized to [0, 1].
 */
export function computeLuminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Simple RGB grayscale average normalized to [0, 1].
 */
export function computeGrayscale(r: number, g: number, b: number): number {
  return (r + g + b) / (3 * 255);
}

/**
 * Computes normalized Sobel edge magnitude map in [0, 1].
 */
export function computeEdgeMap(image: RawImageData): Float32Array {
  const { data, width, height } = image;
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    lum[i] = computeLuminance(data[idx] ?? 0, data[idx + 1] ?? 0, data[idx + 2] ?? 0);
  }

  const edges = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const tl = lum[(y - 1) * width + (x - 1)] ?? 0;
      const tc = lum[(y - 1) * width + x] ?? 0;
      const tr = lum[(y - 1) * width + (x + 1)] ?? 0;
      const ml = lum[y * width + (x - 1)] ?? 0;
      const mr = lum[y * width + (x + 1)] ?? 0;
      const bl = lum[(y + 1) * width + (x - 1)] ?? 0;
      const bc = lum[(y + 1) * width + x] ?? 0;
      const br = lum[(y + 1) * width + (x + 1)] ?? 0;

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 1.2);
      edges[y * width + x] = mag;
    }
  }
  return edges;
}

/**
 * Multi-pass separable box blur for smoothing depth values.
 */
export function smoothDepthMap(
  depth: Float32Array,
  width: number,
  height: number,
  passes: number,
): Float32Array {
  if (passes <= 0 || width < 3 || height < 3) return depth;
  let current = new Float32Array(depth);
  let next = new Float32Array(depth.length);

  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            sum += current[ny * width + nx] ?? 0;
            count++;
          }
        }
        next[y * width + x] = count > 0 ? sum / count : 0;
      }
    }
    const tmp = current;
    current = next;
    next = tmp;
  }

  return current;
}

/**
 * Computes raw normalized depth [0, 1] for a pixel based on the chosen procedural method.
 */
export function computeDepthValue(
  r: number,
  g: number,
  b: number,
  nx: number,
  ny: number,
  edgeVal: number,
  seed: number,
  config: DepthConfig,
  customDepthSample?: number,
): number {
  let d = 0;
  switch (config.method) {
    case "luminance":
      d = computeLuminance(r, g, b);
      break;
    case "grayscale":
      d = computeGrayscale(r, g, b);
      break;
    case "radial": {
      const dist = Math.sqrt(nx * nx + ny * ny);
      d = Math.max(0, 1 - dist * 1.15);
      break;
    }
    case "gradient":
      d = Math.max(0, Math.min(1, (nx + 1) * 0.25 + (1 - (ny + 1) * 0.5) * 0.5));
      break;
    case "noise":
      d = fbm2D((nx + 1) * 2.5, (ny + 1) * 2.5, seed, 3);
      break;
    case "edge":
      d = edgeVal;
      break;
    case "depth-map":
      d = customDepthSample !== undefined ? customDepthSample : computeLuminance(r, g, b);
      break;
  }

  if (config.invert) {
    d = 1 - d;
  }

  // Exaggerate contrast around midpoint
  if (config.exaggeration !== 1) {
    const centered = d - 0.5;
    d = Math.max(0, Math.min(1, 0.5 + centered * config.exaggeration));
  }

  if (config.irregularity > 0) {
    const jitter = (fbm2D((nx + 1) * 6, (ny + 1) * 6, seed + 19, 2) - 0.5) * config.irregularity;
    d = Math.max(0, Math.min(1, d + jitter * 0.35));
  }

  return d;
}

/**
 * Core pure image-to-particle sampler. Works identically inside Web Workers and Node tests.
 */
export function sampleImagePixels(
  image: RawImageData,
  partialConfig: Partial<SamplingConfig> = {},
  customDepthMap?: RawImageData,
): SampledParticleData {
  const config = SamplingConfigSchema.parse(partialConfig);
  const { width, height, data } = image;
  const aspectRatio = height > 0 ? width / height : 1;

  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return {
      positions: new Float32Array(0),
      colors: new Float32Array(0),
      alphas: new Float32Array(0),
      depths: new Float32Array(0),
      seeds: new Float32Array(0),
      sizes: new Float32Array(0),
      count: 0,
      sourceWidth: width,
      sourceHeight: height,
      aspectRatio,
    };
  }

  const rng = createSeededRandom(config.seed);
  const needsEdge = config.edgeAware || config.depth.method === "edge";
  const edgeMap = needsEdge ? computeEdgeMap(image) : null;

  // Estimate step based on density & maxParticles so we never blow memory
  const baseStep = Math.max(1, config.sampleStep);
  const approxGrid = (width / baseStep) * (height / baseStep) * config.density;
  const effectiveStep =
    approxGrid > config.maxParticles
      ? Math.max(baseStep, Math.ceil(Math.sqrt((width * height * config.density) / config.maxParticles)))
      : baseStep;

  // First pass: build raw depth field on full image if smoothing is requested
  let fullDepthField: Float32Array | null = null;
  if (config.depth.smoothing > 0) {
    const rawDepth = new Float32Array(width * height);
    for (let y = 0; y < height; y++) {
      const ny = (y / Math.max(1, height - 1)) * 2 - 1;
      for (let x = 0; x < width; x++) {
        const nx = (x / Math.max(1, width - 1)) * 2 - 1;
        const pIdx = y * width + x;
        const cIdx = pIdx * 4;
        let dmSample: number | undefined;
        if (customDepthMap && customDepthMap.width > 0 && customDepthMap.height > 0) {
          const dx = Math.min(customDepthMap.width - 1, Math.floor((x / width) * customDepthMap.width));
          const dy = Math.min(customDepthMap.height - 1, Math.floor((y / height) * customDepthMap.height));
          const di = (dy * customDepthMap.width + dx) * 4;
          dmSample = computeLuminance(
            customDepthMap.data[di] ?? 0,
            customDepthMap.data[di + 1] ?? 0,
            customDepthMap.data[di + 2] ?? 0,
          );
        }
        rawDepth[pIdx] = computeDepthValue(
          data[cIdx] ?? 0,
          data[cIdx + 1] ?? 0,
          data[cIdx + 2] ?? 0,
          nx,
          ny,
          edgeMap ? (edgeMap[pIdx] ?? 0) : 0,
          config.seed,
          config.depth,
          dmSample,
        );
      }
    }
    fullDepthField = smoothDepthMap(rawDepth, width, height, config.depth.smoothing);
  }

  const posList: number[] = [];
  const colList: number[] = [];
  const alphaList: number[] = [];
  const depthList: number[] = [];
  const seedList: number[] = [];
  const sizeList: number[] = [];

  const halfW = (aspectRatio >= 1 ? config.scale : config.scale * aspectRatio) * 0.5;
  const halfH = (aspectRatio >= 1 ? config.scale / aspectRatio : config.scale) * 0.5;

  for (let y = 0; y < height; y += effectiveStep) {
    const ny = (y / Math.max(1, height - 1)) * 2 - 1;
    for (let x = 0; x < width; x += effectiveStep) {
      if (alphaList.length >= config.maxParticles) break;

      const pIdx = y * width + x;
      const cIdx = pIdx * 4;
      const a = data[cIdx + 3] ?? 0;
      if (a <= config.alphaThreshold) continue;

      const edgeVal = edgeMap ? (edgeMap[pIdx] ?? 0) : 0;
      // Edge-aware sampling retains edges even at lower density
      const keepProb = config.edgeAware
        ? Math.min(1, config.density * 0.55 + edgeVal * 0.9)
        : config.density;
      if (rng() > keepProb) continue;

      const r = data[cIdx] ?? 0;
      const g = data[cIdx + 1] ?? 0;
      const b = data[cIdx + 2] ?? 0;
      const nx = (x / Math.max(1, width - 1)) * 2 - 1;

      let d: number;
      if (fullDepthField) {
        d = fullDepthField[pIdx] ?? 0;
      } else {
        let dmSample: number | undefined;
        if (customDepthMap && customDepthMap.width > 0 && customDepthMap.height > 0) {
          const dx = Math.min(customDepthMap.width - 1, Math.floor((x / width) * customDepthMap.width));
          const dy = Math.min(customDepthMap.height - 1, Math.floor((y / height) * customDepthMap.height));
          const di = (dy * customDepthMap.width + dx) * 4;
          dmSample = computeLuminance(
            customDepthMap.data[di] ?? 0,
            customDepthMap.data[di + 1] ?? 0,
            customDepthMap.data[di + 2] ?? 0,
          );
        }
        d = computeDepthValue(r, g, b, nx, ny, edgeVal, config.seed, config.depth, dmSample);
      }

      const px = nx * halfW;
      const py = -ny * halfH;
      const pz = (d - 0.5) * config.depth.range * config.depth.intensity + config.depth.offset;

      posList.push(px, py, pz);

      const br = config.brightness;
      if (config.preserveColor) {
        colList.push(
          Math.min(1, (r / 255) * br),
          Math.min(1, (g / 255) * br),
          Math.min(1, (b / 255) * br),
        );
      } else {
        const lum = Math.min(1, computeLuminance(r, g, b) * br);
        colList.push(lum, lum, lum);
      }

      alphaList.push(a / 255);
      depthList.push(d);
      const s = rng();
      seedList.push(s);
      sizeList.push(0.75 + s * 0.5 + (config.edgeAware ? edgeVal * 0.35 : 0));
    }
    if (alphaList.length >= config.maxParticles) break;
  }

  return {
    positions: new Float32Array(posList),
    colors: new Float32Array(colList),
    alphas: new Float32Array(alphaList),
    depths: new Float32Array(depthList),
    seeds: new Float32Array(seedList),
    sizes: new Float32Array(sizeList),
    count: alphaList.length,
    sourceWidth: width,
    sourceHeight: height,
    aspectRatio,
  };
}

/**
 * Validates an uploaded image file by MIME type and size before decoding.
 */
export function validateImageFile(
  file: { type: string; size: number; name?: string },
  maxBytes = DEFAULT_MAX_FILE_BYTES,
): ImageValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: `Unsupported image type "${file.type || "unknown"}". Please use PNG, JPEG, or WebP.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: "Image file is empty." };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `Image file exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }
  return { valid: true };
}

/**
 * Browser helper: decodes a File/Blob/HTMLImageElement into RawImageData using ImageBitmap.
 */
export async function decodeImageToPixelData(
  source: Blob | File,
  maxDimension = 512,
): Promise<RawImageData> {
  const bitmap = await createImageBitmap(source);
  try {
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    if (srcW > DEFAULT_MAX_DIMENSION || srcH > DEFAULT_MAX_DIMENSION) {
      // Scale down safely rather than crashing GPU/memory
    }
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context for image decoding.");
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    return {
      data: imgData.data,
      width: targetW,
      height: targetH,
    };
  } finally {
    bitmap.close();
  }
}

/**
 * Generates a built-in procedural sample portrait/prism RawImageData so the studio opens
 * with a rich recognizable image-derived 3D particle scene immediately before upload.
 */
export function createSampleArtwork(width = 160, height = 160): RawImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const ny = (y / (height - 1)) * 2 - 1;
    for (let x = 0; x < width; x++) {
      const nx = (x / (width - 1)) * 2 - 1;
      const dist = Math.sqrt(nx * nx + ny * ny);
      const angle = Math.atan2(ny, nx);
      const idx = (y * width + x) * 4;

      // Sculpted luminous geometric emblem (crisp, iconic, high contrast in 3D depth)
      const ring1 = Math.exp(-Math.pow((dist - 0.62) / 0.14, 2));
      const ring2 = Math.exp(-Math.pow((dist - 0.28) / 0.12, 2));
      const core = Math.exp(-Math.pow(dist / 0.18, 2));
      const rays = 0.5 + 0.5 * Math.cos(angle * 6 + dist * 4.5);
      const diamond = Math.max(0, 1 - (Math.abs(nx) + Math.abs(ny)) * 1.15);

      const intensity = Math.min(1, ring1 * (0.6 + 0.4 * rays) + ring2 * 0.9 + core + diamond * 0.45);
      if (dist > 0.95 && intensity < 0.08) {
        data[idx + 3] = 0;
        continue;
      }

      const t = 0.5 + 0.5 * Math.sin(angle * 2 - dist * 3.0);
      const r = Math.min(255, Math.round(40 + intensity * (180 + t * 75)));
      const g = Math.min(255, Math.round(80 + intensity * (175 - t * 40)));
      const b = Math.min(255, Math.round(140 + intensity * 115));
      const a = Math.min(255, Math.round(Math.pow(intensity, 0.7) * 255));

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = a > 18 ? a : 0;
    }
  }
  return { data, width, height };
}
