# PXL3D / PXL4D

A browser-based spatial creative studio for turning images into interactive 3D particles — and exploring real four-dimensional geometry.

Try it live: **https://pxl3d.pxl4d.workers.dev/**

Everything runs locally on your device. No accounts, no server uploads, no tracking.

---

## What's inside

### 3D Studio (PXL3D)
- **Image to Particles** — Drop in any PNG, JPEG, or WebP. Images decode off the main thread in a Web Worker and scale up to **1,000,000 GPU particles** on Ultra quality.
- **Simple & Advanced modes** — Start with just detail, dot size, depth, color, hover reaction, and presets. Switch to Advanced for all 14 generators, custom depth maps, 18 shader effects, morphing, camera settings, and physics.
- **Smooth cursor brush** — Soft off-center ripple with subtle swirl and 3D lift instead of carving a harsh hole. Clouds over 65k particles automatically switch to a smooth GPU cursor force field.
- **Preset memory** — Switching presets keeps your custom dot size and detail by default (*"Keep my dot size & detail"*), with a toggle to apply preset defaults instead.
- **Local audio reactivity** — React to currently playing music (tab/system audio on Chrome/Edge), your microphone, or an uploaded audio file.
- **Exports** — PNG (1x/2x/4x, optional transparency), real animated GIF (`gifenc`), WebM video (`MediaRecorder`), and editable `.pxl3d` project archives.

### 4D Studio & Learn 4D (PXL4D)
- **Real 4D math (`@pxl3d/math-4d`)** — Genuine `(x, y, z, w)` vectors, 4×4 linear matrices, orthogonality checks, and all 6 independent rotation planes (`XY`, `XZ`, `XW`, `YZ`, `YW`, `ZW`).
- **True polytope topology** — Tesseract (`16V / 32E / 24F / 8C`), 16-Cell (`8V / 24E / 32F / 16C`), 5-Cell (`5V / 10E / 10F / 5C`), Clifford Torus on S³, Hypersphere (S³), and 4D Spiral.
- **Projections & real W slicing** — Switch between Orthographic, Perspective, and Stereographic projections, or slice through `w = c` (slicing an unrotated Tesseract at `W = 0` produces its exact `8V / 12E` 3D cube cross-section).
- **Learn 4D** — 10 hands-on interactive lessons (Guided or Free Explore) including a live Challenge Mode with locally saved progress.
- **Portable `.pxl4d` projects** — Save, download, and reopen 4D scenes cleanly.

---

## Running locally

You'll need Node.js 20+ and `pnpm`.

```bash
git clone https://github.com/preetox/pxl3d.git
cd pxl3d
pnpm install
pnpm dev
```

Useful commands:

```bash
pnpm typecheck      # Check TypeScript across all 10 workspaces
pnpm lint           # Run ESLint
pnpm test           # Run Vitest unit & 4D math tests (36 tests)
pnpm build:packages # Build all reusable packages
pnpm build          # Build the Studio production bundle
```

## Using the engines

```ts
// 3D particle engine
import { PXL3DEngine } from "@pxl3d/engine";

const engine = new PXL3DEngine({ canvas, quality: "high" });
await engine.initialize();
await engine.loadImage(file);
engine.morphToMode("galaxy", 1200);
engine.dispose();
```

```ts
// 4D geometry & projection engine
import { PXL4DEngine } from "@pxl3d/engine-4d";

const engine4d = new PXL4DEngine({ canvas });
engine4d.updateState({ geometryId: "tesseract", projection: "perspective", sliceEnabled: true });
engine4d.dispose();
```

More examples live in `examples/`.

## Repo layout

```text
apps/studio/                Spatial Creative Studio (React + Vite + Tailwind + Zustand)
packages/engine/            Core Three.js/WebGL2 3D particle engine & GLSL shaders
packages/engine-4d/         Three.js adapter for real 4D→3D projection & slicing
packages/math-4d/           Pure 4D vectors, matrices, 6-plane rotations & polytope topology
packages/image-processing/  Web Worker pixel sampling & procedural depth maps
packages/animation/         Keyframes, easing curves & timeline controller
packages/effects/           18 shader effects & uniform compiler
packages/presets/           20 built-in presets + JSON import/export
packages/project-format/    .pxl3d / .pxl4d ZIP archives & IndexedDB storage helpers
examples/                   Vanilla, React hook, and custom generator snippets
docs/                       Architecture & project format notes
```

## Contributing & Security

Issues and PRs are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md).

## License

MIT — see [LICENSE](./LICENSE).
