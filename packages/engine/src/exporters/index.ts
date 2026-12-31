import { GIFEncoder, quantize, applyPalette } from "gifenc";
import type { GifExportOptions, VideoExportOptions } from "../types/index.js";

/**
 * Triggers a clean browser download and revokes the object URL immediately after.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Encodes an animated GIF using `gifenc` with deterministic frame stepping.
 */
export async function exportCanvasToGif(
  renderFrameAtTime: (timeSeconds: number) => void,
  sourceCanvas: HTMLCanvasElement,
  options: GifExportOptions,
): Promise<Blob> {
  const { width, height, fps, duration, onProgress, signal } = options;
  const totalFrames = Math.max(2, Math.round(duration * fps));
  const delayMs = Math.round(1000 / fps);

  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Unable to initialize 2D context for GIF export.");

  const gif = GIFEncoder();

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new DOMException("GIF export cancelled.", "AbortError");
      }
      const t = (i / Math.max(1, totalFrames - 1)) * duration;
      renderFrameAtTime(t);

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(sourceCanvas, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);

      const palette = quantize(data, 256);
      const index = applyPalette(data, palette);
      gif.writeFrame(index, width, height, { palette, delay: delayMs });

      onProgress?.((i + 1) / totalFrames);
      // Yield to UI thread so progress updates & cancel stay responsive
      await new Promise((r) => setTimeout(r, 0));
    }

    gif.finish();
    const bytes = gif.bytes();
    return new Blob([new Uint8Array(bytes)], { type: "image/gif" });
  } finally {
    offscreen.width = 0;
    offscreen.height = 0;
  }
}

/**
 * Records a WebM video from the live WebGL canvas using MediaRecorder with deterministic stepping.
 */
export async function exportCanvasToWebM(
  renderFrameAtTime: (timeSeconds: number) => void,
  sourceCanvas: HTMLCanvasElement,
  options: VideoExportOptions,
): Promise<Blob> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder API is not available in this browser.");
  }

  const mimeCandidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? "video/webm";

  const stream = sourceCanvas.captureStream(options.fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = () => {
      reject(new Error("WebM recording failed."));
    };
  });

  const totalFrames = Math.max(2, Math.round(options.duration * options.fps));
  const frameIntervalMs = 1000 / options.fps;

  recorder.start();
  try {
    for (let i = 0; i < totalFrames; i++) {
      if (options.signal?.aborted) {
        recorder.stop();
        throw new DOMException("WebM export cancelled.", "AbortError");
      }
      const t = (i / Math.max(1, totalFrames - 1)) * options.duration;
      renderFrameAtTime(t);
      options.onProgress?.((i + 1) / totalFrames);
      await new Promise((r) => setTimeout(r, frameIntervalMs));
    }
    recorder.stop();
    return await done;
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
