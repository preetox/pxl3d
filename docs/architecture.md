# PXL3D Architecture

PXL3D separates graphics processing from UI state using a modular monorepo:

- **`@pxl3d/image-processing`**: Pure pixel sampling, Rec. 709 luminance, Sobel edge maps, box-blur depth smoothing, deterministic Mulberry32 PRNG, and file validation. Runs in both browsers and Node.js.
- **`@pxl3d/animation`**: Framework-independent timeline evaluation, keyframes, 15 easing curves, and `TimelineController`.
- **`@pxl3d/effects`**: Typed catalog of 18 effects, conflict detection, and GPU uniform summary compiler.
- **`@pxl3d/presets`**: 20 distinct built-in presets across `image`, `abstract`, and `motion` categories, plus JSON import/export.
- **`@pxl3d/project-format`**: Versioned `.pxl3d` ZIP archive packer/unpacker (`fflate` + `zod`) with path-traversal and size-limit protection, plus IndexedDB persistence helpers.
- **`@pxl3d/engine`**: Framework-independent Three.js WebGL2 renderer, custom GLSL vertex/fragment shaders, 14 registered particle generators, raycast mouse/touch force physics, GPU morphing, Web Audio API analyzer, and PNG/WebM/GIF exporters.
- **`@pxl3d/studio`**: React 18 + Vite + Tailwind + Zustand browser creative studio and offline-capable PWA shell.
