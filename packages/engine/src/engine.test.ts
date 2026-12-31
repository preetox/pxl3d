import { describe, expect, it } from "vitest";
import { getGenerator, listGenerators, registerGenerator } from "./generators/index.js";

describe("@pxl3d/engine generators", () => {
  it("registers all 14 built-in generators with distinct formations", () => {
    const gens = listGenerators();
    expect(gens.length).toBeGreaterThanOrEqual(14);

    const ctx = {
      count: 600,
      scale: 4,
      seed: 42,
      depthIntensity: 0.8,
      depthMethod: "luminance" as const,
      depthInvert: false,
      depthSmoothing: 0,
      depthOffset: 0,
      depthRange: 2,
      depthExaggeration: 1,
      surfaceIrregularity: 0,
      density: 0.8,
      sampleStep: 2,
      alphaThreshold: 24,
      edgeAware: false,
      volumeThickness: 1.5,
      volumeDistribution: "gaussian" as const,
    };

    const sphere = getGenerator("sphere").generate(ctx);
    const grid = getGenerator("grid").generate(ctx);
    const galaxy = getGenerator("galaxy").generate(ctx);

    expect(sphere.count).toBeGreaterThan(100);
    expect(grid.count).toBeGreaterThan(100);
    expect(galaxy.count).toBeGreaterThan(100);
    expect(Array.from(sphere.positions.slice(0, 12))).not.toEqual(
      Array.from(grid.positions.slice(0, 12)),
    );
  });

  it("allows external developers to register custom generators", () => {
    registerGenerator({
      id: "test-line",
      name: "Test Line",
      description: "Simple line generator",
      category: "experimental",
      generate: ({ count }) => ({
        positions: new Float32Array(count * 3),
        colors: new Float32Array(count * 3).fill(1),
        alphas: new Float32Array(count).fill(1),
        depths: new Float32Array(count).fill(0.5),
        seeds: new Float32Array(count),
        sizes: new Float32Array(count).fill(1),
        count,
      }),
    });
    expect(getGenerator("test-line").name).toBe("Test Line");
  });
});
