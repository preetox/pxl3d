import { describe, expect, it } from "vitest";
import { createSampleArtwork } from "./sampler.js";
import { ImageProcessorClient } from "./workerClient.js";
import { packRawImageForTransfer } from "./workerProtocol.js";

describe("ImageProcessorClient & worker protocol", () => {
  it("packs raw image data into a transferable copy without mutating source", () => {
    const art = createSampleArtwork(16, 16);
    const packed = packRawImageForTransfer(art);
    expect(packed.payload.width).toBe(16);
    expect(packed.payload.height).toBe(16);
    expect(packed.transfer.length).toBe(1);
    expect(packed.payload.buffer.byteLength).toBe(art.data.byteLength);
  });

  it("reports progress and samples cleanly via graceful fallback when Worker is absent", async () => {
    const client = new ImageProcessorClient();
    const stages: string[] = [];
    const art = createSampleArtwork(32, 32);
    const sampled = await client.sampleImage(
      art,
      { density: 0.7, sampleStep: 1 },
      undefined,
      {
        onProgress: (p) => stages.push(p.stage),
      },
    );
    expect(sampled.count).toBeGreaterThan(0);
    expect(stages).toContain("sampling");
    expect(stages).toContain("done");
    client.dispose();
  });

  it("respects AbortSignal cancellation before job execution", async () => {
    const client = new ImageProcessorClient();
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.sampleImage(createSampleArtwork(8, 8), {}, undefined, {
        signal: controller.signal,
      }),
    ).rejects.toThrow(/cancelled/i);
    client.dispose();
  });
});
