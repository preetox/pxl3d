import { type Vector4D, vec4 } from "./vectors.js";

export interface Polytope4D {
  id: string;
  name: string;
  description: string;
  /** True mathematical dimension of the embedded object (e.g. 2 for Clifford torus, 4 for tesseract). */
  intrinsicDimension: number;
  vertices: Vector4D[];
  edges: Array<[number, number]>;
  faces: number[][];
  cells: number[][];
  /** Pre-sampled particle cloud in XYZW space. */
  particles: Float32Array;
  particleCount: number;
}

export interface Geometry4DGenerator {
  id: string;
  name: string;
  description: string;
  intrinsicDimension: number;
  generate: (particleCount?: number) => Polytope4D;
}

function seededRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleEdgesAsParticles(
  vertices: Vector4D[],
  edges: Array<[number, number]>,
  targetCount: number,
  seed = 42,
): Float32Array {
  const count = Math.max(edges.length, targetCount);
  const out = new Float32Array(count * 4);
  const rng = seededRng(seed);
  for (let i = 0; i < count; i++) {
    const edge = edges[i % edges.length]!;
    const a = vertices[edge[0]]!;
    const b = vertices[edge[1]]!;
    const t = rng();
    out[i * 4] = a.x + (b.x - a.x) * t;
    out[i * 4 + 1] = a.y + (b.y - a.y) * t;
    out[i * 4 + 2] = a.z + (b.z - a.z) * t;
    out[i * 4 + 3] = a.w + (b.w - a.w) * t;
  }
  return out;
}

/**
 * Tesseract (4D Hypercube): 16 vertices, 32 edges, 24 square faces, 8 cubic cells.
 */
export function createTesseract(particleCount = 4000): Polytope4D {
  const vertices: Vector4D[] = [];
  for (let i = 0; i < 16; i++) {
    vertices.push(
      vec4(
        i & 1 ? 1 : -1,
        i & 2 ? 1 : -1,
        i & 4 ? 1 : -1,
        i & 8 ? 1 : -1,
      ),
    );
  }

  const edges: Array<[number, number]> = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit);
      if (i < j) edges.push([i, j]);
    }
  }

  // 24 square faces: fix 2 coordinates, vary the other 2
  const faces: number[][] = [];
  const axes = [0, 1, 2, 3];
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      const fixed = axes.filter((k) => k !== a && k !== b);
      for (let f0 = 0; f0 <= 1; f0++) {
        for (let f1 = 0; f1 <= 1; f1++) {
          const base = (f0 << fixed[0]!) | (f1 << fixed[1]!);
          faces.push([
            base,
            base | (1 << a),
            base | (1 << a) | (1 << b),
            base | (1 << b),
          ]);
        }
      }
    }
  }

  // 8 cubic boundary cells: fix 1 coordinate to -1 or +1
  const cells: number[][] = [];
  for (let axis = 0; axis < 4; axis++) {
    for (let val = 0; val <= 1; val++) {
      const cellVerts: number[] = [];
      for (let i = 0; i < 16; i++) {
        if (((i >> axis) & 1) === val) cellVerts.push(i);
      }
      cells.push(cellVerts);
    }
  }

  const particles = sampleEdgesAsParticles(vertices, edges, particleCount, 101);
  return {
    id: "tesseract",
    name: "Tesseract",
    description: "4D hypercube with 16 corners, 32 edges, 24 square faces, and 8 cubic cells.",
    intrinsicDimension: 4,
    vertices,
    edges,
    faces,
    cells,
    particles,
    particleCount: particles.length / 4,
  };
}

/**
 * 16-Cell (4D Cross-Polytope / Orthoplex): 8 vertices, 24 edges, 32 triangular faces, 16 tetrahedral cells.
 */
