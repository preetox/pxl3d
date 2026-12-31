import type { RawImageData, SampledParticleData, SamplingConfig } from "./types.js";

export type ImageWorkerStage = "decoding" | "sampling" | "done";

export interface ImageWorkerProgress {
  jobId: number;
  stage: ImageWorkerStage;
  percent: number;
}

export type ImageWorkerRequest =
  | {
      type: "decode";
      jobId: number;
      blob: Blob;
      maxDimension: number;
    }
  | {
      type: "sample";
      jobId: number;
      image: {
        buffer: ArrayBufferLike;
        byteOffset: number;
        byteLength: number;
        width: number;
        height: number;
      };
      depthMap?: {
        buffer: ArrayBufferLike;
        byteOffset: number;
        byteLength: number;
        width: number;
        height: number;
      };
      config: Partial<SamplingConfig>;
    }
  | {
      type: "cancel";
      jobId: number;
    };

export type ImageWorkerResponse =
  | {
      type: "progress";
      jobId: number;
      stage: ImageWorkerStage;
      percent: number;
    }
  | {
      type: "decode-result";
      jobId: number;
      width: number;
      height: number;
      buffer: ArrayBuffer;
    }
  | {
      type: "sample-result";
      jobId: number;
      count: number;
      sourceWidth: number;
      sourceHeight: number;
      aspectRatio: number;
      positions: ArrayBuffer;
      colors: ArrayBuffer;
      alphas: ArrayBuffer;
      depths: ArrayBuffer;
      seeds: ArrayBuffer;
      sizes: ArrayBuffer;
    }
  | {
      type: "error";
      jobId: number;
      message: string;
    };

export function packRawImageForTransfer(image: RawImageData): {
  payload: {
    buffer: ArrayBuffer;
    byteOffset: number;
    byteLength: number;
    width: number;
    height: number;
  };
  transfer: Transferable[];
} {
  const copy = new Uint8ClampedArray(image.data);
  return {
    payload: {
      buffer: copy.buffer,
      byteOffset: copy.byteOffset,
      byteLength: copy.byteLength,
      width: image.width,
      height: image.height,
    },
    transfer: [copy.buffer],
  };
}

export function unpackSampledResult(
  res: Extract<ImageWorkerResponse, { type: "sample-result" }>,
): SampledParticleData {
  return {
    positions: new Float32Array(res.positions),
    colors: new Float32Array(res.colors),
    alphas: new Float32Array(res.alphas),
    depths: new Float32Array(res.depths),
    seeds: new Float32Array(res.seeds),
    sizes: new Float32Array(res.sizes),
    count: res.count,
    sourceWidth: res.sourceWidth,
    sourceHeight: res.sourceHeight,
    aspectRatio: res.aspectRatio,
  };
}
