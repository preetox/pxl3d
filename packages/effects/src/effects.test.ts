import { describe, expect, it } from "vitest";
import {
  compileEffectUniforms,
  createDefaultEffects,
  detectEffectConflicts,
} from "./index.js";

describe("@pxl3d/effects", () => {
  it("provides all 18 effects in default stack", () => {
    const effects = createDefaultEffects();
    expect(effects.length).toBe(18);
  });

  it("compiles enabled effects into GPU uniform summary", () => {
    const effects = createDefaultEffects().map((fx) =>
      fx.type === "wave" ? { ...fx, enabled: true, intensity: 0.75, speed: 2.2 } : fx,
    );
    const u = compileEffectUniforms(effects);
    expect(u.wave).toBeCloseTo(0.75, 4);
    expect(u.waveSpeed).toBeCloseTo(2.2, 4);
    expect(u.explosion).toBe(0);
  });

  it("detects conflicting explosion and assembly effects", () => {
    const effects = createDefaultEffects().map((fx) =>
      fx.type === "explosion" || fx.type === "assembly" ? { ...fx, enabled: true } : fx,
    );
    const warnings = detectEffectConflicts(effects);
    expect(warnings.length).toBeGreaterThan(0);
  });
});
