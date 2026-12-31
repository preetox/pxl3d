import { sampleImagePixels } from "./sampler.js";
import type { ImageWorkerRequest, ImageWorkerResponse } from "./workerProtocol.js";

interface WorkerGlobalLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<ImageWorkerRequest>) => void): void;
}

const workerSelf = self as unknown as WorkerGlobalLike;
const cancelledJobs = new Set<number>();

function post(msg: ImageWorkerResponse, transfer: Transferable[] = []): void {
  workerSelf.postMessage(msg, transfer);
}

async function handleDecode(jobId: number, blob: Blob, maxDimension: number): Promise<void> {
  if (cancelledJobs.has(jobId)) return;
  post({ type: "progress", jobId, stage: "decoding", percent: 15 });

  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas !== "function") {
    throw new Error("OffscreenCanvas/createImageBitmap is unavailable in this worker.");
  }

  const bitmap = await createImageBitmap(blob);
  try {
    if (cancelledJobs.has(jobId)) return;
    const scale = Math.min(1, maxDimension / Math.max(1, bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Could not acquire OffscreenCanvas 2D context in worker.");
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    post({ type: "progress", jobId, stage: "decoding", percent: 75 });

    const imgData = ctx.getImageData(0, 0, width, height);
    const out = new Uint8ClampedArray(imgData.data);
    post({ type: "progress", jobId, stage: "done", percent: 100 });
    post(
      {
        type: "decode-result",
        jobId,
        width,
        height,
        buffer: out.buffer,
      },
      [out.buffer],
    );
  } finally {
    bitmap.close();
  }
}

function handleSample(req: Extract<ImageWorkerRequest, { type: "sample" }>): void {
  const { jobId, image, depthMap, config } = req;
  if (cancelledJobs.has(jobId)) return;

  post({ type: "progress", jobId, stage: "sampling", percent: 25 });
  const rawImg = {
    data: new Uint8ClampedArray(image.buffer, image.byteOffset, image.byteLength),
    width: image.width,
    height: image.height,
  };
  const rawDepth = depthMap
    ? {
        data: new Uint8ClampedArray(depthMap.buffer, depthMap.byteOffset, depthMap.byteLength),
        width: depthMap.width,
        height: depthMap.height,
      }
    : undefined;

  const sampled = sampleImagePixels(rawImg, config, rawDepth);
  if (cancelledJobs.has(jobId)) return;

  const positions = new Float32Array(sampled.positions);
  const colors = new Float32Array(sampled.colors);
  const alphas = new Float32Array(sampled.alphas);
  const depths = new Float32Array(sampled.depths);
  const seeds = new Float32Array(sampled.seeds);
  const sizes = new Float32Array(sampled.sizes);

  post({ type: "progress", jobId, stage: "done", percent: 100 });
  post(
    {
      type: "sample-result",
      jobId,
      count: sampled.count,
      sourceWidth: sampled.sourceWidth,
      sourceHeight: sampled.sourceHeight,
      aspectRatio: sampled.aspectRatio,
      positions: positions.buffer,
      colors: colors.buffer,
      alphas: alphas.buffer,
      depths: depths.buffer,
      seeds: seeds.buffer,
      sizes: sizes.buffer,
    },
    [
      positions.buffer,
      colors.buffer,
      alphas.buffer,
      depths.buffer,
      seeds.buffer,
      sizes.buffer,
    ],
  );
}

workerSelf.addEventListener("message", (event: MessageEvent<ImageWorkerRequest>) => {
  const req = event.data;
  if (!req) return;

  if (req.type === "cancel") {
    cancelledJobs.add(req.jobId);
    return;
  }

  cancelledJobs.delete(req.jobId);
  if (req.type === "decode") {
    void handleDecode(req.jobId, req.blob, req.maxDimension).catch((err: unknown) => {
      if (!cancelledJobs.has(req.jobId)) {
        post({
          type: "error",
          jobId: req.jobId,
          message: err instanceof Error ? err.message : "Worker image decode failed.",
        });
      }
    });
  } else if (req.type === "sample") {
    try {
      handleSample(req);
    } catch (err: unknown) {
      if (!cancelledJobs.has(req.jobId)) {
        post({
          type: "error",
          jobId: req.jobId,
          message: err instanceof Error ? err.message : "Worker image sampling failed.",
        });
      }
    }
  }
});
