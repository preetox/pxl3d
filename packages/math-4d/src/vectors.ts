export interface Vector4D {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type RotationPlane = "XY" | "XZ" | "XW" | "YZ" | "YW" | "ZW";

export const ALL_ROTATION_PLANES: RotationPlane[] = ["XY", "XZ", "XW", "YZ", "YW", "ZW"];

export interface RotationAngles4D {
  XY: number;
  XZ: number;
  XW: number;
  YZ: number;
  YW: number;
  ZW: number;
}

export function createZeroRotations(): RotationAngles4D {
  return { XY: 0, XZ: 0, XW: 0, YZ: 0, YW: 0, ZW: 0 };
}

export function vec4(x = 0, y = 0, z = 0, w = 0): Vector4D {
  return { x, y, z, w };
}

export function isFiniteVec4(v: Vector4D): boolean {
  return (
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Number.isFinite(v.z) &&
    Number.isFinite(v.w)
  );
}

export function add4(a: Vector4D, b: Vector4D): Vector4D {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z, w: a.w + b.w };
}

export function sub4(a: Vector4D, b: Vector4D): Vector4D {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z, w: a.w - b.w };
}

export function scale4(v: Vector4D, s: number): Vector4D {
  return { x: v.x * s, y: v.y * s, z: v.z * s, w: v.w * s };
}

export function dot4(a: Vector4D, b: Vector4D): number {
  return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}

export function lengthSq4(v: Vector4D): number {
  return v.x * v.x + v.y * v.y + v.z * v.z + v.w * v.w;
}

export function length4(v: Vector4D): number {
  return Math.sqrt(lengthSq4(v));
}

export function normalize4(v: Vector4D): Vector4D {
  const len = length4(v);
  if (len < 1e-12) return { x: 0, y: 0, z: 0, w: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len, w: v.w / len };
}

export function distance4(a: Vector4D, b: Vector4D): number {
  return length4(sub4(a, b));
}

export function lerp4(a: Vector4D, b: Vector4D, t: number): Vector4D {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    w: a.w + (b.w - a.w) * t,
  };
}

/**
 * Row-major 4x4 linear transformation matrix in R^4.
 * Element (row r, col c) sits at index r * 4 + c.
 */
export type Matrix4D = [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
];

export function identityMat4(): Matrix4D {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ];
}

export function mulMat4(a: Matrix4D, b: Matrix4D): Matrix4D {
  const out = new Array<number>(16).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += (a[r * 4 + k] ?? 0) * (b[k * 4 + c] ?? 0);
      }
      out[r * 4 + c] = sum;
    }
  }
  return out as Matrix4D;
}

export function mulMat4Vec4(m: Matrix4D, v: Vector4D): Vector4D {
  return {
    x: m[0] * v.x + m[1] * v.y + m[2] * v.z + m[3] * v.w,
    y: m[4] * v.x + m[5] * v.y + m[6] * v.z + m[7] * v.w,
    z: m[8] * v.x + m[9] * v.y + m[10] * v.z + m[11] * v.w,
    w: m[12] * v.x + m[13] * v.y + m[14] * v.z + m[15] * v.w,
  };
}

export function transposeMat4(m: Matrix4D): Matrix4D {
  return [
    m[0], m[4], m[8], m[12],
    m[1], m[5], m[9], m[13],
    m[2], m[6], m[10], m[14],
    m[3], m[7], m[11], m[15],
  ];
}

export function determinantMat4(m: Matrix4D): number {
  const [
    a00, a01, a02, a03,
    a10, a11, a12, a13,
    a20, a21, a22, a23,
    a30, a31, a32, a33,
  ] = m;
  const s0 = a00 * a11 - a10 * a01;
  const s1 = a00 * a12 - a10 * a02;
  const s2 = a00 * a13 - a10 * a03;
  const s3 = a01 * a12 - a11 * a02;
  const s4 = a01 * a13 - a11 * a03;
  const s5 = a02 * a13 - a12 * a03;

  const c5 = a22 * a33 - a32 * a23;
  const c4 = a21 * a33 - a31 * a23;
  const c3 = a21 * a32 - a31 * a22;
  const c2 = a20 * a33 - a30 * a23;
  const c1 = a20 * a32 - a30 * a22;
  const c0 = a20 * a31 - a30 * a21;

  return s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0;
}

/**
 * Checks orthogonality: M^T * M ≈ I within tolerance.
 */
export function isOrthogonalMat4(m: Matrix4D, tol = 1e-6): boolean {
  const prod = mulMat4(transposeMat4(m), m);
  const id = identityMat4();
  for (let i = 0; i < 16; i++) {
    if (Math.abs((prod[i] ?? 0) - (id[i] ?? 0)) > tol) return false;
  }
  return true;
}

/**
 * Creates a rotation matrix in one of the 6 independent coordinate planes in R^4.
 * For plane (a, b):
 *   a' = a cos(theta) - b sin(theta)
 *   b' = a sin(theta) + b cos(theta)
 */
export function rotationPlaneMat4(plane: RotationPlane, angle: number): Matrix4D {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const m = identityMat4();

  const pairMap: Record<RotationPlane, [number, number]> = {
    XY: [0, 1],
    XZ: [0, 2],
    XW: [0, 3],
    YZ: [1, 2],
    YW: [1, 3],
    ZW: [2, 3],
  };
  const [a, b] = pairMap[plane];
  m[a * 4 + a] = c;
  m[a * 4 + b] = -s;
  m[b * 4 + a] = s;
  m[b * 4 + b] = c;
  return m;
}

/**
 * Builds combined 4D rotation matrix using an explicit deterministic order.
 */
export function composeRotations4D(
  angles: Partial<RotationAngles4D>,
  order: RotationPlane[] = ALL_ROTATION_PLANES,
): Matrix4D {
  let m = identityMat4();
  for (const plane of order) {
    const theta = angles[plane] ?? 0;
    if (Math.abs(theta) > 1e-12) {
      m = mulMat4(rotationPlaneMat4(plane, theta), m);
    }
  }
  return m;
}

export function scaleMat4(sx: number, sy: number, sz: number, sw: number): Matrix4D {
  return [
    sx, 0, 0, 0,
    0, sy, 0, 0,
    0, 0, sz, 0,
    0, 0, 0, sw,
  ];
}

export function reflectMat4(axis: "x" | "y" | "z" | "w"): Matrix4D {
  return scaleMat4(
    axis === "x" ? -1 : 1,
    axis === "y" ? -1 : 1,
    axis === "z" ? -1 : 1,
    axis === "w" ? -1 : 1,
  );
}
