import { decodeImageToPixelData, sampleImagePixels } from "./sampler.js";
import type { RawImageData, SampledParticleData, SamplingConfig } from "./types.js";
import {
  packRawImageForTransfer,
  unpackSampledResult,
  type ImageWorkerProgress,
  type ImageWorkerRequest,
  type ImageWorkerResponse,
} from "./workerProtocol.js";

export interface ImageJobOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ImageWorkerProgress) => void;
}

interface PendingJob {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  onProgress?: (progress: ImageWorkerProgress) => void;
  cleanup?: () => void;
}

/**
 * Manages a dedicated Web Worker for off-main-thread image decoding and particle sampling.
 * Supports transferable ArrayBuffers, progress reporting, cancellation, and graceful fallback.
 */
export class ImageProcessorClient {
  private worker: Worker | null = null;
  private nextJobId = 1;
  private pending = new Map<number, PendingJob>();
  private disposed = false;
  private workerDisabled = false;

  isUsingWorker(): boolean {
    return (
      !this.workerDisabled &&
      typeof Worker !== "undefined" &&
      typeof OffscreenCanvas !== "undefined" &&
      typeof createImageBitmap !== "undefined"
    );
  }

  private ensureWorker(): Worker | null {
    if (this.disposed || !this.isUsingWorker()) return null;
    if (this.worker) return this.worker;

    try {
      const worker = new Worker(new URL("./imageWorker.js", import.meta.url), {
        type: "module",
      });
      worker.addEventListener("message", this.handleMessage);
      worker.addEventListener("error", this.handleWorkerError);
      this.worker = worker;
      return worker;
    } catch {
      this.workerDisabled = true;
      return null;
    }
  }

  private handleMessage = (event: MessageEvent<ImageWorkerResponse>): void => {
    const msg = event.data;
    if (!msg) return;
    const job = this.pending.get(msg.jobId);
    if (!job) return;

    if (msg.type === "progress") {
      job.onProgress?.({ jobId: msg.jobId, stage: msg.stage, percent: msg.percent });
      return;
    }

    this.pending.delete(msg.jobId);
    job.cleanup?.();

    if (msg.type === "error") {
      job.reject(new Error(msg.message));
    } else if (msg.type === "decode-result") {
      job.resolve({
        data: new Uint8ClampedArray(msg.buffer),
        width: msg.width,
        height: msg.height,
      } satisfies RawImageData);
    } else if (msg.type === "sample-result") {
      job.resolve(unpackSampledResult(msg));
    }
  };

  private handleWorkerError = (event: ErrorEvent): void => {
    const err = new Error(event.message || "Image processing worker crashed.");
    for (const [id, job] of this.pending) {
      job.cleanup?.();
      job.reject(err);
      this.pending.delete(id);
    }
    this.terminateWorker();
  };

  private terminateWorker(): void {
    if (this.worker) {
      this.worker.removeEventListener("message", this.handleMessage);
      this.worker.removeEventListener("error", this.handleWorkerError);
      this.worker.terminate();
      this.worker = null;
    }
  }

  cancel(jobId: number): void {
    const job = this.pending.get(jobId);
    if (!job) return;
    this.pending.delete(jobId);
    job.cleanup?.();
    job.reject(new DOMException("Image processing job cancelled.", "AbortError"));
    if (this.worker) {
      const cancelMsg: ImageWorkerRequest = { type: "cancel", jobId };
      this.worker.postMessage(cancelMsg);
    }
  }

  cancelAll(): void {
    for (const id of Array.from(this.pending.keys())) {
      this.cancel(id);
    }
  }

  async decodeImage(
    blob: Blob | File,
    maxDimension = 512,
    options?: ImageJobOptions,
  ): Promise<RawImageData> {
    if (options?.signal?.aborted) {
      throw new DOMException("Image decode cancelled.", "AbortError");
    }

    const worker = this.ensureWorker();
    if (!worker) {
      options?.onProgress?.({ jobId: 0, stage: "decoding", percent: 25 });
      const res = await decodeImageToPixelData(blob, maxDimension);
      options?.onProgress?.({ jobId: 0, stage: "done", percent: 100 });
      return res;
    }

    const jobId = this.nextJobId++;
    return new Promise<RawImageData>((resolve, reject) => {
      const onAbort = () => this.cancel(jobId);
      options?.signal?.addEventListener("abort", onAbort, { once: true });

      this.pending.set(jobId, {
        resolve: resolve as (v: unknown) => void,
        reject,
        onProgress: options?.onProgress,
        cleanup: () => options?.signal?.removeEventListener("abort", onAbort),
      });

      const req: ImageWorkerRequest = { type: "decode", jobId, blob, maxDimension };
      worker.postMessage(req);
    });
  }

  async sampleImage(
    image: RawImageData,
    config: Partial<SamplingConfig> = {},
    customDepthMap?: RawImageData,
    options?: ImageJobOptions,
  ): Promise<SampledParticleData> {
    if (options?.signal?.aborted) {
      throw new DOMException("Image sampling cancelled.", "AbortError");
    }

    const worker = this.ensureWorker();
    if (!worker) {
      options?.onProgress?.({ jobId: 0, stage: "sampling", percent: 25 });
      const res = sampleImagePixels(image, config, customDepthMap);
      options?.onProgress?.({ jobId: 0, stage: "done", percent: 100 });
      return res;
    }

    const jobId = this.nextJobId++;
    const packedImg = packRawImageForTransfer(image);
    const packedDepth = customDepthMap ? packRawImageForTransfer(customDepthMap) : undefined;
    const transfer: Transferable[] = [...packedImg.transfer, ...(packedDepth?.transfer ?? [])];

    return new Promise<SampledParticleData>((resolve, reject) => {
      const onAbort = () => this.cancel(jobId);
      options?.signal?.addEventListener("abort", onAbort, { once: true });

      this.pending.set(jobId, {
        resolve: resolve as (v: unknown) => void,
        reject,
        onProgress: options?.onProgress,
        cleanup: () => options?.signal?.removeEventListener("abort", onAbort),
      });

      const req: ImageWorkerRequest = {
        type: "sample",
        jobId,
        image: packedImg.payload,
        depthMap: packedDepth?.payload,
        config,
      };
      worker.postMessage(req, transfer);
    });
  }

  dispose(): void {
    this.disposed = true;
    this.cancelAll();
    this.terminateWorker();
  }
}
