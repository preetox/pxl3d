# PXL3D

Turn any photo into interactive 3D particles right in your browser.

Try it live: **https://pxl3d.pxl3d.workers.dev**

No accounts, no uploads to a server, no tracking. Everything runs locally on your GPU using Three.js, WebGL2, and custom GLSL shaders.

---

## Why I built this

Most web particle demos look cool for five seconds, then you realize they're hardcoded animations you can't actually use. I wanted a proper creative tool where anyone can drop in an image, sculpt it in 3D, play with presets and motion, and export a real PNG, GIF, WebM, or editable project file — and also a clean, reusable TypeScript engine underneath for developers.

## What's inside

- **Studio (`apps/studio`)** — A browser editor with two modes:
  - **Simple mode (default):** Upload an image, pick a preset, tweak detail, dot size, 3D depth, color, hover reaction, and background.
  - **Advanced mode:** All 14 particle generators, custom depth maps, 18 shader effects, morphing, detailed physics, camera controls, timeline keyframes, and local audio reactivity.
- **Engine (`packages/engine`)** — Framework-independent `PXL3DEngine` built on Three.js + WebGL2. Supports up to **1,000,000 particles** on Ultra quality with an automatic GPU cursor force-field fallback above 65k particles.
- **Image Processing (`packages/image-processing`)** — Decodes and samples images off the main thread in a Web Worker using transferable `ArrayBuffer`s.
- **Project Format (`packages/project-format`)** — Portable `.pxl3d` ZIP archives (with Zod validation and path-traversal checks) plus local IndexedDB autosave.
- **Presets (`packages/presets`)**, **Effects (`packages/effects`)**, **Animation (`packages/animation`)** — Modular packages that can be used independently.

## Running it locally

You'll need Node.js 20+ and `pnpm`.

```bash
git clone https://github.com/preetox/pxl3d.git
cd pxl3d
pnpm install
pnpm dev
```

Useful scripts:

```bash
pnpm typecheck      # Check TypeScript across all packages
pnpm lint           # Run ESLint
pnpm test           # Run Vitest unit tests
pnpm build:packages # Build the reusable packages
pnpm build          # Build the Studio production bundle
```

## Using just the engine

```ts
import { PXL3DEngine } from "@pxl3d/engine";

const engine = new PXL3DEngine({ canvas, quality: "high" });
await engine.initialize();
await engine.loadImage(file);

engine.updateGeneration({ mode: "depth-surface", depthIntensity: 1.2 });
engine.morphToMode("galaxy", 1200);

// Clean up WebGL resources when done
engine.dispose();
```

Check out `examples/` for vanilla TypeScript, React hook, and custom generator snippets.

## Repo layout

```text
apps/studio/                React + Vite + Tailwind creative studio
packages/engine/            Core Three.js/WebGL2 engine & GLSL shaders
packages/image-processing/  Web Worker pixel sampling & procedural depth maps
packages/animation/         Keyframes, easing curves & timeline controller
packages/effects/           18 shader effects & uniform compiler
packages/presets/           20 built-in presets + JSON import/export
packages/project-format/    .pxl3d ZIP format & IndexedDB helpers
examples/                   Vanilla, React, and custom generator examples
docs/                       Architecture & project format notes
```

## Contributing

Issues and PRs are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md). If you find a security issue, please check [SECURITY.md](./SECURITY.md).

## License

MIT — do whatever you want with it. See [LICENSE](./LICENSE).
