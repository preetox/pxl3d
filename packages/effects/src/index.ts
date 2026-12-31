import { z } from "zod";

export const EffectTypeSchema = z.enum([
  "explosion",
  "assembly",
  "wave",
  "ripple",
  "vortex",
  "spiral",
  "turbulence",
  "noise",
  "magnetic",
  "gravity",
  "float",
  "scatter",
  "pulse",
  "dissolve",
  "colorShift",
  "depthDisplacement",
  "trails",
  "orbit",
]);

export type EffectType = z.infer<typeof EffectTypeSchema>;

export const EffectConfigSchema = z.object({
  id: z.string(),
  type: EffectTypeSchema,
  name: z.string(),
  enabled: z.boolean().default(false),
  intensity: z.number().min(0).max(4).default(0.5),
  speed: z.number().min(0).max(5).default(1.0),
  falloff: z.number().min(0.1).max(5).default(1.0),
  phaseOffset: z.number().default(0),
  repeat: z.boolean().default(true),
  reverse: z.boolean().default(false),
  seed: z.number().int().default(42),
});

export type EffectConfig = z.infer<typeof EffectConfigSchema>;

export interface EffectDescriptor {
  type: EffectType;
  name: string;
  description: string;
  category: "displacement" | "motion" | "color" | "physics";
  conflictsWith?: EffectType[];
  defaultIntensity: number;
  defaultSpeed: number;
}

export const EFFECT_CATALOG: EffectDescriptor[] = [
  { type: "explosion", name: "Explosion", description: "Radial outward blast from center", category: "displacement", conflictsWith: ["assembly"], defaultIntensity: 0.6, defaultSpeed: 1.0 },
  { type: "assembly", name: "Assembly", description: "Draws particles inward into formation", category: "displacement", conflictsWith: ["explosion"], defaultIntensity: 0.5, defaultSpeed: 1.0 },
  { type: "wave", name: "Wave", description: "Traveling sinusoidal surface waves", category: "motion", defaultIntensity: 0.35, defaultSpeed: 1.2 },
  { type: "ripple", name: "Ripple", description: "Concentric radial ripples from center", category: "motion", defaultIntensity: 0.3, defaultSpeed: 1.5 },
  { type: "vortex", name: "Vortex", description: "Swirling rotational field around Z axis", category: "physics", defaultIntensity: 0.4, defaultSpeed: 1.0 },
  { type: "spiral", name: "Spiral", description: "Helical radial twist displacement", category: "displacement", defaultIntensity: 0.35, defaultSpeed: 0.8 },
  { type: "turbulence", name: "Turbulence", description: "Multi-frequency organic curl drift", category: "physics", defaultIntensity: 0.25, defaultSpeed: 1.0 },
  { type: "noise", name: "Noise", description: "Per-particle harmonic noise offset", category: "displacement", defaultIntensity: 0.2, defaultSpeed: 1.0 },
  { type: "magnetic", name: "Magnetic", description: "Dipole attraction/repulsion field", category: "physics", defaultIntensity: 0.4, defaultSpeed: 1.0 },
  { type: "gravity", name: "Gravity", description: "Downward gravitational pull", category: "physics", defaultIntensity: 0.3, defaultSpeed: 1.0 },
  { type: "float", name: "Float", description: "Gentle ambient vertical levitation", category: "motion", defaultIntensity: 0.18, defaultSpeed: 0.7 },
  { type: "scatter", name: "Scatter", description: "Deterministic random 3D scatter", category: "displacement", defaultIntensity: 0.45, defaultSpeed: 0.5 },
  { type: "pulse", name: "Pulse", description: "Rhythmic breathing scale pulse", category: "motion", defaultIntensity: 0.25, defaultSpeed: 1.4 },
  { type: "dissolve", name: "Dissolve", description: "Progressive particle fade and lift", category: "color", defaultIntensity: 0.5, defaultSpeed: 0.8 },
  { type: "colorShift", name: "Color Shift", description: "Animated hue rotation across field", category: "color", defaultIntensity: 0.5, defaultSpeed: 0.6 },
  { type: "depthDisplacement", name: "Depth Push", description: "Dynamic Z-axis depth modulation", category: "displacement", defaultIntensity: 0.4, defaultSpeed: 1.0 },
  { type: "trails", name: "Trails", description: "Soft elongated motion streak boost", category: "color", defaultIntensity: 0.4, defaultSpeed: 1.0 },
  { type: "orbit", name: "Orbit", description: "Circular orbital drift per particle", category: "motion", defaultIntensity: 0.3, defaultSpeed: 0.9 },
];

