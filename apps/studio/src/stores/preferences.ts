import { z } from "zod";

export const PresetApplyModeSchema = z.enum(["keep-settings", "use-defaults"]);
export type PresetApplyMode = z.infer<typeof PresetApplyModeSchema>;

export const Profile3DPreferencesSchema = z.object({
  particleSize: z.number().min(0.2).max(20).default(0.5),
  opacity: z.number().min(0).max(1).default(1.0),
  brightness: z.number().min(0).max(3).default(1.2),
  glow: z.number().min(0).max(3).default(0.2),
  particleShape: z
    .enum(["circle", "square", "soft-circle", "pixel", "cross", "diamond", "ring"])
    .default("circle"),
  density: z.number().min(0.05).max(1).default(1.0),
  particleCount: z.number().int().min(500).max(1500000).default(250000),
  depthIntensity: z.number().min(0).max(5).default(0.65),
  depthSmoothing: z.number().int().min(0).max(6).default(0),
  depthRange: z.number().min(0).max(10).default(2.0),
  interactionStrength: z.number().min(0).max(5).default(1.2),
  interactionRadius: z.number().min(0.2).max(5).default(1.2),
  damping: z.number().min(0.7).max(0.99).default(0.92),
  interactionMode: z
    .enum(["none", "attract", "repel", "magnetic", "vortex", "wave"])
    .default("repel"),
  quality: z.enum(["low", "medium", "high", "ultra", "auto"]).default("high"),
  presetApplyMode: PresetApplyModeSchema.default("keep-settings"),
});

export type Profile3DPreferences = z.infer<typeof Profile3DPreferencesSchema>;

export const Profile4DPreferencesSchema = z.object({
  pointSize: z.number().min(0.5).max(14).default(1.0),
  opacity: z.number().min(0.05).max(1).default(0.95),
  particleCount: z.number().int().min(200).max(50000).default(4000),
  projectionDistance: z.number().min(2.2).max(12).default(4.2),
  colorByW: z.boolean().default(true),
  showWireframe: z.boolean().default(true),
  autoRotate: z.boolean().default(true),
  presetApplyMode: PresetApplyModeSchema.default("keep-settings"),
});

export type Profile4DPreferences = z.infer<typeof Profile4DPreferencesSchema>;

export const UserPreferencesSchema = z.object({
  version: z.number().int().default(1),
  uiMode: z.enum(["simple", "advanced"]).default("simple"),
  preferences3d: Profile3DPreferencesSchema.default({}),
  preferences4d: Profile4DPreferencesSchema.default({}),
  completedLessons: z.array(z.string()).default([]),
});

export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

const PREFS_KEY = "pxl3d-user-preferences-v2";

export function createDefaultPreferences(): UserPreferences {
  return UserPreferencesSchema.parse({});
}

export function loadUserPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return createDefaultPreferences();
    const parsed = JSON.parse(raw) as unknown;
    return migrateUserPreferences(parsed);
  } catch {
    return createDefaultPreferences();
  }
}

export function migrateUserPreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== "object") return createDefaultPreferences();
  const obj = raw as Record<string, unknown>;
  // Safely parse with schema defaults for any missing fields from older versions
  return UserPreferencesSchema.parse({
    version: 1,
    uiMode: obj.uiMode === "advanced" ? "advanced" : "simple",
    preferences3d:
      obj.preferences3d && typeof obj.preferences3d === "object" ? obj.preferences3d : {},
    preferences4d:
      obj.preferences4d && typeof obj.preferences4d === "object" ? obj.preferences4d : {},
    completedLessons: Array.isArray(obj.completedLessons) ? obj.completedLessons : [],
  });
}

export function saveUserPreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors safely
  }
}
