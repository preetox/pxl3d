import { describe, expect, it } from "vitest";
import {
  ALL_ROTATION_PLANES,
  add4,
  composeRotations4D,
  create16Cell,
  create5Cell,
  createCliffordTorus,
  createTesseract,
  determinantMat4,
  dot4,
  isOrthogonalMat4,
  length4,
  mulMat4Vec4,
  normalize4,
  particleSliceAlpha,
  project4Dto3D,
  rotationPlaneMat4,
  slicePolytopeAtW,
  vec4,
} from "./index.js";

describe("@pxl3d/math-4d vectors & matrices", () => {
  it("computes basic 4D vector operations accurately", () => {
    const a = vec4(1, 2, 3, 4);
    const b = vec4(-1, 0, 2, 1);
    expect(add4(a, b)).toEqual(vec4(0, 2, 5, 5));
    expect(dot4(a, b)).toBe(-1 + 0 + 6 + 4);
    expect(length4(vec4(1, 1, 1, 1))).toBeCloseTo(2, 6);
    expect(length4(normalize4(a))).toBeCloseTo(1, 6);
  });

  it("produces orthogonal rotation matrices with determinant +1 for all 6 planes", () => {
    for (const plane of ALL_ROTATION_PLANES) {
      const m = rotationPlaneMat4(plane, 0.73);
      expect(isOrthogonalMat4(m)).toBe(true);
      expect(determinantMat4(m)).toBeCloseTo(1, 6);
    }
  });

  it("preserves vector length and returns to origin after full 2*PI rotation", () => {
    const v = vec4(1.2, -0.7, 0.5, 1.4);
    const origLen = length4(v);
    const m = composeRotations4D({ XW: Math.PI / 3, YZ: 0.9, ZW: -0.4 });
    const rv = mulMat4Vec4(m, v);
    expect(length4(rv)).toBeCloseTo(origLen, 6);

    const full = rotationPlaneMat4("XW", Math.PI * 2);
    const back = mulMat4Vec4(full, v);
    expect(back.x).toBeCloseTo(v.x, 6);
    expect(back.y).toBeCloseTo(v.y, 6);
    expect(back.z).toBeCloseTo(v.z, 6);
    expect(back.w).toBeCloseTo(v.w, 6);
  });
});

describe("@pxl3d/math-4d polytope topology", () => {
  it("builds a mathematically valid Tesseract (16V, 32E, 24F, 8C)", () => {
    const t = createTesseract(200);
    expect(t.vertices).toHaveLength(16);
    expect(t.edges).toHaveLength(32);
    expect(t.faces).toHaveLength(24);
    expect(t.cells).toHaveLength(8);
  });

  it("builds a mathematically valid 16-Cell (8V, 24E, 32F, 16C)", () => {
    const c16 = create16Cell(200);
    expect(c16.vertices).toHaveLength(8);
    expect(c16.edges).toHaveLength(24);
    expect(c16.faces).toHaveLength(32);
    expect(c16.cells).toHaveLength(16);
  });

  it("builds a mathematically valid 5-Cell (5V, 10E, 10F, 5C)", () => {
    const c5 = create5Cell(200);
    expect(c5.vertices).toHaveLength(5);
    expect(c5.edges).toHaveLength(10);
    expect(c5.faces).toHaveLength(10);
    expect(c5.cells).toHaveLength(5);
  });

  it("embeds the Clifford Torus cleanly on the unit 3-sphere S^3", () => {
    const ct = createCliffordTorus(400);
    expect(ct.intrinsicDimension).toBe(2);
    for (let i = 0; i < Math.min(20, ct.particleCount); i++) {
      const len = length4(
        vec4(
          ct.particles[i * 4],
          ct.particles[i * 4 + 1],
          ct.particles[i * 4 + 2],
          ct.particles[i * 4 + 3],
        ),
      );
      expect(len).toBeCloseTo(1, 5);
    }
  });
});

describe("@pxl3d/math-4d projections & hyperplane slicing", () => {
  it("handles orthographic, perspective, and stereographic projections safely", () => {
    const v = vec4(1, 0, 0, 0.5);
    const ortho = project4Dto3D(v, { mode: "orthographic" });
    expect(ortho.valid).toBe(true);
    expect(ortho.x).toBe(1);

    const persp = project4Dto3D(v, { mode: "perspective", distance: 4 });
    expect(persp.valid).toBe(true);
    expect(persp.x).toBeCloseTo(4 / 3.5, 5);

    const poleClipped = project4Dto3D(vec4(0, 0, 0, 1), { mode: "stereographic" });
    expect(poleClipped.valid).toBe(false);
  });

  it("slices an unrotated unit tesseract at W = 0 into an exact 3D cube (8V, 12E)", () => {
    const t = createTesseract(64);
    const slice = slicePolytopeAtW(t, t.vertices, 0);
    expect(slice.vertices).toHaveLength(8);
    expect(slice.edges).toHaveLength(12);

    const outside = slicePolytopeAtW(t, t.vertices, 1.5);
    expect(outside.vertices).toHaveLength(0);
    expect(outside.edges).toHaveLength(0);

    expect(particleSliceAlpha(0, 0, 0.4)).toBeCloseTo(1, 4);
    expect(particleSliceAlpha(1, 0, 0.4)).toBe(0);
  });
});