export function create16Cell(particleCount = 3600): Polytope4D {
  const r = 1.45;
  const vertices: Vector4D[] = [
    vec4(r, 0, 0, 0), vec4(-r, 0, 0, 0),
    vec4(0, r, 0, 0), vec4(0, -r, 0, 0),
    vec4(0, 0, r, 0), vec4(0, 0, -r, 0),
    vec4(0, 0, 0, r), vec4(0, 0, 0, -r),
  ];

  // Connect every pair EXCEPT opposite vertices on the same axis
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      if (Math.floor(i / 2) !== Math.floor(j / 2)) {
        edges.push([i, j]);
      }
    }
  }

  // 32 triangular faces: pick 3 distinct axes and a sign on each
  const faces: number[][] = [];
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      for (let c = b + 1; c < 4; c++) {
        for (let sa = 0; sa <= 1; sa++) {
          for (let sb = 0; sb <= 1; sb++) {
            for (let sc = 0; sc <= 1; sc++) {
              faces.push([a * 2 + sa, b * 2 + sb, c * 2 + sc]);
            }
          }
        }
      }
    }
  }

  // 16 tetrahedral boundary cells: pick one vertex from each of the 4 axes
  const cells: number[][] = [];
  for (let s0 = 0; s0 <= 1; s0++) {
    for (let s1 = 0; s1 <= 1; s1++) {
      for (let s2 = 0; s2 <= 1; s2++) {
        for (let s3 = 0; s3 <= 1; s3++) {
          cells.push([s0, 2 + s1, 4 + s2, 6 + s3]);
        }
      }
    }
  }

  const particles = sampleEdgesAsParticles(vertices, edges, particleCount, 202);
  return {
    id: "16-cell",
    name: "16-Cell",
    description: "4D diamond (cross-polytope) with 8 vertices, 24 edges, and 16 tetrahedral cells.",
    intrinsicDimension: 4,
    vertices,
    edges,
    faces,
    cells,
    particles,
    particleCount: particles.length / 4,
  };
}

/**
 * 5-Cell (4D Simplex): 5 vertices, 10 edges, 10 triangular faces, 5 tetrahedral cells.
 */
export function create5Cell(particleCount = 3000): Polytope4D {
  const s = 1 / Math.sqrt(5);
  const vertices: Vector4D[] = [
    vec4(1.3, 1.3, 1.3, -1.3 * s),
    vec4(1.3, -1.3, -1.3, -1.3 * s),
    vec4(-1.3, 1.3, -1.3, -1.3 * s),
    vec4(-1.3, -1.3, 1.3, -1.3 * s),
    vec4(0, 0, 0, 1.3 * (4 * s)),
  ];

  // Center and normalize radius around ~1.35 for clean viewport framing
  const avg = vec4(0, 0, 0, 0);
  for (const v of vertices) {
    avg.x += v.x / 5;
    avg.y += v.y / 5;
    avg.z += v.z / 5;
    avg.w += v.w / 5;
  }
  const centered = vertices.map((v) => {
    const dx = v.x - avg.x;
    const dy = v.y - avg.y;
    const dz = v.z - avg.z;
    const dw = v.w - avg.w;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw) || 1;
    const scale = 1.45 / len;
    return vec4(dx * scale, dy * scale, dz * scale, dw * scale);
  });

  const edges: Array<[number, number]> = [];
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) edges.push([i, j]);
  }

  const faces: number[][] = [];
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      for (let k = j + 1; k < 5; k++) faces.push([i, j, k]);
    }
  }

  const cells: number[][] = [];
  for (let omit = 0; omit < 5; omit++) {
    cells.push([0, 1, 2, 3, 4].filter((v) => v !== omit));
  }

  const particles = sampleEdgesAsParticles(centered, edges, particleCount, 303);
  return {
    id: "5-cell",
    name: "5-Cell",
    description: "Simplest 4D solid (simplex) with 5 vertices, 10 edges, and 5 tetrahedral cells.",
    intrinsicDimension: 4,
    vertices: centered,
    edges,
    faces,
    cells,
    particles,
    particleCount: particles.length / 4,
  };
}

/**
 * Clifford Torus: 2D flat torus embedded in the unit 3-sphere S^3 inside R^4.
 * P(u, v) = r * (cos u, sin u, cos v, sin v), r = 1 / sqrt(2)
 */
export function createCliffordTorus(particleCount = 4800): Polytope4D {
  const r = 1 / Math.SQRT2;
  const side = Math.max(16, Math.round(Math.sqrt(particleCount)));
  const total = side * side;
  const particles = new Float32Array(total * 4);
  const vertices: Vector4D[] = [];
  const edges: Array<[number, number]> = [];

  let idx = 0;
  for (let i = 0; i < side; i++) {
    const u = (i / side) * Math.PI * 2;
    const cu = Math.cos(u) * r;
    const su = Math.sin(u) * r;
    for (let j = 0; j < side; j++) {
      const v = (j / side) * Math.PI * 2;
      const cv = Math.cos(v) * r;
      const sv = Math.sin(v) * r;
      particles[idx * 4] = cu;
      particles[idx * 4 + 1] = su;
      particles[idx * 4 + 2] = cv;
      particles[idx * 4 + 3] = sv;
      idx++;
    }
  }

  return {
    id: "clifford-torus",
    name: "Clifford Torus",
    description: "A 2D flat torus surface embedded on the unit 3-sphere inside 4D space.",
    intrinsicDimension: 2,
    vertices,
    edges,
    faces: [],
    cells: [],
    particles,
    particleCount: total,
  };
}

