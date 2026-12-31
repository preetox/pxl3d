import { useEffect, useRef } from "react";
import {
  composeRotations4D,
  create16Cell,
  createCliffordTorus,
  createTesseract,
  mulMat4Vec4,
  project4Dto3D,
  vec4,
} from "@pxl3d/math-4d";

export type ArtworkKind = "galaxy" | "tesseract" | "torus" | "wave" | "16cell" | "portrait";

interface ArtworkPreviewProps {
  kind: ArtworkKind;
  className?: string;
}

/**
 * Renders genuine mathematically generated particle & 4D polytope artwork thumbnails
 * onto a crisp HiDPI canvas — never static fake CSS gradients or empty placeholders.
 */
export function ArtworkPreview({ kind, className = "" }: ArtworkPreviewProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const w = 360;
    const h = 225;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Subtle deep graphite studio lighting backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, kind === "tesseract" || kind === "torus" || kind === "16cell" ? "#1d1a2c" : "#15202c");
    bg.addColorStop(1, "#0b0d12");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;

    if (kind === "galaxy") {
      // Real 4-arm spiral particle galaxy
      const arms = 4;
      for (let i = 0; i < 1600; i++) {
        const seed = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const rNorm = Math.pow(Math.abs(seed), 1.45);
        const r = rNorm * 122;
        const arm = (i % arms) * ((Math.PI * 2) / arms);
        const angle = arm + rNorm * 5.2 + Math.sin(i * 78.23) * 0.25;
        const x = cx + Math.cos(angle) * r * 1.15;
        const y = cy + Math.sin(angle) * r * 0.56;
        const size = (1 - rNorm) * 1.8 + 0.65;
        const hue = 195 + rNorm * 70;
        const alpha = (1 - rNorm * 0.55) * 0.85;
        ctx.fillStyle = `hsla(${hue}, 85%, ${68 + (1 - rNorm) * 24}%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === "portrait") {
      // Crisp sculpted luminous emblem sampled as fine particles
      for (let y = -76; y <= 76; y += 3.6) {
        for (let x = -76; x <= 76; x += 3.6) {
          const nx = x / 76;
          const ny = y / 76;
          const dist = Math.sqrt(nx * nx + ny * ny);
          if (dist > 1) continue;
          const ring = Math.exp(-Math.pow((dist - 0.62) / 0.16, 2));
          const core = Math.exp(-Math.pow(dist / 0.28, 2));
          const val = Math.min(1, ring * 0.95 + core * 0.9);
          if (val < 0.12) continue;
          const zShift = val * 14;
          const hue = 192 + (nx + ny) * 28;
          ctx.fillStyle = `hsla(${hue}, 85%, ${45 + val * 45}%, ${val * 0.9})`;
          ctx.fillRect(cx + x * 0.95, cy + y * 0.95 - zShift * 0.35, 1.8, 1.8);
        }
      }
    } else if (kind === "wave") {
      // Topographic 3D wave particle sheet
      for (let row = 0; row < 28; row++) {
        const nz = (row / 27) * 2 - 1;
        for (let col = 0; col < 48; col++) {
          const nx = (col / 47) * 2 - 1;
          const wave = Math.sin(nx * 4.2 + nz * 1.4) * Math.cos(nz * 3.1) * 24;
          const persp = 1 / (2.3 + nz * 0.65);
          const x = cx + nx * 280 * persp;
          const y = cy + (nz * 110 + wave) * persp + 6;
          const t = (wave + 24) / 48;
          ctx.fillStyle = `hsla(${192 + t * 48}, 88%, ${48 + t * 35}%, ${0.35 + t * 0.6})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.4 * persp * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (kind === "tesseract" || kind === "16cell") {
      const poly = kind === "tesseract" ? createTesseract(200) : create16Cell(200);
      const m = composeRotations4D({ XW: 0.62, YW: 0.38, XZ: 0.32 });
      const verts = poly.vertices.map((v) =>
        project4Dto3D(mulMat4Vec4(m, v), { mode: "perspective", distance: 3.6 }),
      );
      const scale = kind === "tesseract" ? 44 : 50;

      ctx.lineWidth = 1.4;
      for (const [aIdx, bIdx] of poly.edges) {
        const a = verts[aIdx]!;
        const b = verts[bIdx]!;
        if (!a.valid || !b.valid) continue;
        const wt = Math.max(0, Math.min(1, ((a.w + b.w) * 0.5 + 1.4) / 2.8));
        ctx.strokeStyle = `hsla(${195 + wt * 82}, 86%, 72%, ${0.35 + wt * 0.5})`;
        ctx.beginPath();
        ctx.moveTo(cx + a.x * scale, cy + a.y * scale);
        ctx.lineTo(cx + b.x * scale, cy + b.y * scale);
        ctx.stroke();
      }
      for (const v of verts) {
        if (!v.valid) continue;
        ctx.fillStyle = "#f2f4f8";
        ctx.beginPath();
        ctx.arc(cx + v.x * scale, cy + v.y * scale, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === "torus") {
      const ct = createCliffordTorus(1400);
      const m = composeRotations4D({ XW: 0.72, YW: 0.54, ZW: 0.28 });
      for (let i = 0; i < ct.particleCount; i++) {
        const tv = mulMat4Vec4(
          m,
          vec4(
            ct.particles[i * 4],
            ct.particles[i * 4 + 1],
            ct.particles[i * 4 + 2],
            ct.particles[i * 4 + 3],
          ),
        );
        const pp = project4Dto3D(tv, { mode: "perspective", distance: 2.9 });
        if (!pp.valid) continue;
        const wt = Math.max(0, Math.min(1, (tv.w + 1) / 2));
        ctx.fillStyle = `hsla(${198 + wt * 78}, 88%, 70%, 0.72)`;
        ctx.beginPath();
        ctx.arc(cx + pp.x * 78, cy + pp.y * 78, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [kind]);

  return (
    <canvas
      ref={ref}
      className={`block h-full w-full object-cover ${className}`}
      aria-hidden="true"
    />
  );
}
