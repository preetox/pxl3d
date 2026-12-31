import { describe, expect, it } from "vitest";
import { BUILT_IN_PRESETS, exportPresetsToJson, importPresetsFromJson } from "./index.js";

describe("@pxl3d/presets", () => {
  it("ships 20 distinct built-in presets", () => {
    expect(BUILT_IN_PRESETS.length).toBe(20);
    const ids = new Set(BUILT_IN_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(20);
    const modes = new Set(BUILT_IN_PRESETS.map((p) => p.config.mode));
    expect(modes.size).toBeGreaterThanOrEqual(8);
  });

  it("round-trips presets via JSON", () => {
    const json = exportPresetsToJson([BUILT_IN_PRESETS[0]!]);
    const imported = importPresetsFromJson(json);
    expect(imported.length).toBe(1);
    expect(imported[0]?.name).toBe(BUILT_IN_PRESETS[0]?.name);
    expect(imported[0]?.builtIn).toBe(false);
  });
});
