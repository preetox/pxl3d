import { describe, expect, it } from "vitest";
import {
  applyEasing,
  createDefaultTimeline,
  evaluateTimeline,
  evaluateTrack,
  TimelineController,
} from "./index.js";

describe("@pxl3d/animation", () => {
  it("evaluates easing boundaries accurately", () => {
    expect(applyEasing("linear", 0)).toBe(0);
    expect(applyEasing("linear", 0.5)).toBe(0.5);
    expect(applyEasing("linear", 1)).toBe(1);
    expect(applyEasing("easeInOutCubic", 0)).toBe(0);
    expect(applyEasing("easeInOutCubic", 1)).toBe(1);
    expect(applyEasing("easeOutBounce", 1)).toBeCloseTo(1, 4);
  });

  it("interpolates track keyframes cleanly", () => {
    const val = evaluateTrack(
      {
        id: "t1",
        property: "opacity",
        label: "Opacity",
        enabled: true,
        keyframes: [
          { id: "k1", time: 0, value: 0, easing: "linear" },
          { id: "k2", time: 4, value: 1, easing: "linear" },
        ],
      },
      2,
    );
    expect(val).toBeCloseTo(0.5, 4);
  });

  it("respects loop and reverse in TimelineController", () => {
    const tl = createDefaultTimeline();
    const ctrl = new TimelineController({ ...tl, duration: 2, loop: true });
    ctrl.play();
    ctrl.step(2.5);
    expect(ctrl.getTime()).toBeCloseTo(0.5, 4);
    expect(evaluateTimeline(tl, 5.5).explosion).toBeCloseTo(0.65, 3);
  });
});
