import { describe, expect, it } from "vitest";
import { createDefaultPreferences, migrateUserPreferences } from "./preferences.js";

describe("User Preferences & 3D/4D Profile Isolation", () => {
  it("defaults to keep-settings preset apply mode with separate 3D and 4D profiles", () => {
    const p = createDefaultPreferences();
    expect(p.preferences3d.presetApplyMode).toBe("keep-settings");
    expect(p.preferences4d.presetApplyMode).toBe("keep-settings");
    expect(p.preferences3d.particleSize).toBeCloseTo(0.5, 3);
    expect(p.preferences4d.pointSize).toBeCloseTo(1.0, 3);
    expect(p.completedLessons).toEqual([]);
  });

  it("migrates partial older saved preferences cleanly without losing custom values", () => {
    const migrated = migrateUserPreferences({
      uiMode: "advanced",
      preferences3d: { particleSize: 6.5, density: 0.7 },
      completedLessons: ["dimensions", "xyzw"],
    });
    expect(migrated.uiMode).toBe("advanced");
    expect(migrated.preferences3d.particleSize).toBe(6.5);
    expect(migrated.preferences3d.density).toBe(0.7);
    expect(migrated.preferences3d.presetApplyMode).toBe("keep-settings");
    expect(migrated.preferences4d.colorByW).toBe(true);
    expect(migrated.completedLessons).toEqual(["dimensions", "xyzw"]);
  });
});
