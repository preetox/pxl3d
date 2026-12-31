import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { z } from "zod";

export const PROJECT_4D_FORMAT_VERSION = 1;

export const Project4DSchema = z.object({
  id: z.string(),
  name: z.string(),
  dimension: z.literal("4d").default("4d"),
  geometryId: z.string().default("tesseract"),
  projection: z.enum(["orthographic", "perspective", "stereographic"]).default("perspective"),
  projectionDistance: z.number().min(1.5).max(15).default(4.2),
  rotations: z
    .object({
      XY: z.number().default(0),
      XZ: z.number().default(0),
      XW: z.number().default(0.45),
      YZ: z.number().default(0),
      YW: z.number().default(0.25),
      ZW: z.number().default(0),
    })
    .default({}),
  autoRotate: z.boolean().default(true),
  autoRotateSpeed: z.number().min(0).max(3).default(0.45),
  sliceEnabled: z.boolean().default(false),
  slicePosition: z.number().min(-2).max(2).default(0),
  sliceThickness: z.number().min(0.05).max(2).default(0.35),
  colorByW: z.boolean().default(true),
  showWireframe: z.boolean().default(true),
  pointSize: z.number().min(0.5).max(14).default(1.0),
  opacity: z.number().min(0.05).max(1).default(0.95),
  particleCount: z.number().int().min(200).max(50000).default(4000),
  primaryColor: z.string().default("#40bff0"),
  secondaryColor: z.string().default("#a855f7"),
  backgroundColor: z.string().default("#09090d"),
});

export type Project4DData = z.infer<typeof Project4DSchema>;

export function createNew4DProject(name = "Untitled 4D Scene"): Project4DData {
  return Project4DSchema.parse({
    id: `proj4d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name,
  });
}

export function packProject4DArchive(project: Project4DData): Uint8Array {
  const now = new Date().toISOString();
  const manifest = {
    format: "pxl4d",
    dimension: "4d",
    version: PROJECT_4D_FORMAT_VERSION,
    createdAt: now,
    updatedAt: now,
  };
  return zipSync(
    {
      "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
      "project4d.json": strToU8(JSON.stringify(project, null, 2)),
    },
    { level: 6 },
  );
}

export function unpackProject4DArchive(bytes: Uint8Array): Project4DData {
  if (bytes.byteLength === 0) throw new Error("Empty .pxl4d archive.");
  const unzipped = unzipSync(bytes);
  for (const name of Object.keys(unzipped)) {
    if (name.includes("..") || name.startsWith("/") || name.includes("\\")) {
      throw new Error(`Unsafe archive path rejected: "${name}".`);
    }
  }
  const mBytes = unzipped["manifest.json"];
  const pBytes = unzipped["project4d.json"];
  if (!mBytes || !pBytes) {
    throw new Error("Invalid .pxl4d archive: missing manifest.json or project4d.json.");
  }
  const manifest = JSON.parse(strFromU8(mBytes)) as { format?: string; version?: number };
  if (manifest.format !== "pxl4d") {
    throw new Error("Archive is not a .pxl4d project.");
  }
  const raw = JSON.parse(strFromU8(pBytes));
  return Project4DSchema.parse(raw);
}
