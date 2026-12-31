import { useEffect, useRef } from "react";
import { PXL3DEngine, type QualityTier } from "@pxl3d/engine";

/**
 * Lifecycle-safe React hook for embedding PXL3DEngine.
 */
export function usePXL3D(quality: QualityTier = "high") {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PXL3DEngine | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new PXL3DEngine({ canvas, quality });
    engineRef.current = engine;
    void engine.initialize();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [quality]);

  return { canvasRef, engineRef };
}
