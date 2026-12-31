import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { z } from "zod";
import { TimelineDataSchema, createDefaultTimeline } from "@pxl3d/animation";
import { EffectConfigSchema, createDefaultEffects } from "@pxl3d/effects";

export const PROJECT_FORMAT_VERSION = 1;
export const MAX_ARCHIVE_ENTRIES = 64;
export const MAX_ENTRY_BYTES = 30 * 1024 * 1024; // 30 MB per entry
export const MAX_TOTAL_BYTES = 80 * 1024 * 1024; // 80 MB total extracted

export const ManifestSchema = z.object({
  format: z.literal("pxl3d"),
  version: z.number().int().min(1),
  appVersion: z.string().default("0.1.0"),
  createdAt: z.string(),
  updatedAt: z.string(),
  hasSourceImage: z.boolean().default(false),
  hasDepthMap: z.boolean().default(false),
});

export type ProjectManifest = z.infer<typeof ManifestSchema>;

export const CameraSettingsSchema = z.object({
  type: z.enum(["perspective", "orthographic"]).default("perspective"),
  fov: z.number().min(15).max(110).default(50),
  position: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 5.5]),
  target: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
});

export const AppearanceSettingsSchema = z.object({
  particleSize: z.number().min(0.2).max(20).default(2.8),
  opacity: z.number().min(0).max(1).default(0.95),
  sizeRandomness: z.number().min(0).max(1).default(0.25),
  colorRandomness: z.number().min(0).max(1).default(0.05),
  brightness: z.number().min(0).max(3).default(1.1),
  contrast: z.number().min(0.2).max(3).default(1.0),
  saturation: z.number().min(0).max(2).default(1.0),
  glow: z.number().min(0).max(3).default(0.35),
  particleShape: z
    .enum(["circle", "square", "soft-circle", "pixel", "cross", "diamond", "ring"])
    .default("soft-circle"),
  colorMode: z
    .enum(["original", "monochrome", "grayscale", "single", "dual", "rainbow", "heatmap", "depth"])
    .default("original"),
  primaryColor: z.string().default("#38bdf8"),
  secondaryColor: z.string().default("#a855f7"),
  blendMode: z.enum(["normal", "additive"]).default("normal"),
  depthFade: z.number().min(0).max(2).default(0.25),
  backgroundColor: z.string().default("#0a0c10"),
  backgroundGradient: z.string().default("#111622"),
  useBackgroundGradient: z.boolean().default(true),
  transparentBackground: z.boolean().default(false),
});

export const PhysicsSettingsSchema = z.object({
  interactionMode: z.enum(["none", "attract", "repel", "magnetic", "vortex", "wave"]).default("repel"),
  interactionStrength: z.number().min(0).max(5).default(1.2),
  interactionRadius: z.number().min(0.2).max(5).default(1.2),
  damping: z.number().min(0.7).max(0.99).default(0.92),
  springStrength: z.number().min(0.01).max(0.5).default(0.08),
  gravity: z.number().min(-2).max(2).default(0),
  turbulence: z.number().min(0).max(2).default(0),
  maxDisplacement: z.number().min(0.5).max(15).default(4.0),
});

export const GenerationSettingsSchema = z.object({
  mode: z.string().default("image"),
  particleCount: z.number().int().min(500).max(150000).default(24000),
  density: z.number().min(0.05).max(1).default(0.8),
  sampleStep: z.number().int().min(1).max(16).default(1),
  alphaThreshold: z.number().min(0).max(255).default(24),
  scale: z.number().min(0.5).max(8).default(4.0),
  edgeAware: z.boolean().default(false),
  seed: z.number().int().default(42),
  depthMethod: z
    .enum(["luminance", "grayscale", "radial", "gradient", "noise", "edge", "depth-map"])
    .default("luminance"),
  depthIntensity: z.number().min(0).max(5).default(0.65),
  depthInvert: z.boolean().default(false),
  depthSmoothing: z.number().int().min(0).max(6).default(0),
  depthOffset: z.number().min(-5).max(5).default(0),
  depthRange: z.number().min(0).max(10).default(2.0),
  depthExaggeration: z.number().min(0.1).max(4).default(1.0),
  surfaceIrregularity: z.number().min(0).max(2).default(0),
  volumeThickness: z.number().min(0).max(6).default(1.5),
  volumeDistribution: z.enum(["uniform", "gaussian", "layered"]).default("gaussian"),
});

export const ProjectDataSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(""),
  generation: GenerationSettingsSchema.default({}),
  appearance: AppearanceSettingsSchema.default({}),
  physics: PhysicsSettingsSchema.default({}),
  camera: CameraSettingsSchema.default({}),
  effects: z.array(EffectConfigSchema).default(createDefaultEffects),
  timeline: TimelineDataSchema.default(createDefaultTimeline),
  activePresetId: z.string().nullable().default(null),
  sourceImageMeta: z
    .object({
      name: z.string(),
      mimeType: z.string(),
      width: z.number(),
      height: z.number(),
    })
    .nullable()
    .default(null),
});

export type ProjectData = z.infer<typeof ProjectDataSchema>;

export interface ProjectArchiveAssets {
  sourceImageBytes?: Uint8Array;
  sourceImageExt?: string;
  depthMapBytes?: Uint8Array;
  thumbnailBytes?: Uint8Array;
}

