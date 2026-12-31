import { create } from "zustand";
import type { EngineStats, AudioMetrics, QualityTier } from "@pxl3d/engine";
import { BUILT_IN_PRESETS, type Preset } from "@pxl3d/presets";
import { createNewProject, type ProjectData } from "@pxl3d/project-format";
import {
  loadUserPreferences,
  saveUserPreferences,
  type PresetApplyMode,
  type UserPreferences,
} from "./preferences";

export type InspectorTab =
  | "generation"
  | "depth"
  | "appearance"
  | "physics"
  | "effects"
  | "camera"
  | "presets";

export type NavSection = "home" | "create" | "animate" | "export" | "studio4d" | "learn4d";
export type UiMode = "simple" | "advanced";

export type ActiveDialog = null | "export" | "library" | "audio" | "shortcuts";

export interface ToastMessage {
  id: string;
  text: string;
  tone: "info" | "success" | "error";
}

interface StudioState {
  project: ProjectData;
  history: ProjectData[];
  future: ProjectData[];
  navSection: NavSection;
  uiMode: UiMode;
  preferences: UserPreferences;
  presetApplyMode: PresetApplyMode;
  activeTab: InspectorTab;
  activeDialog: ActiveDialog;
  timelineOpen: boolean;
  inspectorOpen: boolean;
  simulationPlaying: boolean;
  timelinePlaying: boolean;
  timelineTime: number;
  showGrid: boolean;
  showAxes: boolean;
  quality: QualityTier;
  saveStatus: "saved" | "saving" | "unsaved";
  stats: EngineStats;
  audioMetrics: AudioMetrics;
  audioActive: boolean;
  customPresets: Preset[];
  sourceImageBlob: Blob | null;
  toast: ToastMessage | null;

  setProject: (project: ProjectData, pushHistory?: boolean) => void;
  patchGeneration: (partial: Partial<ProjectData["generation"]>) => void;
  patchAppearance: (partial: Partial<ProjectData["appearance"]>) => void;
  patchPhysics: (partial: Partial<ProjectData["physics"]>) => void;
  patchCamera: (partial: Partial<ProjectData["camera"]>) => void;
  setEffects: (effects: ProjectData["effects"]) => void;
  setTimeline: (timeline: ProjectData["timeline"]) => void;
  renameProject: (name: string) => void;
  applyPreset: (preset: Preset, overrideMode?: PresetApplyMode) => void;
  setPresetApplyMode: (mode: PresetApplyMode) => void;
  markLessonComplete: (lessonId: string) => void;
  saveCustomPreset: (name: string, description?: string) => void;
  deleteCustomPreset: (id: string) => void;
  importCustomPresets: (presets: Preset[]) => void;

  undo: () => void;
  redo: () => void;
  setNavSection: (section: NavSection) => void;
  setUiMode: (mode: UiMode) => void;
  setActiveTab: (tab: InspectorTab) => void;
  setActiveDialog: (dialog: ActiveDialog) => void;
  setTimelineOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  setSimulationPlaying: (playing: boolean) => void;
  setTimelinePlaying: (playing: boolean) => void;
  setTimelineTime: (time: number) => void;
  setShowGrid: (show: boolean) => void;
  setShowAxes: (show: boolean) => void;
  setQuality: (q: QualityTier) => void;
  setSaveStatus: (s: "saved" | "saving" | "unsaved") => void;
  setStats: (stats: EngineStats) => void;
  setAudioMetrics: (m: AudioMetrics) => void;
  setAudioActive: (active: boolean) => void;
  setSourceImageBlob: (blob: Blob | null) => void;
  showToast: (text: string, tone?: "info" | "success" | "error") => void;
  clearToast: () => void;
}

const CUSTOM_PRESETS_KEY = "pxl3d-custom-presets-v1";

function loadCustomPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    return raw ? (JSON.parse(raw) as Preset[]) : [];
  } catch {
    return [];
  }
}

function persistCustomPresets(presets: Preset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore quota issues
  }
}

const initialPrefs = loadUserPreferences();

