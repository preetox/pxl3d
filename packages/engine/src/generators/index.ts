import {
  createSeededRandom,
  createSampleArtwork,
  sampleImagePixels,
} from "@pxl3d/image-processing";
import type { GeneratorContext, ParticleBufferSet, ParticleGenerator } from "../types/index.js";

function allocBuffers(count: number): ParticleBufferSet {
  return {
    positions: new Float32Array(count * 3),
    colors: new Float32Array(count * 3),
    alphas: new Float32Array(count),
    depths: new Float32Array(count),
    seeds: new Float32Array(count),
    sizes: new Float32Array(count),
    count,
  };
}

function gaussian(rng: () => number): number {
  const u1 = Math.max(1e-6, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function buildImageBased(ctx: GeneratorContext, depthMult: number, volumetric: boolean): ParticleBufferSet {
  const img = ctx.image ?? createSampleArtwork(160, 160);
  const sampled = sampleImagePixels(
    img,
    {
      density: ctx.density,
      sampleStep: ctx.sampleStep,
      alphaThreshold: ctx.alphaThreshold,
      scale: ctx.scale,
      edgeAware: ctx.edgeAware,
      maxParticles: ctx.count,
      seed: ctx.seed,
      depth: {
        method: ctx.depthMethod,
        intensity: ctx.depthIntensity * depthMult,
        invert: ctx.depthInvert,
        smoothing: ctx.depthSmoothing,
        offset: ctx.depthOffset,
        range: ctx.depthRange,
        exaggeration: ctx.depthExaggeration,
        irregularity: ctx.surfaceIrregularity,
      },
    },
    ctx.depthMap ?? undefined,
  );

  if (!volumetric) {
    return {
      positions: sampled.positions,
      colors: sampled.colors,
      alphas: sampled.alphas,
      depths: sampled.depths,
      seeds: sampled.seeds,
      sizes: sampled.sizes,
      count: sampled.count,
    };
  }

  // Image-preserving 3D volumetric extrusion
  const rng = createSeededRandom(ctx.seed + 77);
  const layers = Math.max(1, Math.min(3, Math.floor(ctx.count / Math.max(1, sampled.count))));
  const total = Math.min(ctx.count, sampled.count * layers);
  const out = allocBuffers(total);

  for (let i = 0; i < total; i++) {
    const src = i % Math.max(1, sampled.count);
    const layer = Math.floor(i / Math.max(1, sampled.count));
    const sx = sampled.positions[src * 3] ?? 0;
    const sy = sampled.positions[src * 3 + 1] ?? 0;
    const sz = sampled.positions[src * 3 + 2] ?? 0;

    let zOffset: number;
    if (ctx.volumeDistribution === "gaussian") {
      zOffset = gaussian(rng) * ctx.volumeThickness * 0.42;
    } else if (ctx.volumeDistribution === "layered") {
      const frac = layers > 1 ? layer / (layers - 1) - 0.5 : 0;
      zOffset = frac * ctx.volumeThickness;
    } else {
      zOffset = (rng() - 0.5) * ctx.volumeThickness;
    }

    const jitterXY = (rng() - 0.5) * 0.03 * ctx.volumeThickness;
    out.positions[i * 3] = sx + jitterXY;
    out.positions[i * 3 + 1] = sy + jitterXY;
    out.positions[i * 3 + 2] = sz + zOffset;

    out.colors[i * 3] = sampled.colors[src * 3] ?? 1;
    out.colors[i * 3 + 1] = sampled.colors[src * 3 + 1] ?? 1;
    out.colors[i * 3 + 2] = sampled.colors[src * 3 + 2] ?? 1;
    out.alphas[i] = (sampled.alphas[src] ?? 1) * (layer === 0 ? 1 : 0.72);
    out.depths[i] = sampled.depths[src] ?? 0.5;
    out.seeds[i] = rng();
    out.sizes[i] = (sampled.sizes[src] ?? 1) * (layer === 0 ? 1 : 0.85);
  }
  return out;
}

const BUILT_IN_GENERATORS: ParticleGenerator[] = [
  {
    id: "image",
    name: "2D Image",
    description: "Crisp image-shaped particle reconstruction",
    category: "image",
    requiresImage: true,
    generate: (ctx) => buildImageBased(ctx, 0.25, false),
  },
  {
    id: "depth-surface",
    name: "Depth Surface",
    description: "2.5D relief displaced by procedural or custom depth",
    category: "image",
    requiresImage: true,
    generate: (ctx) => buildImageBased(ctx, 1.0, false),
  },
  {
    id: "volumetric-image",
    name: "Volumetric Image",
    description: "Image-preserving 3D volumetric particle extrusion",
    category: "image",
    requiresImage: true,
    generate: (ctx) => buildImageBased(ctx, 1.0, true),
  },
  {
    id: "point-cloud",
    name: "Point Cloud",
    description: "Organic 3D multi-cluster spherical point cloud",
    category: "geometry",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const rMax = ctx.scale * 0.45;
      for (let i = 0; i < n; i++) {
        const u = rng();
        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(2 * rng() - 1);
        const rad = rMax * Math.cbrt(u) * (0.7 + 0.3 * Math.sin(theta * 3));
        const x = rad * Math.sin(phi) * Math.cos(theta);
        const y = rad * Math.sin(phi) * Math.sin(theta);
        const z = rad * Math.cos(phi);
        out.positions[i * 3] = x;
        out.positions[i * 3 + 1] = y;
        out.positions[i * 3 + 2] = z;
        const d = Math.min(1, rad / rMax);
        out.colors[i * 3] = 0.2 + 0.7 * d;
        out.colors[i * 3 + 1] = 0.65 - 0.2 * d;
        out.colors[i * 3 + 2] = 0.98;
        out.alphas[i] = 0.85;
        out.depths[i] = d;
        out.seeds[i] = rng();
        out.sizes[i] = 0.6 + rng() * 0.9;
      }
      return out;
    },
  },
  {
    id: "grid",
    name: "Grid Formation",
    description: "Structured 3D cubic lattice matrix",
    category: "geometry",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 80000);
      const side = Math.max(4, Math.round(Math.cbrt(n)));
      const total = Math.min(n, side * side * side);
      const out = allocBuffers(total);
      const rng = createSeededRandom(ctx.seed);
      const span = ctx.scale * 0.75;
      let idx = 0;
      for (let z = 0; z < side && idx < total; z++) {
        for (let y = 0; y < side && idx < total; y++) {
          for (let x = 0; x < side && idx < total; x++) {
            const nx = side > 1 ? x / (side - 1) - 0.5 : 0;
            const ny = side > 1 ? y / (side - 1) - 0.5 : 0;
            const nz = side > 1 ? z / (side - 1) - 0.5 : 0;
            out.positions[idx * 3] = nx * span;
            out.positions[idx * 3 + 1] = ny * span;
            out.positions[idx * 3 + 2] = nz * span;
            out.colors[idx * 3] = 0.1 + (nx + 0.5) * 0.7;
            out.colors[idx * 3 + 1] = 0.55 + (ny + 0.5) * 0.4;
            out.colors[idx * 3 + 2] = 0.8 + (nz + 0.5) * 0.2;
            out.alphas[idx] = 0.9;
            out.depths[idx] = nz + 0.5;
            out.seeds[idx] = rng();
            out.sizes[idx] = 0.85 + rng() * 0.3;
            idx++;
          }
        }
      }
      return out;
    },
  },
  {
    id: "random-scatter",
    name: "Random Scatter",
    description: "Gaussian random 3D nebula scatter",
    category: "geometry",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const spread = ctx.scale * 0.38;
      for (let i = 0; i < n; i++) {
        const x = gaussian(rng) * spread;
        const y = gaussian(rng) * spread;
        const z = gaussian(rng) * spread;
        out.positions[i * 3] = x;
        out.positions[i * 3 + 1] = y;
        out.positions[i * 3 + 2] = z;
        const d = Math.min(1, Math.sqrt(x * x + y * y + z * z) / (spread * 2.2));
        out.colors[i * 3] = 0.85 - d * 0.3;
        out.colors[i * 3 + 1] = 0.85 - d * 0.2;
        out.colors[i * 3 + 2] = 0.95;
        out.alphas[i] = 0.85 - d * 0.35;
        out.depths[i] = d;
        out.seeds[i] = rng();
        out.sizes[i] = 0.5 + rng() * 1.1;
      }
      return out;
    },
  },
  {
    id: "sphere",
    name: "Sphere",
    description: "Golden-angle Fibonacci sphere shell",
    category: "geometry",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const radius = ctx.scale * 0.42;
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / Math.max(1, n - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = golden * i;
        const jitter = (rng() - 0.5) * 0.08 * ctx.volumeThickness;
        const rad = radius + jitter;
        out.positions[i * 3] = Math.cos(theta) * r * rad;
        out.positions[i * 3 + 1] = y * rad;
        out.positions[i * 3 + 2] = Math.sin(theta) * r * rad;
        const d = (y + 1) * 0.5;
        out.colors[i * 3] = 0.25 + d * 0.65;
        out.colors[i * 3 + 1] = 0.55 + (1 - d) * 0.35;
        out.colors[i * 3 + 2] = 0.98;
        out.alphas[i] = 0.92;
        out.depths[i] = d;
        out.seeds[i] = rng();
        out.sizes[i] = 0.7 + rng() * 0.6;
      }
      return out;
    },
  },
  {
    id: "spiral",
    name: "Spiral",
    description: "Multi-arm 3D logarithmic spiral",
    category: "cosmic",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const arms = 3;
      const maxR = ctx.scale * 0.52;
      for (let i = 0; i < n; i++) {
        const arm = i % arms;
        const frac = i / Math.max(1, n - 1);
        const angle = frac * Math.PI * 10 + (arm * Math.PI * 2) / arms;
        const r = Math.pow(frac, 0.85) * maxR;
        const spread = (rng() - 0.5) * 0.14;
        out.positions[i * 3] = Math.cos(angle) * r + spread;
        out.positions[i * 3 + 1] = (frac - 0.5) * ctx.scale * 0.45 + spread * 0.5;
        out.positions[i * 3 + 2] = Math.sin(angle) * r + spread;
        out.colors[i * 3] = 0.15 + frac * 0.8;
        out.colors[i * 3 + 1] = 0.8 - frac * 0.45;
        out.colors[i * 3 + 2] = 0.95;
        out.alphas[i] = 0.9;
        out.depths[i] = frac;
        out.seeds[i] = rng();
        out.sizes[i] = 0.65 + rng() * 0.75;
      }
      return out;
    },
  },
  {
    id: "galaxy",
    name: "Galaxy",
    description: "Spiral galaxy with luminous core bulge and dusty arms",
    category: "cosmic",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 120000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const arms = 4;
      const maxR = ctx.scale * 0.62;
      for (let i = 0; i < n; i++) {
        const r = Math.pow(rng(), 1.6) * maxR;
        const arm = i % arms;
        const spin = r * 2.4;
        const branchAngle = (arm / arms) * Math.PI * 2;
        const scatter = (0.12 + 0.35 * (r / maxR));
        const rx = gaussian(rng) * scatter * 0.45;
        const ry = gaussian(rng) * scatter * 0.16;
        const rz = gaussian(rng) * scatter * 0.45;

        out.positions[i * 3] = Math.cos(branchAngle + spin) * r + rx;
        out.positions[i * 3 + 1] = ry;
        out.positions[i * 3 + 2] = Math.sin(branchAngle + spin) * r + rz;

        const t = Math.min(1, r / maxR);
        // Hot golden-white core fading to electric blue & violet outer arms
        out.colors[i * 3] = 1.0 - t * 0.65;
        out.colors[i * 3 + 1] = 0.88 - t * 0.35;
        out.colors[i * 3 + 2] = 0.65 + t * 0.35;
        out.alphas[i] = 0.95 - t * 0.25;
        out.depths[i] = t;
        out.seeds[i] = rng();
        out.sizes[i] = 0.45 + (1 - t) * 0.9 + rng() * 0.45;
      }
      return out;
    },
  },
  {
    id: "wave-surface",
    name: "Wave Surface",
    description: "3D undulating sinusoidal topographic sheet",
    category: "geometry",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const side = Math.max(10, Math.round(Math.sqrt(n)));
      const total = Math.min(n, side * side);
      const out = allocBuffers(total);
      const rng = createSeededRandom(ctx.seed);
      const span = ctx.scale * 1.15;
      let idx = 0;
      for (let z = 0; z < side && idx < total; z++) {
        const nz = z / Math.max(1, side - 1) - 0.5;
        for (let x = 0; x < side && idx < total; x++) {
          const nx = x / Math.max(1, side - 1) - 0.5;
          const px = nx * span;
          const pz = nz * span;
          const h =
            Math.sin(px * 2.1) * Math.cos(pz * 2.1) * 0.45 +
            Math.sin(Math.sqrt(px * px + pz * pz) * 3.4) * 0.25;
          out.positions[idx * 3] = px;
          out.positions[idx * 3 + 1] = h * Math.max(0.4, ctx.depthIntensity);
          out.positions[idx * 3 + 2] = pz;
          const d = Math.max(0, Math.min(1, h + 0.5));
          out.colors[idx * 3] = 0.1 + d * 0.45;
          out.colors[idx * 3 + 1] = 0.55 + d * 0.4;
          out.colors[idx * 3 + 2] = 0.85 + d * 0.15;
          out.alphas[idx] = 0.9;
          out.depths[idx] = d;
          out.seeds[idx] = rng();
          out.sizes[idx] = 0.75 + rng() * 0.45;
          idx++;
        }
      }
      return out;
    },
  },
  {
    id: "tunnel",
    name: "Particle Tunnel",
    description: "Deep concentric warp corridor",
    category: "cosmic",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const depthLen = ctx.scale * 2.0;
      const baseR = ctx.scale * 0.34;
      for (let i = 0; i < n; i++) {
        const frac = i / Math.max(1, n - 1);
        const angle = rng() * Math.PI * 2;
        const r = baseR * (0.78 + rng() * 0.42);
        const z = (frac - 0.5) * depthLen;
        out.positions[i * 3] = Math.cos(angle) * r;
        out.positions[i * 3 + 1] = Math.sin(angle) * r;
        out.positions[i * 3 + 2] = z;
        out.colors[i * 3] = 0.35 + 0.65 * Math.abs(Math.sin(angle * 2));
        out.colors[i * 3 + 1] = 0.45 + 0.5 * frac;
        out.colors[i * 3 + 2] = 0.98;
        out.alphas[i] = 0.88;
        out.depths[i] = frac;
        out.seeds[i] = rng();
        out.sizes[i] = 0.65 + rng() * 0.7;
      }
      return out;
    },
  },
  {
    id: "field",
    name: "Particle Field",
    description: "Expansive atmospheric 3D particle volume",
    category: "experimental",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const w = ctx.scale * 1.4;
      const h = ctx.scale * 0.9;
      const d = ctx.scale * 1.1;
      for (let i = 0; i < n; i++) {
        out.positions[i * 3] = (rng() - 0.5) * w;
        out.positions[i * 3 + 1] = (rng() - 0.5) * h;
        out.positions[i * 3 + 2] = (rng() - 0.5) * d;
        const zNorm = rng();
        out.colors[i * 3] = 0.45 + zNorm * 0.4;
        out.colors[i * 3 + 1] = 0.72 + zNorm * 0.25;
        out.colors[i * 3 + 2] = 0.98;
        out.alphas[i] = 0.65 + rng() * 0.3;
        out.depths[i] = zNorm;
        out.seeds[i] = rng();
        out.sizes[i] = 0.5 + rng() * 1.0;
      }
      return out;
    },
  },
  {
    id: "helix",
    name: "Helix",
    description: "Double-helix molecular strand with cross rungs",
    category: "geometry",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 80000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const height = ctx.scale * 1.05;
      const radius = ctx.scale * 0.24;
      const turns = 3.2;
      for (let i = 0; i < n; i++) {
        const frac = i / Math.max(1, n - 1);
        const angle = frac * Math.PI * 2 * turns;
        const y = (frac - 0.5) * height;
        const isRung = i % 7 === 0;
        if (isRung) {
          const t = rng() * 2 - 1;
          out.positions[i * 3] = Math.cos(angle) * radius * t;
          out.positions[i * 3 + 1] = y + (rng() - 0.5) * 0.03;
          out.positions[i * 3 + 2] = Math.sin(angle) * radius * t;
          out.colors[i * 3] = 0.92;
          out.colors[i * 3 + 1] = 0.95;
          out.colors[i * 3 + 2] = 1.0;
        } else {
          const strand = i % 2 === 0 ? 0 : Math.PI;
          const j = (rng() - 0.5) * 0.06;
          out.positions[i * 3] = Math.cos(angle + strand) * radius + j;
          out.positions[i * 3 + 1] = y + j;
          out.positions[i * 3 + 2] = Math.sin(angle + strand) * radius + j;
          if (strand === 0) {
            out.colors[i * 3] = 0.2;
            out.colors[i * 3 + 1] = 0.88;
            out.colors[i * 3 + 2] = 0.72;
          } else {
            out.colors[i * 3] = 0.35;
            out.colors[i * 3 + 1] = 0.58;
            out.colors[i * 3 + 2] = 0.98;
          }
        }
        out.alphas[i] = 0.92;
        out.depths[i] = frac;
        out.seeds[i] = rng();
        out.sizes[i] = 0.7 + rng() * 0.5;
      }
      return out;
    },
  },
  {
    id: "custom",
    name: "Torus Knot (Custom)",
    description: "Harmonic 3D (3,5) torus knot — replaceable via generator registry",
    category: "experimental",
    generate: (ctx) => {
      const n = Math.min(ctx.count, 100000);
      const out = allocBuffers(n);
      const rng = createSeededRandom(ctx.seed);
      const p = 3;
      const q = 5;
      const baseR = ctx.scale * 0.26;
      for (let i = 0; i < n; i++) {
        const u = (i / Math.max(1, n)) * Math.PI * 2;
        const r = Math.cos(q * u) + 2;
        const cx = r * Math.cos(p * u) * baseR * 0.65;
        const cy = r * Math.sin(p * u) * baseR * 0.65;
        const cz = -Math.sin(q * u) * baseR * 0.7;
        const tube = (rng() - 0.5) * 0.16;
        out.positions[i * 3] = cx + gaussian(rng) * 0.045 + tube * 0.4;
        out.positions[i * 3 + 1] = cy + gaussian(rng) * 0.045 + tube * 0.4;
        out.positions[i * 3 + 2] = cz + gaussian(rng) * 0.045 + tube * 0.4;
        const d = (Math.sin(u * 2) + 1) * 0.5;
        out.colors[i * 3] = 0.95 - d * 0.35;
        out.colors[i * 3 + 1] = 0.35 + d * 0.55;
        out.colors[i * 3 + 2] = 0.95;
        out.alphas[i] = 0.92;
        out.depths[i] = d;
        out.seeds[i] = rng();
        out.sizes[i] = 0.65 + rng() * 0.6;
      }
      return out;
    },
  },
];

const registry = new Map<string, ParticleGenerator>();
for (const gen of BUILT_IN_GENERATORS) {
  registry.set(gen.id, gen);
}

/**
 * Registers or overrides a particle generator by id so external developers can extend PXL3D.
 */
export function registerGenerator(generator: ParticleGenerator): void {
  if (!generator.id || typeof generator.generate !== "function") {
    throw new Error("Invalid generator: must include an id and generate() function.");
  }
  registry.set(generator.id, generator);
}

export function getGenerator(id: string): ParticleGenerator {
  return registry.get(id) ?? registry.get("image")!;
}

export function listGenerators(): ParticleGenerator[] {
  return Array.from(registry.values());
}
