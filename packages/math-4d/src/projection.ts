import type { Vector4D } from "./vectors.js";

export type ProjectionMode4D = "orthographic" | "perspective" | "stereographic";

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  w: number;
  scale: number;
  valid: boolean;
}

export interface ProjectionOptions {
  mode: ProjectionMode4D;
  /** Camera distance D along +W axis for perspective projection (must be > nearClip). */
  distance?: number;
  /** Minimum denominator (D - w) before clipping a point as behind the 4D camera. */
  nearEpsilon?: number;
}

/**
 * Projects a single 4D point into 3D space using the requested mathematical convention.
 * Note: Orthographic omits w; Perspective scales by D/(D-w); Stereographic applies to
 * points on or near the unit 3-sphere (S^3) using pole (0,0,0,1).
 */
export function project4Dto3D(v: Vector4D, options: ProjectionOptions): ProjectedPoint {
  const mode = options.mode;
  const near = options.nearEpsilon ?? 0.08;

  if (mode === "orthographic") {
    return { x: v.x, y: v.y, z: v.z, w: v.w, scale: 1, valid: true };
  }

  if (mode === "stereographic") {
    const denom = 1 - v.w;
    if (Math.abs(denom) < near) {
      return { x: 0, y: 0, z: 0, w: v.w, scale: 0, valid: false };
    }
    const s = 1 / denom;
    return {
      x: v.x * s,
      y: v.y * s,
      z: v.z * s,
      w: v.w,
      scale: s,
      valid: Number.isFinite(s),
    };
  }

  // Perspective projection: s = D / (D - w)
  const D = Math.max(1.5, options.distance ?? 4.2);
  const denom = D - v.w;
  if (denom < near) {
    return { x: 0, y: 0, z: 0, w: v.w, scale: 0, valid: false };
  }
  const s = D / denom;
  return {
    x: v.x * s,
    y: v.y * s,
    z: v.z * s,
    w: v.w,
    scale: s,
    valid: Number.isFinite(s),
  };
}
