import { useState } from "react";
import {
  Camera,
  Download,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
  Waves,
  X,
} from "lucide-react";
import {
  IconColor,
  IconEffects,
  IconPhysics,
  IconPresets,
  IconShapes,
  IconUploadImage,
} from "./ui/icons";
import { EFFECT_CATALOG, detectEffectConflicts } from "@pxl3d/effects";
import { listGenerators } from "@pxl3d/engine";
import { exportPresetsToJson, importPresetsFromJson, type Preset } from "@pxl3d/presets";
import { ALL_BUILT_IN_PRESETS, useStudioStore, type InspectorTab } from "../stores/useStudioStore";
import { Section, SelectRow, SliderRow, ToggleRow } from "./Controls";
import { Button, IconButton, PanelHeader } from "./ui";

interface InspectorProps {
  onImportImage: () => void;
  onMorphToMode: (mode: string) => void;
  onUploadDepthMap: () => void;
  onClearDepthMap: () => void;
  onSetCameraView: (view: "front" | "side" | "top" | "isometric" | "reset") => void;
}

type SimplePresetCategory = "all" | "portraits" | "space" | "abstract" | "motion" | "experimental";

function getPresetCategory(p: Preset): Exclude<SimplePresetCategory, "all"> {
  if (p.category === "image") return "portraits";
  if (p.category === "motion") return "motion";
  if (["digital-galaxy", "particle-tunnel", "volumetric-sphere", "helix-structure"].includes(p.id)) {
    return "space";
  }
  if (["magnetic-field", "noise-field", "exploding-formation"].includes(p.id)) {
    return "experimental";
  }
  return "abstract";
}

function getPresetSwatch(p: Preset): string {
  const c1 = p.config.primaryColor || "#38bdf8";
  const c2 = p.config.secondaryColor || "#a855f7";
  const bg = p.config.backgroundColor || "#090b0f";
  return `radial-gradient(circle at 30% 35%, ${c1}cc 0%, ${c2}55 42%, ${bg} 85%)`;
}

const ADV_TABS: Array<{
  id: InspectorTab;
  label: string;
  icon: typeof Camera | typeof IconShapes;
}> = [
  { id: "generation", label: "Gen", icon: IconShapes },
  { id: "depth", label: "Depth", icon: Waves },
  { id: "appearance", label: "Look", icon: IconColor },
  { id: "physics", label: "Phys", icon: IconPhysics },
  { id: "effects", label: "FX", icon: IconEffects },
  { id: "presets", label: "Presets", icon: IconPresets },
  { id: "camera", label: "Cam", icon: Camera },
];

const SIMPLE_MOTION_OPTIONS = [
  { id: "none", label: "Still" },
  { id: "float", label: "Float" },
  { id: "wave", label: "Wave" },
  { id: "orbit", label: "Orbit" },
  { id: "pulse", label: "Pulse" },
] as const;

const BG_SWATCHES = ["#090b0f", "#03040a", "#0d1117", "#14101a", "#0a1414", "#18181b"];

