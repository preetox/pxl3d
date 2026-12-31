# PXL3D — Turn Pixels Into Dimensions

**Open-source 3D particle engine & local-first browser creative studio.**

PXL3D converts uploaded images (PNG, JPEG, WebP) and procedural geometry into thousands of interactive, GPU-accelerated 3D particles rendered with Three.js WebGL2 and custom GLSL shaders.

Everything runs **100% locally in the browser** — no accounts, no cloud uploads, no tracking.

## Monorepo Architecture

```text
pxl3d/
├── apps/
│   └── studio/              # Browser-based creative studio (React + Vite + Tailwind + Zustand)
├── packages/
│   ├── engine/              # Framework-independent PXL3DEngine (Three.js + WebGL2 + GLSL + 14 generators)
│   ├── image-processing/    # Pixel sampling, Sobel edge maps, procedural depth maps, seeded PRNG
│   ├── animation/           # Timeline engine, keyframes, 15 easing curves
│   ├── effects/             # 18 modular effects + conflict detection + GPU uniform compiler
│   ├── presets/             # 20 built-in distinct presets + JSON import/export
│   └── project-format/      # .pxl3d versioned ZIP format (fflate + Zod) + IndexedDB library store
├── examples/
│   ├── vanilla/             # Using PXL3DEngine without React
│   ├── react/               # Integrating PXL3DEngine in a React hook
│   └── custom-generator/    # Registering a custom particle generator
├── docs/                    # Architecture, Engine API, Project Format
└── .github/workflows/       # CI pipeline
```

## Key Features

- **14 Real Particle Generators**: 2D Image, Depth Surface, Volumetric Image, Point Cloud, Grid, Random Scatter, Fibonacci Sphere, Spiral, Galaxy, Wave Surface, Tunnel, Particle Field, Double Helix, and customizable Torus Knot.
- **Custom GLSL Particle Shaders**: 7 procedural shapes (`circle`, `square`, `soft-circle`, `pixel`, `cross`, `diamond`, `ring`), 8 color modes, additive/normal blending, glow, contrast/saturation, depth fade, and GPU morph interpolation.
- **Interactive Physics**: Mouse & touch raycast force field (repel, attract, magnetic, local vortex, cursor wave) with spring return and damping.
- **18 Modular Effects**: Explosion, Assembly, Wave, Ripple, Vortex, Spiral, Turbulence, Noise, Magnetic, Gravity, Float, Scatter, Pulse, Dissolve, Color Shift, Depth Push, Trails, and Orbit — with conflict warnings.
- **Animation Timeline**: Keyframe tracks, 15 easing functions, loop/reverse playback, scrubbing, and morph transitions.
- **Audio Reactivity (Optional, Local-Only)**: Web Audio API bass/mid/treble modulation via audio file or explicit microphone permission.
- **Portable `.pxl3d` Projects & IndexedDB**: Save locally with debounced autosave, thumbnails, search, duplicate/delete, and download/import versioned `.pxl3d` ZIP archives with path-traversal and size protection.
- **Real Export Studio**: PNG (1x/2x/4x, optional transparency), WebM video (`MediaRecorder`), and real animated GIF (`gifenc` quantized encoder).
- **Offline App Shell (PWA)**: Service worker caches the studio shell without caching user assets.

## Quick Start

```bash
pnpm install
pnpm dev
```

## Build & Test Commands

```bash
pnpm typecheck      # Strict TypeScript across all workspaces
pnpm test           # Run Vitest unit test suites
pnpm build:packages # Build all library packages
pnpm build          # Build PXL3D Studio production bundle
```

## Engine API Example

```ts
import { PXL3DEngine } from "@pxl3d/engine";

const engine = new PXL3DEngine({ canvas, quality: "high" });
await engine.initialize();
await engine.loadImage(file);
engine.updateGeneration({ mode: "volumetric-image", depthIntensity: 1.4 });
engine.morphToMode("galaxy", 1200);
engine.dispose();
```

## Self-Hosting / Cloudflare Workers Deployment

PXL3D Studio builds to a static bundle in `apps/studio/dist` and includes `apps/studio/wrangler.jsonc` configured for Cloudflare Workers Static Assets (SPA routing).

## License

MIT — see [LICENSE](./LICENSE).