export interface UnpackedProject {
  manifest: ProjectManifest;
  project: ProjectData;
  assets: ProjectArchiveAssets;
  warnings: string[];
}

export function createNewProject(name = "Untitled Particle Scene"): ProjectData {
  return ProjectDataSchema.parse({
    id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    effects: createDefaultEffects(),
    timeline: createDefaultTimeline(),
  });
}

function isSafeArchivePath(path: string): boolean {
  if (!path || path.startsWith("/") || path.startsWith("\\")) return false;
  if (path.includes("..") || path.includes("\\") || path.includes("\0")) return false;
  if (/^[a-zA-Z]:/.test(path)) return false;
  return true;
}

/**
 * Migrates older project schema versions forward to PROJECT_FORMAT_VERSION.
 */
export function migrateProjectData(raw: unknown, fromVersion: number): ProjectData {
  if (fromVersion > PROJECT_FORMAT_VERSION) {
    throw new Error(
      `Project version ${fromVersion} is newer than supported version ${PROJECT_FORMAT_VERSION}.`,
    );
  }
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  // Ensure required fields have safe defaults when migrating v0/partial projects
  return ProjectDataSchema.parse({
    id: typeof obj.id === "string" ? obj.id : createNewProject().id,
    name: typeof obj.name === "string" ? obj.name : "Imported Project",
    ...obj,
  });
}

/**
 * Packs a PXL3D project and optional binary assets into a portable `.pxl3d` ZIP archive.
 */
export function packProjectArchive(
  project: ProjectData,
  assets: ProjectArchiveAssets = {},
): Uint8Array {
  const now = new Date().toISOString();
  const manifest: ProjectManifest = {
    format: "pxl3d",
    version: PROJECT_FORMAT_VERSION,
    appVersion: "0.1.0",
    createdAt: now,
    updatedAt: now,
    hasSourceImage: Boolean(assets.sourceImageBytes?.byteLength),
    hasDepthMap: Boolean(assets.depthMapBytes?.byteLength),
  };

  const files: Record<string, Uint8Array> = {
    "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
    "project.json": strToU8(JSON.stringify(project, null, 2)),
    "animation/timeline.json": strToU8(JSON.stringify(project.timeline, null, 2)),
  };

  if (assets.sourceImageBytes && assets.sourceImageBytes.byteLength > 0) {
    const ext = (assets.sourceImageExt || "png").replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
    files[`assets/source.${ext}`] = assets.sourceImageBytes;
  }
  if (assets.depthMapBytes && assets.depthMapBytes.byteLength > 0) {
    files["assets/depth-map.png"] = assets.depthMapBytes;
  }
  if (assets.thumbnailBytes && assets.thumbnailBytes.byteLength > 0) {
    files["thumbnails/preview.png"] = assets.thumbnailBytes;
  }

  return zipSync(files, { level: 6 });
}

/**
 * Safely extracts and validates a `.pxl3d` ZIP archive. Protects against path traversal
 * and oversized zip bombs.
 */
export function unpackProjectArchive(bytes: Uint8Array): UnpackedProject {
  const warnings: string[] = [];
  if (bytes.byteLength === 0) {
    throw new Error("Project archive is empty.");
  }

  const unzipped = unzipSync(bytes);
  const entries = Object.keys(unzipped);
  if (entries.length > MAX_ARCHIVE_ENTRIES) {
    throw new Error(`Archive contains too many entries (${entries.length}).`);
  }

  let totalBytes = 0;
  for (const name of entries) {
    if (!isSafeArchivePath(name)) {
      throw new Error(`Unsafe archive path rejected: "${name}".`);
    }
    const content = unzipped[name];
    if (!content) continue;
    if (content.byteLength > MAX_ENTRY_BYTES) {
      throw new Error(`Archive entry "${name}" exceeds maximum allowed size.`);
    }
    totalBytes += content.byteLength;
    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new Error("Archive extracted size exceeds safety limit.");
    }
  }

  const manifestBytes = unzipped["manifest.json"];
  if (!manifestBytes) {
    throw new Error("Invalid .pxl3d archive: missing manifest.json.");
  }
  const manifest = ManifestSchema.parse(JSON.parse(strFromU8(manifestBytes)));

  const projectBytes = unzipped["project.json"];
  if (!projectBytes) {
    throw new Error("Invalid .pxl3d archive: missing project.json.");
  }
  const rawProject = JSON.parse(strFromU8(projectBytes));
  const project = migrateProjectData(rawProject, manifest.version);

  const assets: ProjectArchiveAssets = {};
  const sourceKey = entries.find((k) => k.startsWith("assets/source."));
  if (sourceKey && unzipped[sourceKey]) {
    assets.sourceImageBytes = unzipped[sourceKey];
    assets.sourceImageExt = sourceKey.split(".").pop() || "png";
  } else if (manifest.hasSourceImage) {
    warnings.push("Manifest indicates a source image, but it was missing from the archive.");
  }

  if (unzipped["assets/depth-map.png"]) {
    assets.depthMapBytes = unzipped["assets/depth-map.png"];
  }
  if (unzipped["thumbnails/preview.png"]) {
    assets.thumbnailBytes = unzipped["thumbnails/preview.png"];
  }

  return { manifest, project, assets, warnings };
}
