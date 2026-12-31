import { registerGenerator } from "@pxl3d/engine";

/**
 * Example showing how external developers register a custom particle formation.
 */
export function registerLissajousGenerator(): void {
  registerGenerator({
    id: "lissajous-3d",
    name: "Lissajous 3D",
    description: "Parametric 3D harmonic Lissajous curve",
    category: "experimental",
    generate: ({ count, scale }) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const alphas = new Float32Array(count).fill(0.95);
      const depths = new Float32Array(count);
      const seeds = new Float32Array(count);
      const sizes = new Float32Array(count).fill(1.0);

      const amp = scale * 0.42;
      for (let i = 0; i < count; i++) {
        const t = (i / Math.max(1, count)) * Math.PI * 2;
        positions[i * 3] = Math.sin(3 * t) * amp;
        positions[i * 3 + 1] = Math.sin(4 * t + Math.PI / 2) * amp;
        positions[i * 3 + 2] = Math.sin(5 * t) * amp;

        const d = (Math.sin(t) + 1) * 0.5;
        colors[i * 3] = 0.2 + d * 0.7;
        colors[i * 3 + 1] = 0.8 - d * 0.3;
        colors[i * 3 + 2] = 1.0;
        depths[i] = d;
        seeds[i] = (i * 0.6180339887) % 1;
      }

      return { positions, colors, alphas, depths, seeds, sizes, count };
    },
  });
}