export function Inspector({
  onImportImage,
  onMorphToMode,
  onUploadDepthMap,
  onClearDepthMap,
  onSetCameraView,
}: InspectorProps) {
  const uiMode = useStudioStore((s) => s.uiMode);
  const setUiMode = useStudioStore((s) => s.setUiMode);
  const setInspectorOpen = useStudioStore((s) => s.setInspectorOpen);
  const activeTab = useStudioStore((s) => s.activeTab);
  const setActiveTab = useStudioStore((s) => s.setActiveTab);
  const project = useStudioStore((s) => s.project);
  const patchGeneration = useStudioStore((s) => s.patchGeneration);
  const patchAppearance = useStudioStore((s) => s.patchAppearance);
  const patchPhysics = useStudioStore((s) => s.patchPhysics);
  const patchCamera = useStudioStore((s) => s.patchCamera);
  const setEffects = useStudioStore((s) => s.setEffects);
  const applyPreset = useStudioStore((s) => s.applyPreset);
  const presetApplyMode = useStudioStore((s) => s.presetApplyMode);
  const setPresetApplyMode = useStudioStore((s) => s.setPresetApplyMode);
  const customPresets = useStudioStore((s) => s.customPresets);
  const saveCustomPreset = useStudioStore((s) => s.saveCustomPreset);
  const deleteCustomPreset = useStudioStore((s) => s.deleteCustomPreset);
  const importCustomPresets = useStudioStore((s) => s.importCustomPresets);
  const showToast = useStudioStore((s) => s.showToast);

  const [newPresetName, setNewPresetName] = useState("");
  const [simpleCat, setSimpleCat] = useState<SimplePresetCategory>("all");
  const generators = listGenerators();
  const conflictWarnings = detectEffectConflicts(project.effects);

  const activeSimpleMotion =
    SIMPLE_MOTION_OPTIONS.find(
      (opt) => opt.id !== "none" && project.effects.some((f) => f.type === opt.id && f.enabled),
    )?.id ?? "none";

  const setSimpleMotion = (id: string) => {
    const motionIds = new Set(["float", "wave", "orbit", "pulse"]);
    const next = project.effects.map((fx) => {
      if (!motionIds.has(fx.type)) return fx;
      return {
        ...fx,
        enabled: fx.type === id,
        intensity: fx.type === id ? Math.max(0.2, fx.intensity) : fx.intensity,
      };
    });
    setEffects(next);
  };

  const filteredSimplePresets = ALL_BUILT_IN_PRESETS.filter(
    (p) => simpleCat === "all" || getPresetCategory(p) === simpleCat,
  );

  const handleExportPresets = () => {
    if (customPresets.length === 0) {
      showToast("No custom presets to export yet.", "info");
      return;
    }
    const blob = new Blob([exportPresetsToJson(customPresets)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pxl3d-presets.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPresets = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        const imported = importPresetsFromJson(text);
        importCustomPresets(imported);
        showToast(`Imported ${imported.length} preset(s).`, "success");
      } catch (e) {
        showToast(e instanceof Error ? e.message : "Failed to import presets.", "error");
      }
    };
    input.click();
  };

  // ==================== SIMPLE MODE (DEFAULT) ====================
  if (uiMode === "simple") {
    return (
      <aside className="fixed md:relative right-0 top-14 bottom-16 md:top-auto md:bottom-auto z-30 flex w-80 max-w-[92vw] shrink-0 flex-col border-l border-studio-border bg-studio-panel shadow-panel md:shadow-none">
        <PanelHeader
          title="Customize"
          subtitle="Adjust look and motion"
          action={
            <div className="md:hidden">
              <IconButton label="Close panel" size="sm" onClick={() => setInspectorOpen(false)}>
                <X className="h-[18px] w-[18px]" strokeWidth={1.85} />
              </IconButton>
            </div>
          }
        />

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Quick image upload CTA */}
          <Button variant="secondary" size="md" fullWidth onClick={onImportImage}>
            <IconUploadImage size={17} className="text-studio-accent" />
            Upload Your Image
          </Button>

          {/* Essential Sliders */}
          <Section
            title="Shape & Detail"
            onReset={() => {
              patchGeneration({ density: 1.0, depthIntensity: 0.65 });
              patchAppearance({ particleSize: 0.5 });
            }}
          >
            <SliderRow
              label="Detail level"
              value={project.generation.density}
              min={0.1}
              max={1}
              step={0.05}
              onChange={(v) => patchGeneration({ density: v })}
            />
            <SliderRow
              label="Dot size"
              value={project.appearance.particleSize}
              min={0.5}
              max={10}
              step={0.1}
              onChange={(v) => patchAppearance({ particleSize: v })}
            />
            <SliderRow
              label="3D depth"
              value={project.generation.depthIntensity}
              min={0}
              max={3}
              step={0.05}
              onChange={(v) => patchGeneration({ depthIntensity: v })}
            />
            <button
              type="button"
              onClick={() => {
                const modes = ["original", "dual", "depth", "rainbow", "heatmap"] as const;
                const palette = ["#43C7F4", "#A78BFA", "#34D399", "#F472B6", "#FBBF24", "#60A5FA"];
                const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)]!;
                patchAppearance({
                  colorMode: pick(modes),
                  primaryColor: pick(palette),
                  secondaryColor: pick(palette),
                  glow: Number((0.15 + Math.random() * 0.9).toFixed(2)),
                });
                showToast("Randomized color & glow!", "info");
              }}
              className="w-full rounded-lg border border-studio-border bg-studio-surface py-1.5 text-[12px] font-medium text-studio-secondary hover:border-studio-accent/50 hover:text-studio-text transition-colors"
            >
              Randomize Look
            </button>
          </Section>

          {/* Simple Colour */}
          <Section
            title="Color"
            onReset={() => patchAppearance({ colorMode: "original", glow: 0.35 })}
          >
            <SelectRow
              label="Color style"
              value={project.appearance.colorMode}
              options={[
                { value: "original", label: "Photo colors" },
                { value: "dual", label: "Two-tone gradient" },
                { value: "single", label: "Single color" },
                { value: "depth", label: "By 3D depth" },
                { value: "rainbow", label: "Rainbow" },
                { value: "grayscale", label: "Black & white" },
                { value: "heatmap", label: "Warm glow" },
              ]}
              onChange={(v) => patchAppearance({ colorMode: v })}
            />
            {project.appearance.colorMode !== "original" &&
              project.appearance.colorMode !== "grayscale" && (
                <div className="flex items-center gap-3 pt-1">
                  <label className="flex items-center gap-2 text-[11px] text-studio-muted">
                    <span>Main</span>
                    <input
                      type="color"
                      value={project.appearance.primaryColor}
                      onChange={(e) => patchAppearance({ primaryColor: e.target.value })}
                      className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-studio-muted">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={project.appearance.secondaryColor}
                      onChange={(e) => patchAppearance({ secondaryColor: e.target.value })}
                      className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent"
                    />
                  </label>
                </div>
              )}
          </Section>

          {/* Simple Movement & Interaction */}
          <Section title="Movement">
            <SelectRow
              label="When you hover"
              value={project.physics.interactionMode}
              options={[
                { value: "repel", label: "Push away" },
                { value: "attract", label: "Pull closer" },
                { value: "vortex", label: "Swirl" },
                { value: "wave", label: "Ripple" },
                { value: "none", label: "No reaction" },
              ]}
              onChange={(v) => patchPhysics({ interactionMode: v })}
            />
            <div className="space-y-1.5">
              <span className="text-[11px] text-studio-muted">Ambient motion</span>
              <div className="grid grid-cols-5 gap-1">
                {SIMPLE_MOTION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSimpleMotion(opt.id)}
                    className={`rounded border py-1 text-[10px] font-medium transition-colors ${
                      activeSimpleMotion === opt.id
                        ? "border-studio-accent bg-studio-accent/20 text-studio-accent"
                        : "border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          {/* Simple Background */}
          <Section title="Background">
            <div className="flex items-center gap-1.5">
              {BG_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() =>
                    patchAppearance({ backgroundColor: hex, transparentBackground: false })
                  }
                  style={{ backgroundColor: hex }}
                  className={`h-6 w-6 rounded-md border ${
                    project.appearance.backgroundColor === hex &&
                    !project.appearance.transparentBackground
                      ? "border-studio-accent ring-1 ring-studio-accent"
                      : "border-studio-border"
                  }`}
                />
              ))}
              <input
                type="color"
                aria-label="Custom background color"
                value={project.appearance.backgroundColor}
                onChange={(e) =>
                  patchAppearance({ backgroundColor: e.target.value, transparentBackground: false })
                }
                className="ml-auto h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent"
              />
            </div>
            <ToggleRow
              label="Transparent background"
              checked={project.appearance.transparentBackground}
              onChange={(v) => patchAppearance({ transparentBackground: v })}
            />
          </Section>

          {/* Visual Presets Browser */}
          <Section title="Presets">
            <ToggleRow
              label="Keep my dot size & detail"
              checked={presetApplyMode === "keep-settings"}
              onChange={(keep) => setPresetApplyMode(keep ? "keep-settings" : "use-defaults")}
            />
            <div className="flex flex-wrap gap-1">
              {(["all", "portraits", "space", "abstract", "motion", "experimental"] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSimpleCat(cat)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] capitalize transition-colors ${
                      simpleCat === cat
                        ? "border-studio-accent bg-studio-accent/20 text-studio-accent"
                        : "border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
                    }`}
                  >
                    {cat}
                  </button>
                ),
              )}
            </div>

            <div className="divide-y divide-studio-border/70 border-t border-b border-studio-border pt-1">
              {filteredSimplePresets.slice(0, 12).map((p) => {
                const active = project.activePresetId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-2.5 border-l-2 py-2 pl-2 pr-1 transition-colors ${
                      active
                        ? "border-studio-accent bg-studio-surface/50"
                        : "border-transparent hover:bg-studio-hover/40"
                    }`}
                  >
                    <div
                      className="h-8 w-10 shrink-0 border border-studio-border"
                      style={{ background: getPresetSwatch(p) }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-studio-text truncate">
                        {p.name}
                      </div>
                      <p className="text-[10px] text-studio-muted truncate">{p.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        applyPreset(p);
                        showToast(`Applied "${p.name}".`, "success");
                      }}
                      className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-studio-secondary hover:text-studio-accent transition-colors px-1.5 py-1"
                    >
                      Apply
                    </button>
                  </div>
                );
              })}
            </div>
          </Section>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => setUiMode("advanced")}
          >
            <SlidersHorizontal className="h-[18px] w-[18px] text-studio-secondary" strokeWidth={1.85} />
            Switch to Advanced Mode
          </Button>
        </div>
      </aside>
    );
  }

  // ==================== ADVANCED MODE ====================
  return (
    <aside className="fixed md:relative right-0 top-14 bottom-16 md:top-auto md:bottom-auto z-30 flex w-80 max-w-[92vw] shrink-0 flex-col border-l border-studio-border bg-studio-panel shadow-panel md:shadow-none">
      {/* Contextual Tabs */}
      <div className="grid grid-cols-7 border-b border-studio-border bg-studio-bg/70 p-1 gap-0.5">
        {ADV_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              title={t.label}
              className={`flex flex-col items-center justify-center gap-1 rounded-md py-2 text-[10px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 ${
                active
                  ? "bg-studio-surface text-studio-accent border border-studio-borderLight/80 shadow-control"
                  : "border border-transparent text-studio-muted hover:text-studio-text hover:bg-studio-hover/60"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2 : 1.8} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {activeTab === "generation" && (
          <>
            <Section title="Generator Mode">
              <div className="grid grid-cols-2 gap-1.5">
                {generators.map((g) => {
                  const selected = project.generation.mode === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => patchGeneration({ mode: g.id })}
                      title={g.description}
                      className={`rounded border px-2 py-1.5 text-left text-[11px] truncate transition-colors ${
                        selected
                          ? "border-studio-accent bg-studio-accent/15 text-studio-accent font-medium"
                          : "border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
                      }`}
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </Section>

            <Section title="Morph Formation">
              <p className="text-[10px] text-studio-muted">
                Smoothly transform your particles into another 3D shape.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {["image", "sphere", "galaxy", "helix", "spiral", "wave-surface"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onMorphToMode(m)}
                    className="rounded border border-studio-border bg-studio-surface px-2 py-1 text-[10px] text-studio-text hover:border-studio-accent hover:text-studio-accent transition-colors capitalize"
                  >
                    Morph → {m.replace("-", " ")}
                  </button>
                ))}
              </div>
            </Section>

            <Section
              title="Sampling & Detail"
              onReset={() =>
                patchGeneration({
                  particleCount: 24000,
                  density: 0.8,
                  sampleStep: 1,
                  alphaThreshold: 24,
                  scale: 4.0,
                  edgeAware: false,
                  seed: 42,
                })
              }
            >
              <SliderRow
                label="Max particles"
                value={project.generation.particleCount}
                min={10000}
                max={1000000}
                step={10000}
                onChange={(v) => patchGeneration({ particleCount: v })}
              />
              <SliderRow
                label="Detail level (density)"
                value={project.generation.density}
                min={0.05}
                max={1}
                step={0.05}
                onChange={(v) => patchGeneration({ density: v })}
              />
              <SliderRow
                label="Pixel spacing (step)"
                value={project.generation.sampleStep}
                min={1}
                max={8}
                step={1}
                suffix="px"
                onChange={(v) => patchGeneration({ sampleStep: v })}
              />
              <SliderRow
                label="Transparency cutoff"
                value={project.generation.alphaThreshold}
                min={0}
                max={240}
                step={4}
                onChange={(v) => patchGeneration({ alphaThreshold: v })}
              />
              <SliderRow
                label="Overall scale"
                value={project.generation.scale}
                min={1}
                max={7}
                step={0.1}
                onChange={(v) => patchGeneration({ scale: v })}
              />
              <SliderRow
                label="Pattern seed"
                value={project.generation.seed}
                min={1}
                max={999}
                step={1}
                onChange={(v) => patchGeneration({ seed: v })}
              />
              <ToggleRow
                label="Keep sharp edges"
                checked={project.generation.edgeAware}
                onChange={(v) => patchGeneration({ edgeAware: v })}
              />
            </Section>

            <Section title="Particle Arrangement">
              <SelectRow
                label="Arrangement"
                value={project.generation.volumeDistribution}
                options={[
                  { value: "gaussian", label: "Natural (Gaussian)" },
                  { value: "uniform", label: "Uniform" },
                  { value: "layered", label: "Clustered (Layered)" },
                ]}
                onChange={(v) => patchGeneration({ volumeDistribution: v })}
              />
              <SliderRow
                label="3D thickness"
                value={project.generation.volumeThickness}
                min={0}
                max={5}
                step={0.1}
                onChange={(v) => patchGeneration({ volumeThickness: v })}
              />
            </Section>
          </>
        )}

        {activeTab === "depth" && (
          <Section
            title="3D Depth Mapping"
            onReset={() =>
              patchGeneration({
                depthMethod: "luminance",
                depthIntensity: 0.65,
                depthInvert: false,
                depthSmoothing: 0,
                depthOffset: 0,
                depthRange: 2.0,
                depthExaggeration: 1.0,
                surfaceIrregularity: 0,
              })
            }
          >
            <p className="rounded border border-studio-border bg-studio-surface/70 p-2 text-[10px] leading-relaxed text-studio-muted">
              Depth is calculated procedurally from image brightness, edges, or a custom grayscale
              depth map — not AI-inferred photographic depth.
            </p>
            <SelectRow
              label="Depth source"
              value={project.generation.depthMethod}
              options={[
                { value: "luminance", label: "Brightness (Luminance)" },
                { value: "grayscale", label: "Grayscale average" },
                { value: "radial", label: "Radial center" },
                { value: "gradient", label: "Diagonal gradient" },
                { value: "noise", label: "Organic noise" },
                { value: "edge", label: "Edge relief" },
                { value: "depth-map", label: "Custom depth map" },
              ]}
              onChange={(v) => patchGeneration({ depthMethod: v })}
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={onUploadDepthMap}
                className="flex-1 rounded border border-studio-border bg-studio-surface px-2 py-1.5 text-[11px] text-studio-text hover:border-studio-accent transition-colors"
              >
                Upload Depth Map
              </button>
              <button
                type="button"
                onClick={onClearDepthMap}
                className="rounded border border-studio-border bg-studio-surface px-2 py-1.5 text-[11px] text-studio-muted hover:text-studio-text"
              >
                Clear
              </button>
            </div>
            <SliderRow
              label="3D depth"
              value={project.generation.depthIntensity}
              min={0}
              max={4}
              step={0.05}
              onChange={(v) => patchGeneration({ depthIntensity: v })}
            />
            <SliderRow
              label="Depth range"
              value={project.generation.depthRange}
              min={0}
              max={6}
              step={0.1}
              onChange={(v) => patchGeneration({ depthRange: v })}
            />
            <SliderRow
              label="Depth offset"
              value={project.generation.depthOffset}
              min={-3}
              max={3}
              step={0.05}
              onChange={(v) => patchGeneration({ depthOffset: v })}
            />
            <SliderRow
              label="Depth contrast"
              value={project.generation.depthExaggeration}
              min={0.2}
              max={3}
              step={0.05}
              onChange={(v) => patchGeneration({ depthExaggeration: v })}
            />
            <SliderRow
              label="Smoothing passes"
              value={project.generation.depthSmoothing}
              min={0}
              max={5}
              step={1}
              onChange={(v) => patchGeneration({ depthSmoothing: v })}
            />
            <SliderRow
              label="Surface roughness"
              value={project.generation.surfaceIrregularity}
              min={0}
              max={2}
              step={0.05}
              onChange={(v) => patchGeneration({ surfaceIrregularity: v })}
            />
            <ToggleRow
              label="Flip front and back"
              checked={project.generation.depthInvert}
              onChange={(v) => patchGeneration({ depthInvert: v })}
            />
          </Section>
        )}

        {activeTab === "appearance" && (
          <>
            <Section
              title="Particle Shape & Size"
              onReset={() =>
                patchAppearance({
                  particleShape: "soft-circle",
                  particleSize: 2.8,
                  sizeRandomness: 0.25,
                  opacity: 0.95,
                  depthFade: 0.25,
                })
              }
            >
              <SelectRow
                label="Shape"
                value={project.appearance.particleShape}
                options={[
                  { value: "soft-circle", label: "Soft Circle" },
                  { value: "circle", label: "Circle" },
                  { value: "square", label: "Square" },
                  { value: "pixel", label: "Pixel" },
                  { value: "diamond", label: "Diamond" },
                  { value: "cross", label: "Cross" },
                  { value: "ring", label: "Ring" },
                ]}
                onChange={(v) => patchAppearance({ particleShape: v })}
              />
              <SliderRow
                label="Dot size"
                value={project.appearance.particleSize}
                min={0.5}
                max={14}
                step={0.1}
                onChange={(v) => patchAppearance({ particleSize: v })}
              />
              <SliderRow
                label="Size variety"
                value={project.appearance.sizeRandomness}
                min={0}
                max={1}
                step={0.02}
                onChange={(v) => patchAppearance({ sizeRandomness: v })}
              />
              <SliderRow
                label="Opacity"
                value={project.appearance.opacity}
                min={0.05}
                max={1}
                step={0.02}
                onChange={(v) => patchAppearance({ opacity: v })}
              />
              <SliderRow
                label="Distance fade"
                value={project.appearance.depthFade}
                min={0}
                max={2}
                step={0.05}
                onChange={(v) => patchAppearance({ depthFade: v })}
              />
            </Section>

            <Section
              title="Color & Glow"
              onReset={() =>
                patchAppearance({
                  colorMode: "original",
                  brightness: 1.1,
                  contrast: 1.0,
                  saturation: 1.0,
                  glow: 0.35,
                  colorRandomness: 0.05,
                  blendMode: "normal",
                })
              }
            >
              <SelectRow
                label="Color style"
                value={project.appearance.colorMode}
                options={[
                  { value: "original", label: "Photo colors" },
                  { value: "monochrome", label: "Tinted mono" },
                  { value: "grayscale", label: "Black & white" },
                  { value: "single", label: "Single color" },
                  { value: "dual", label: "Two-tone gradient" },
                  { value: "depth", label: "By 3D depth" },
                  { value: "rainbow", label: "Rainbow" },
                  { value: "heatmap", label: "Warm glow" },
                ]}
                onChange={(v) => patchAppearance({ colorMode: v })}
              />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[11px] text-studio-muted">
                  <span>Main</span>
                  <input
                    type="color"
                    value={project.appearance.primaryColor}
                    onChange={(e) => patchAppearance({ primaryColor: e.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent"
                  />
                </label>
                <label className="flex items-center gap-2 text-[11px] text-studio-muted">
                  <span>Accent</span>
                  <input
                    type="color"
                    value={project.appearance.secondaryColor}
                    onChange={(e) => patchAppearance({ secondaryColor: e.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent"
                  />
                </label>
              </div>
              <SelectRow
                label="Light blending"
                value={project.appearance.blendMode}
                options={[
                  { value: "normal", label: "Standard" },
                  { value: "additive", label: "Light glow (Additive)" },
                ]}
                onChange={(v) => patchAppearance({ blendMode: v })}
              />
              <SliderRow
                label="Brightness"
                value={project.appearance.brightness}
                min={0.2}
                max={2.5}
                step={0.05}
                onChange={(v) => patchAppearance({ brightness: v })}
              />
              <SliderRow
                label="Contrast"
                value={project.appearance.contrast}
                min={0.4}
                max={2.2}
                step={0.05}
                onChange={(v) => patchAppearance({ contrast: v })}
              />
              <SliderRow
                label="Saturation"
                value={project.appearance.saturation}
                min={0}
                max={2}
                step={0.05}
                onChange={(v) => patchAppearance({ saturation: v })}
              />
              <SliderRow
                label="Glow strength"
                value={project.appearance.glow}
                min={0}
                max={2.5}
                step={0.05}
                onChange={(v) => patchAppearance({ glow: v })}
              />
              <SliderRow
                label="Color variety"
                value={project.appearance.colorRandomness}
                min={0}
                max={1}
                step={0.02}
                onChange={(v) => patchAppearance({ colorRandomness: v })}
              />
            </Section>

            <Section title="Background">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-studio-muted">Backdrop color</span>
                <input
                  type="color"
                  value={project.appearance.backgroundColor}
                  onChange={(e) => patchAppearance({ backgroundColor: e.target.value })}
                  className="h-6 w-10 cursor-pointer rounded border border-studio-border bg-transparent"
                />
              </div>
              <ToggleRow
                label="Transparent background"
                checked={project.appearance.transparentBackground}
                onChange={(v) => patchAppearance({ transparentBackground: v })}
              />
            </Section>
          </>
        )}

        {activeTab === "physics" && (
          <Section
            title="Interaction & Forces"
            onReset={() =>
              patchPhysics({
                interactionMode: "repel",
                interactionStrength: 1.2,
                interactionRadius: 1.2,
                damping: 0.92,
                springStrength: 0.08,
                maxDisplacement: 4.0,
              })
            }
          >
            <SelectRow
              label="Cursor reaction"
              value={project.physics.interactionMode}
              options={[
                { value: "repel", label: "Push away" },
                { value: "attract", label: "Pull closer" },
                { value: "magnetic", label: "Magnetic" },
                { value: "vortex", label: "Swirl (Vortex)" },
                { value: "wave", label: "Ripple wave" },
                { value: "none", label: "Disabled" },
              ]}
              onChange={(v) => patchPhysics({ interactionMode: v })}
            />
            <SliderRow
              label="Reaction strength"
              value={project.physics.interactionStrength}
              min={0}
              max={4}
              step={0.05}
              onChange={(v) => patchPhysics({ interactionStrength: v })}
            />
            <SliderRow
              label="Cursor reach (radius)"
              value={project.physics.interactionRadius}
              min={0.3}
              max={4}
              step={0.05}
              onChange={(v) => patchPhysics({ interactionRadius: v })}
            />
            <SliderRow
              label="Movement smoothness"
              value={project.physics.damping}
              min={0.75}
              max={0.98}
              step={0.01}
              onChange={(v) => patchPhysics({ damping: v })}
            />
            <SliderRow
              label="Snap-back strength"
              value={project.physics.springStrength}
              min={0.01}
              max={0.3}
              step={0.01}
              onChange={(v) => patchPhysics({ springStrength: v })}
            />
            <SliderRow
              label="Max travel distance"
              value={project.physics.maxDisplacement}
              min={0.5}
              max={10}
              step={0.25}
              onChange={(v) => patchPhysics({ maxDisplacement: v })}
            />
          </Section>
        )}

        {activeTab === "effects" && (
          <div className="space-y-2.5">
            {conflictWarnings.length > 0 && (
              <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[10px] text-amber-200">
                {conflictWarnings.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </div>
            )}
            {project.effects.map((fx, idx) => {
              const desc = EFFECT_CATALOG.find((c) => c.type === fx.type);
              return (
                <div
                  key={fx.id}
                  className={`rounded border p-2.5 space-y-2 transition-colors ${
                    fx.enabled
                      ? "border-studio-accent/50 bg-studio-accent/5"
                      : "border-studio-border bg-studio-surface/50"
                  }`}
                >
                  <ToggleRow
                    label={fx.name}
                    checked={fx.enabled}
                    onChange={(enabled) => {
                      const next = [...project.effects];
                      next[idx] = { ...fx, enabled };
                      setEffects(next);
                    }}
                  />
                  {desc && (
                    <p className="text-[10px] text-studio-muted/80 leading-tight">
                      {desc.description}
                    </p>
                  )}
                  {fx.enabled && (
                    <div className="space-y-2 pt-1">
                      <SliderRow
                        label="Strength"
                        value={fx.intensity}
                        min={0}
                        max={2.5}
                        step={0.02}
                        onChange={(intensity) => {
                          const next = [...project.effects];
                          next[idx] = { ...fx, intensity };
                          setEffects(next);
                        }}
                      />
                      <SliderRow
                        label="Speed"
                        value={fx.speed}
                        min={0.1}
                        max={4}
                        step={0.1}
                        onChange={(speed) => {
                          const next = [...project.effects];
                          next[idx] = { ...fx, speed };
                          setEffects(next);
                        }}
                      />
                      <ToggleRow
                        label="Reverse direction"
                        checked={fx.reverse}
                        onChange={(reverse) => {
                          const next = [...project.effects];
                          next[idx] = { ...fx, reverse };
                          setEffects(next);
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "presets" && (
          <div className="space-y-4">
            <Section title="Save Custom Preset">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Preset name..."
                  className="h-7 flex-1 rounded border border-studio-border bg-studio-surface px-2 text-[11px] text-studio-text outline-none focus:border-studio-accent"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveCustomPreset(newPresetName || "My Preset");
                    setNewPresetName("");
                    showToast("Custom preset saved.", "success");
                  }}
                  className="flex h-7 items-center gap-1 rounded bg-studio-accent px-2 text-[11px] font-semibold text-studio-bg hover:bg-studio-accentHover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleExportPresets}
                  className="flex flex-1 items-center justify-center gap-1 rounded border border-studio-border bg-studio-surface py-1 text-[10px] text-studio-muted hover:text-studio-text"
                >
                  <Download className="h-3 w-3" /> Export JSON
                </button>
                <button
                  type="button"
                  onClick={handleImportPresets}
                  className="flex flex-1 items-center justify-center gap-1 rounded border border-studio-border bg-studio-surface py-1 text-[10px] text-studio-muted hover:text-studio-text"
                >
                  <Upload className="h-3 w-3" /> Import JSON
                </button>
              </div>
            </Section>

            {customPresets.length > 0 && (
              <Section title="Custom Presets">
                <div className="space-y-1.5">
                  {customPresets.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-1 rounded border border-studio-border bg-studio-surface p-2"
                    >
                      <button
                        type="button"
                        onClick={() => applyPreset(p)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-[11px] font-medium text-studio-text truncate">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-studio-muted truncate">{p.config.mode}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomPreset(p.id)}
                        aria-label={`Delete ${p.name}`}
                        className="p-1 text-studio-muted hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            <Section title="All Built-In Presets">
              <div className="space-y-1.5">
                {ALL_BUILT_IN_PRESETS.map((p) => {
                  const active = project.activePresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`flex w-full items-center gap-2 rounded border p-2 text-left transition-colors ${
                        active
                          ? "border-studio-accent bg-studio-accent/10"
                          : "border-studio-border bg-studio-surface/70 hover:border-studio-muted/50"
                      }`}
                    >
                      <div
                        className="h-8 w-10 shrink-0 rounded border border-studio-border/80"
                        style={{ background: getPresetSwatch(p) }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-studio-text truncate">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-studio-muted truncate">{p.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Section>
          </div>
        )}

        {activeTab === "camera" && (
          <Section title="Camera Controls">
            <SelectRow
              label="Lens type"
              value={project.camera.type}
              options={[
                { value: "perspective", label: "3D Perspective" },
                { value: "orthographic", label: "Flat (Orthographic)" },
              ]}
              onChange={(v) => patchCamera({ type: v })}
            />
            {project.camera.type === "perspective" && (
              <SliderRow
                label="Field of view"
                value={project.camera.fov}
                min={20}
                max={100}
                step={1}
                suffix="°"
                onChange={(v) => patchCamera({ fov: v })}
              />
            )}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {(["front", "side", "top", "isometric", "reset"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => onSetCameraView(view)}
                  className="rounded border border-studio-border bg-studio-surface py-1.5 text-[10px] capitalize text-studio-text hover:border-studio-accent hover:text-studio-accent"
                >
                  {view}
                </button>
              ))}
            </div>
          </Section>
        )}
      </div>
    </aside>
  );
}