/**
 * Unit 3-sphere (hypersphere surface S^3) sampled uniformly using 4D Gaussians.
 */
export function createHypersphereSurface(particleCount = 5000): Polytope4D {
  const rng = seededRng(404);
  const particles = new Float32Array(particleCount * 4);
  const gaussian = () => {
    const u1 = Math.max(1e-6, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  for (let i = 0; i < particleCount; i++) {
    const x = gaussian();
    const y = gaussian();
    const z = gaussian();
    const w = gaussian();
    const len = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
    particles[i * 4] = x / len;
    particles[i * 4 + 1] = y / len;
    particles[i * 4 + 2] = z / len;
    particles[i * 4 + 3] = w / len;
  }
  return {
    id: "hypersphere",
    name: "Hypersphere (S³)",
    description: "Points evenly distributed on the surface of a 4D unit sphere.",
    intrinsicDimension: 3,
    vertices: [],
    edges: [],
    faces: [],
    cells: [],
    particles,
    particleCount,
  };
}

/**
 * 4D harmonic spiral curve spiraling across XY and ZW planes simultaneously.
 */
export function createSpiral4D(particleCount = 4000): Polytope4D {
  const particles = new Float32Array(particleCount * 4);
  for (let i = 0; i < particleCount; i++) {
    const t = (i / Math.max(1, particleCount - 1)) * Math.PI * 8;
    const r = 0.25 + (i / particleCount) * 0.95;
    particles[i * 4] = Math.cos(t) * r;
    particles[i * 4 + 1] = Math.sin(t) * r;
    particles[i * 4 + 2] = Math.cos(t * 0.5) * r * 0.85;
    particles[i * 4 + 3] = Math.sin(t * 0.5) * r * 0.85;
  }
  return {
    id: "spiral-4d",
    name: "4D Spiral",
    description: "Double-plane spiral winding simultaneously through XY and ZW.",
    intrinsicDimension: 1,
    vertices: [],
    edges: [],
    faces: [],
    cells: [],
    particles,
    particleCount,
  };
}

const registry4D = new Map<string, Geometry4DGenerator>([
  [
    "tesseract",
    {
      id: "tesseract",
      name: "Tesseract",
      description: "4D hypercube (16 vertices, 32 edges, 24 faces, 8 cubic cells)",
      intrinsicDimension: 4,
      generate: createTesseract,
    },
  ],
  [
    "16-cell",
    {
      id: "16-cell",
      name: "16-Cell",
      description: "4D cross-polytope (8 vertices, 24 edges, 32 faces, 16 cells)",
      intrinsicDimension: 4,
      generate: create16Cell,
    },
  ],
  [
    "5-cell",
    {
      id: "5-cell",
      name: "5-Cell",
      description: "4D simplex (5 vertices, 10 edges, 10 faces, 5 cells)",
      intrinsicDimension: 4,
      generate: create5Cell,
    },
  ],
  [
    "clifford-torus",
    {
      id: "clifford-torus",
      name: "Clifford Torus",
      description: "2D flat torus embedded in the unit 3-sphere inside 4D",
      intrinsicDimension: 2,
      generate: createCliffordTorus,
    },
  ],
  [
    "hypersphere",
    {
      id: "hypersphere",
      name: "Hypersphere (S³)",
      description: "Unit 3-sphere surface sampled in 4D",
      intrinsicDimension: 3,
      generate: createHypersphereSurface,
    },
  ],
  [
    "spiral-4d",
    {
      id: "spiral-4d",
      name: "4D Spiral",
      description: "Spiral winding simultaneously through XY and ZW planes",
      intrinsicDimension: 1,
      generate: createSpiral4D,
    },
  ],
]);

export function registerGeometry4D(gen: Geometry4DGenerator): void {
  registry4D.set(gen.id, gen);
}

export function getGeometry4D(id: string): Geometry4DGenerator {
  return registry4D.get(id) ?? registry4D.get("tesseract")!;
}

export function listGeometries4D(): Geometry4DGenerator[] {
  return Array.from(registry4D.values());
}