function buildInitialProject(): ProjectData {
  const p = createNewProject("Luminous Emblem");
  p.appearance.particleSize = initialPrefs.preferences3d.particleSize;
  p.appearance.opacity = initialPrefs.preferences3d.opacity;
  p.appearance.brightness = initialPrefs.preferences3d.brightness;
  p.appearance.glow = initialPrefs.preferences3d.glow;
  p.appearance.particleShape = initialPrefs.preferences3d.particleShape;
  p.generation.density = initialPrefs.preferences3d.density;
  p.generation.particleCount = initialPrefs.preferences3d.particleCount;
  p.generation.depthIntensity = initialPrefs.preferences3d.depthIntensity;
  p.generation.depthSmoothing = initialPrefs.preferences3d.depthSmoothing;
  p.generation.depthRange = initialPrefs.preferences3d.depthRange;
  p.physics.interactionMode = initialPrefs.preferences3d.interactionMode;
  p.physics.interactionStrength = initialPrefs.preferences3d.interactionStrength;
  p.physics.interactionRadius = initialPrefs.preferences3d.interactionRadius;
  p.physics.damping = initialPrefs.preferences3d.damping;
  return p;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  project: buildInitialProject(),
  history: [],
  future: [],
  navSection: "home",
  uiMode: initialPrefs.uiMode,
  preferences: initialPrefs,
  presetApplyMode: initialPrefs.preferences3d.presetApplyMode,
  activeTab: "presets",
  activeDialog: null,
  timelineOpen: false,
  inspectorOpen: false,
  simulationPlaying: true,
  timelinePlaying: false,
  timelineTime: 0,
  showGrid: false,
  showAxes: false,
  quality: "high",
  saveStatus: "saved",
  stats: {
    fps: 60,
    frameTimeMs: 16.6,
    particleCount: 0,
    pixelRatio: 1,
    quality: "high",
    drawCalls: 1,
    webglVersion: 2,
    contextLost: false,
  },
  audioMetrics: { bass: 0, mid: 0, treble: 0, amplitude: 0, active: false },
  audioActive: false,
  customPresets: loadCustomPresets(),
  sourceImageBlob: null,
  toast: null,

  setProject: (project, pushHistory = false) =>
    set((s) => ({
      project: structuredClone(project),
      history: pushHistory ? [...s.history.slice(-24), structuredClone(s.project)] : s.history,
      future: pushHistory ? [] : s.future,
      saveStatus: "unsaved",
    })),

  patchGeneration: (partial) =>
    set((s) => {
      const nextPrefs: UserPreferences = {
        ...s.preferences,
        preferences3d: {
          ...s.preferences.preferences3d,
          density: partial.density ?? s.preferences.preferences3d.density,
          particleCount: partial.particleCount ?? s.preferences.preferences3d.particleCount,
          depthIntensity: partial.depthIntensity ?? s.preferences.preferences3d.depthIntensity,
          depthSmoothing: partial.depthSmoothing ?? s.preferences.preferences3d.depthSmoothing,
          depthRange: partial.depthRange ?? s.preferences.preferences3d.depthRange,
        },
      };
      saveUserPreferences(nextPrefs);
      return {
        history: [...s.history.slice(-24), structuredClone(s.project)],
        future: [],
        preferences: nextPrefs,
        project: { ...s.project, generation: { ...s.project.generation, ...partial } },
        saveStatus: "unsaved",
      };
    }),

  patchAppearance: (partial) =>
    set((s) => {
      const nextPrefs: UserPreferences = {
        ...s.preferences,
        preferences3d: {
          ...s.preferences.preferences3d,
          particleSize: partial.particleSize ?? s.preferences.preferences3d.particleSize,
          opacity: partial.opacity ?? s.preferences.preferences3d.opacity,
          brightness: partial.brightness ?? s.preferences.preferences3d.brightness,
          glow: partial.glow ?? s.preferences.preferences3d.glow,
          particleShape: partial.particleShape ?? s.preferences.preferences3d.particleShape,
        },
      };
      saveUserPreferences(nextPrefs);
      return {
        history: [...s.history.slice(-24), structuredClone(s.project)],
        future: [],
        preferences: nextPrefs,
        project: { ...s.project, appearance: { ...s.project.appearance, ...partial } },
        saveStatus: "unsaved",
      };
    }),

  patchPhysics: (partial) =>
    set((s) => ({
      history: [...s.history.slice(-24), structuredClone(s.project)],
      future: [],
      project: { ...s.project, physics: { ...s.project.physics, ...partial } },
      saveStatus: "unsaved",
    })),

  patchCamera: (partial) =>
    set((s) => ({
      project: { ...s.project, camera: { ...s.project.camera, ...partial } },
      saveStatus: "unsaved",
    })),

  setEffects: (effects) =>
    set((s) => ({
      history: [...s.history.slice(-24), structuredClone(s.project)],
      future: [],
      project: { ...s.project, effects: structuredClone(effects) },
      saveStatus: "unsaved",
    })),

  setTimeline: (timeline) =>
    set((s) => ({
      project: { ...s.project, timeline: structuredClone(timeline) },
      saveStatus: "unsaved",
    })),

  renameProject: (name) =>
    set((s) => ({
      project: { ...s.project, name: name.trim() || "Untitled Particle Scene" },
      saveStatus: "unsaved",
    })),

  setPresetApplyMode: (presetApplyMode) =>
    set((s) => {
      const nextPrefs: UserPreferences = {
        ...s.preferences,
        preferences3d: { ...s.preferences.preferences3d, presetApplyMode },
      };
      saveUserPreferences(nextPrefs);
      return { presetApplyMode, preferences: nextPrefs };
    }),

  markLessonComplete: (lessonId) =>
    set((s) => {
      if (s.preferences.completedLessons.includes(lessonId)) return s;
      const nextPrefs: UserPreferences = {
        ...s.preferences,
        completedLessons: [...s.preferences.completedLessons, lessonId],
      };
      saveUserPreferences(nextPrefs);
      return { preferences: nextPrefs };
    }),

  applyPreset: (preset, overrideMode) => {
    const s = get();
    const cfg = preset.config;
    const mode = overrideMode ?? s.presetApplyMode;
    const keepSettings = mode === "keep-settings";

    const nextEffects = s.project.effects.map((fx) => {
      const override = cfg.effects?.[fx.type];
      if (!override) return { ...fx, enabled: false };
      return {
        ...fx,
        enabled: override.enabled,
        intensity: override.intensity,
        speed: override.speed ?? fx.speed,
      };
    });

    const next: ProjectData = {
      ...s.project,
      activePresetId: preset.id,
      generation: {
        ...s.project.generation,
        mode: cfg.mode,
        density: keepSettings ? s.project.generation.density : (cfg.density ?? s.project.generation.density),
        depthIntensity: keepSettings
          ? s.project.generation.depthIntensity
          : (cfg.depthIntensity ?? s.project.generation.depthIntensity),
        depthMethod: (cfg.depthMethod as ProjectData["generation"]["depthMethod"]) ?? s.project.generation.depthMethod,
        volumeThickness: cfg.volumeThickness ?? s.project.generation.volumeThickness,
      },
      appearance: {
        ...s.project.appearance,
        particleSize: keepSettings
          ? s.project.appearance.particleSize
          : (cfg.particleSize ?? s.project.appearance.particleSize),
        opacity: keepSettings
          ? s.project.appearance.opacity
          : (cfg.opacity ?? s.project.appearance.opacity),
        particleShape: keepSettings
          ? s.project.appearance.particleShape
          : ((cfg.particleShape as ProjectData["appearance"]["particleShape"]) ??
            s.project.appearance.particleShape),
        colorMode: (cfg.colorMode as ProjectData["appearance"]["colorMode"]) ?? s.project.appearance.colorMode,
        primaryColor: cfg.primaryColor ?? s.project.appearance.primaryColor,
        secondaryColor: cfg.secondaryColor ?? s.project.appearance.secondaryColor,
        brightness: keepSettings
          ? s.project.appearance.brightness
          : (cfg.brightness ?? s.project.appearance.brightness),
        glow: keepSettings ? s.project.appearance.glow : (cfg.glow ?? s.project.appearance.glow),
        blendMode: cfg.blendMode ?? s.project.appearance.blendMode,
        backgroundColor: cfg.backgroundColor ?? s.project.appearance.backgroundColor,
      },
      effects: nextEffects,
    };

    set({
      history: [...s.history.slice(-24), structuredClone(s.project)],
      future: [],
      project: next,
      saveStatus: "unsaved",
    });
  },

  saveCustomPreset: (name, description = "Custom user preset") => {
    const p = get().project;
    const fxMap: Record<string, { enabled: boolean; intensity: number; speed?: number }> = {};
    for (const fx of p.effects) {
      if (fx.enabled) {
        fxMap[fx.type] = { enabled: true, intensity: fx.intensity, speed: fx.speed };
      }
    }
    const preset: Preset = {
      id: `custom_${Date.now().toString(36)}`,
      version: 1,
      name: name.trim() || "Custom Preset",
      category: "custom",
      description,
      builtIn: false,
      config: {
        mode: p.generation.mode,
        particleSize: p.appearance.particleSize,
        opacity: p.appearance.opacity,
        density: p.generation.density,
        depthIntensity: p.generation.depthIntensity,
        depthMethod: p.generation.depthMethod,
        volumeThickness: p.generation.volumeThickness,
        particleShape: p.appearance.particleShape,
        colorMode: p.appearance.colorMode,
        primaryColor: p.appearance.primaryColor,
        secondaryColor: p.appearance.secondaryColor,
        brightness: p.appearance.brightness,
        glow: p.appearance.glow,
        blendMode: p.appearance.blendMode,
        backgroundColor: p.appearance.backgroundColor,
        effects: fxMap,
      },
    };
    const next = [preset, ...get().customPresets];
    persistCustomPresets(next);
    set({ customPresets: next });
  },

  deleteCustomPreset: (id) => {
    const next = get().customPresets.filter((p) => p.id !== id);
    persistCustomPresets(next);
    set({ customPresets: next });
  },

  importCustomPresets: (presets) => {
    const next = [...presets, ...get().customPresets];
    persistCustomPresets(next);
    set({ customPresets: next });
  },

  undo: () =>
    set((s) => {
      if (s.history.length === 0) return s;
      const prev = s.history[s.history.length - 1]!;
      return {
        project: prev,
        history: s.history.slice(0, -1),
        future: [structuredClone(s.project), ...s.future.slice(0, 24)],
        saveStatus: "unsaved",
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s;
      const next = s.future[0]!;
      return {
        project: next,
        history: [...s.history.slice(-24), structuredClone(s.project)],
        future: s.future.slice(1),
        saveStatus: "unsaved",
      };
    }),

  setNavSection: (navSection) => {
    if (navSection === "home") {
      set({ navSection, activeDialog: null, inspectorOpen: false, timelineOpen: false });
    } else if (navSection === "create") {
      set({ navSection, activeDialog: null, inspectorOpen: true });
    } else if (navSection === "animate") {
      set({ navSection, activeDialog: null, timelineOpen: true, inspectorOpen: false });
    } else if (navSection === "export") {
      set({ navSection, activeDialog: "export" });
    } else if (navSection === "studio4d" || navSection === "learn4d") {
      set({ navSection, activeDialog: null, inspectorOpen: false, timelineOpen: false });
    }
  },
  setUiMode: (uiMode) =>
    set((s) => {
      const nextPrefs = { ...s.preferences, uiMode };
      saveUserPreferences(nextPrefs);
      return { uiMode, preferences: nextPrefs };
    }),
  setActiveTab: (activeTab) => set({ activeTab, inspectorOpen: true, navSection: "create" }),
  setActiveDialog: (activeDialog) => set({ activeDialog }),
  setTimelineOpen: (timelineOpen) => set({ timelineOpen }),
  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
  setSimulationPlaying: (simulationPlaying) => set({ simulationPlaying }),
  setTimelinePlaying: (timelinePlaying) => set({ timelinePlaying }),
  setTimelineTime: (timelineTime) => set({ timelineTime }),
  setShowGrid: (showGrid) => set({ showGrid }),
  setShowAxes: (showAxes) => set({ showAxes }),
  setQuality: (quality) => set({ quality }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setStats: (stats) => set({ stats }),
  setAudioMetrics: (audioMetrics) => set({ audioMetrics }),
  setAudioActive: (audioActive) => set({ audioActive }),
  setSourceImageBlob: (sourceImageBlob) => set({ sourceImageBlob }),
  showToast: (text, tone = "info") => {
    const id = String(Date.now());
    set({ toast: { id, text, tone } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3200);
  },
  clearToast: () => set({ toast: null }),
}));

export const ALL_BUILT_IN_PRESETS = BUILT_IN_PRESETS;
