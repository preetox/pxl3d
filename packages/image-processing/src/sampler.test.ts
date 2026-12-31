import { describe, expect, it } from "vitest";
import {
  computeDepthValue,
  computeLuminance,
  createSampleArtwork,
  sampleImagePixels,
  validateImageFile,
} from "./index.js";

describe("@pxl3d/image-processing", () => {
  it("computes Rec. 709 luminance accurately", () => {
    expect(computeLuminance(0, 0, 0)).toBe(0);
    expect(computeLuminance(255, 255, 255)).toBeCloseTo(1, 4);
    expect(computeLuminance(255, 0, 0)).toBeCloseTo(0.2126, 4);
  });

  it("filters fully transparent pixels", () => {
    const data = new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 0,
      0, 0, 255, 255,
      255, 255, 0, 10,
    ]);
    const sampled = sampleImagePixels(
      { data, width: 2, height: 2 },
      { density: 1, sampleStep: 1, alphaThreshold: 24 },
    );
    expect(sampled.count).toBe(2);
    expect(sampled.colors[0]).toBeCloseTo(1, 3);
    expect(sampled.colors[5]).toBeCloseTo(1, 3);
  });

  it("produces deterministic layouts for identical seeds", () => {
    const art = createSampleArtwork(48, 48);
    const a = sampleImagePixels(art, { density: 0.6, seed: 123, sampleStep: 1 });
    const b = sampleImagePixels(art, { density: 0.6, seed: 123, sampleStep: 1 });
    expect(a.count).toBe(b.count);
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
    expect(Array.from(a.colors)).toEqual(Array.from(b.colors));
  });

  it("supports depth inversion and different depth methods", () => {
    const baseCfg = {
      method: "luminance" as const,
      intensity: 1,
      invert: false,
      smoothing: 0,
      offset: 0,
      range: 2,
      exaggeration: 1,
      irregularity: 0,
    };
    const bright = computeDepthValue(240, 240, 240, 0, 0, 0, 42, baseCfg);
    const inverted = computeDepthValue(240, 240, 240, 0, 0, 0, 42, { ...baseCfg, invert: true });
    expect(bright).toBeGreaterThan(0.9);
    expect(inverted).toBeLessThan(0.1);
  });

  it("validates image file types and sizes", () => {
    expect(validateImageFile({ type: "image/png", size: 1024 }).valid).toBe(true);
    expect(validateImageFile({ type: "image/svg+xml", size: 1024 }).valid).toBe(false);
    expect(validateImageFile({ type: "image/jpeg", size: 0 }).valid).toBe(false);
  });
});
