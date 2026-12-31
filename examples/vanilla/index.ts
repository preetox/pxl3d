import { PXL3DEngine } from "@pxl3d/engine";

/**
 * Vanilla TypeScript example — initializes PXL3DEngine without React.
 */
export async function mountPXL3D(canvas: HTMLCanvasElement, imageFile?: File): Promise<PXL3DEngine> {
  const engine = new PXL3DEngine({
    canvas,
    quality: "high",
  });

  await engine.initialize();

  if (imageFile) {
    await engine.loadImage(imageFile);
  }

  engine.updateGeneration({
    mode: "depth-surface",
    depthMethod: "luminance",
    depthIntensity: 1.1,
  });

  engine.updateAppearance({
    particleShape: "soft-circle",
    particleSize: 2.8,
    glow: 0.45,
  });

  engine.play();
  return engine;
}