export function createDefaultEffects(): EffectConfig[] {
  return EFFECT_CATALOG.map((desc) => ({
    id: `fx-${desc.type}`,
    type: desc.type,
    name: desc.name,
    enabled: desc.type === "float",
    intensity: desc.type === "float" ? 0.12 : desc.defaultIntensity,
    speed: desc.defaultSpeed,
    falloff: 1.0,
    phaseOffset: 0,
    repeat: true,
    reverse: false,
    seed: 42,
  }));
}

/**
 * Returns conflict warnings for currently enabled effects.
 */
export function detectEffectConflicts(effects: EffectConfig[]): string[] {
  const enabledTypes = new Set(effects.filter((e) => e.enabled).map((e) => e.type));
  const warnings: string[] = [];
  for (const desc of EFFECT_CATALOG) {
    if (!enabledTypes.has(desc.type) || !desc.conflictsWith) continue;
    for (const other of desc.conflictsWith) {
      if (enabledTypes.has(other) && desc.type < other) {
        warnings.push(`${desc.name} and ${EFFECT_CATALOG.find((d) => d.type === other)?.name ?? other} may cancel each other out.`);
      }
    }
  }
  return warnings;
}

export interface EffectUniformSummary {
  explosion: number;
  assembly: number;
  wave: number;
  waveSpeed: number;
  ripple: number;
  vortex: number;
  spiral: number;
  turbulence: number;
  noise: number;
  magnetic: number;
  gravity: number;
  floatAmp: number;
  scatter: number;
  pulse: number;
  dissolve: number;
  colorShift: number;
  depthDisplacement: number;
  trails: number;
  orbit: number;
}

/**
 * Compiles enabled effect stack into GPU shader uniforms in O(N_effects).
 */
export function compileEffectUniforms(effects: EffectConfig[]): EffectUniformSummary {
  const out: EffectUniformSummary = {
    explosion: 0,
    assembly: 0,
    wave: 0,
    waveSpeed: 1,
    ripple: 0,
    vortex: 0,
    spiral: 0,
    turbulence: 0,
    noise: 0,
    magnetic: 0,
    gravity: 0,
    floatAmp: 0,
    scatter: 0,
    pulse: 0,
    dissolve: 0,
    colorShift: 0,
    depthDisplacement: 0,
    trails: 0,
    orbit: 0,
  };

  for (const fx of effects) {
    if (!fx.enabled || fx.intensity <= 0) continue;
    const val = fx.reverse ? -fx.intensity : fx.intensity;
    switch (fx.type) {
      case "explosion": out.explosion += val; break;
      case "assembly": out.assembly += val; break;
      case "wave": out.wave += val; out.waveSpeed = fx.speed; break;
      case "ripple": out.ripple += val; break;
      case "vortex": out.vortex += val; break;
      case "spiral": out.spiral += val; break;
      case "turbulence": out.turbulence += val; break;
      case "noise": out.noise += val; break;
      case "magnetic": out.magnetic += val; break;
      case "gravity": out.gravity += val; break;
      case "float": out.floatAmp += val; break;
      case "scatter": out.scatter += val; break;
      case "pulse": out.pulse += val; break;
      case "dissolve": out.dissolve += val; break;
      case "colorShift": out.colorShift += val; break;
      case "depthDisplacement": out.depthDisplacement += val; break;
      case "trails": out.trails += val; break;
      case "orbit": out.orbit += val; break;
    }
  }
  return out;
}
