import { useEffect, useRef, useState } from "react";
import {
  IconCheck,
  IconDownload,
  IconLearn4D,
  IconNext,
  IconPause,
  IconPlay,
  IconPrev,
  IconReset,
  IconSlice,
  IconUpload,
} from "./ui/icons";
import { downloadBlob } from "@pxl3d/engine";
import {
  createDefault4DState,
  PXL4DEngine,
  type Engine4DState,
  type Engine4DStats,
} from "@pxl3d/engine-4d";
import {
  ALL_ROTATION_PLANES,
  listGeometries4D,
  type ProjectionMode4D,
  type RotationPlane,
} from "@pxl3d/math-4d";
import {
  createNew4DProject,
  packProject4DArchive,
  unpackProject4DArchive,
} from "@pxl3d/project-format";
import { useStudioStore } from "../stores/useStudioStore";
import { Section, SelectRow, SliderRow, ToggleRow } from "./Controls";
import { Button, PanelHeader, SegmentedControl, ToolbarButton } from "./ui";

interface LessonDef {
  id: string;
  title: string;
  subtitle: string;
  body: string;
  tryLabel: string;
  preset: Partial<Engine4DState>;
}

const LEARN_4D_LESSONS: LessonDef[] = [
  {
    id: "dimensions",
    title: "1. What is a dimension?",
    subtitle: "0D → 1D → 2D → 3D → 4D",
    body: "Each new dimension adds an independent direction perpendicular to all previous ones. Drag a point into a line (1D), a line into a square (2D), a square into a cube (3D), and a cube along W into a tesseract (4D).",
    tryLabel: "Show Tesseract",
    preset: {
      geometryId: "tesseract",
      projection: "perspective",
      autoRotate: true,
      sliceEnabled: false,
      colorByW: true,
    },
  },
  {
    id: "xyzw",
    title: "2. Understanding XYZW",
    subtitle: "W is a spatial direction, not time",
    body: "In PXL4D, every point has four space coordinates (x, y, z, w). We tint points by W — cyan on one side of the 4th axis, violet on the other — so you can literally see where each part sits along W.",
    tryLabel: "Highlight W-Depth",
    preset: {
      geometryId: "tesseract",
      colorByW: true,
      showWireframe: true,
      autoRotate: false,
      rotations: { XY: 0, XZ: 0, XW: 0.45, YZ: 0, YW: 0.35, ZW: 0 },
      sliceEnabled: false,
    },
  },
  {
    id: "tesseract",
    title: "3. The Tesseract",
    subtitle: "16 corners · 32 edges · 24 faces · 8 cubes",
    body: "A tesseract is the 4D cousin of a cube. Look at the inner cube connected to the outer cube — both are actually the exact same size in 4D; the inner one only looks smaller because it sits farther away along W.",
    tryLabel: "Inspect Both Cubes",
    preset: {
      geometryId: "tesseract",
      projection: "perspective",
      projectionDistance: 3.4,
      showWireframe: true,
      autoRotate: false,
      rotations: { XY: 0, XZ: 0, XW: 0, YZ: 0, YW: 0, ZW: 0 },
      sliceEnabled: false,
    },
  },
  {
    id: "rotation",
    title: "4. Four-dimensional rotation",
    subtitle: "6 independent rotation planes",
    body: "In 3D you rotate around 3 planes (XY, XZ, YZ). In 4D there are 6 planes — including XW, YW, and ZW! Rotating through W makes the inner cube smoothly swap places with the outer cube.",
    tryLabel: "Run XW Rotation Demo",
    preset: {
      geometryId: "tesseract",
      autoRotate: true,
      autoRotateSpeed: 0.75,
      sliceEnabled: false,
      colorByW: true,
    },
  },
  {
    id: "projection",
    title: "5. Projection (4D → 3D)",
    subtitle: "Orthographic · Perspective · Stereographic",
    body: "Just like a 3D cube casts a 2D shadow on a wall, a 4D shape casts a 3D shadow inside our viewport. Switch between Orthographic (flat), Perspective (depth scaling), and Stereographic (best for S³ spheres & Clifford Torus).",
    tryLabel: "Try Stereographic Torus",
    preset: {
      geometryId: "clifford-torus",
      projection: "stereographic",
      projectionDistance: 4.0,
      autoRotate: true,
      sliceEnabled: false,
      colorByW: true,
    },
  },
  {
    id: "slicing",
    title: "6. Cross-sections (W Slicing)",
    subtitle: "Slice a 4D solid with w = c",
    body: "Unlike projection, slicing cuts the 4D shape at a single W coordinate. An unrotated unit tesseract sliced at W = 0 produces an exact 3D cube (highlighted in gold). Drag the W slider to watch cross-sections change and vanish!",
    tryLabel: "Slice Tesseract at W = 0",
    preset: {
      geometryId: "tesseract",
      autoRotate: false,
      rotations: { XY: 0, XZ: 0, XW: 0, YZ: 0, YW: 0, ZW: 0 },
      sliceEnabled: true,
      slicePosition: 0,
      sliceThickness: 0.45,
      showWireframe: true,
    },
  },
  {
    id: "builder",
    title: "7. Build your own 4D object",
    subtitle: "Experiment & save as .pxl4d",
    body: "Switch between the 16-Cell, 5-Cell, Clifford Torus, Hypersphere, and 4D Spiral. Rotate across all six planes, slice through W, and save your own portable .pxl4d file!",
    tryLabel: "Load 16-Cell Diamond",
    preset: {
      geometryId: "16-cell",
      projection: "perspective",
      autoRotate: true,
      sliceEnabled: false,
      colorByW: true,
      showWireframe: true,
    },
  },
  {
    id: "particle-world",
    title: "8. Build a 4D Particle World",
    subtitle: "15,000 points on the 3-sphere S³",
    body: "Explore a dense cloud of 4D particles evenly sampled across the unit 3-sphere. Change dot size, color by W, and sweep the slice plane to watch rings appear and disappear.",
    tryLabel: "Launch Hypersphere Field",
    preset: {
      geometryId: "hypersphere",
      particleCount: 15000,
      pointSize: 1.4,
      projection: "perspective",
      autoRotate: true,
      sliceEnabled: false,
      colorByW: true,
      showWireframe: false,
    },
  },
  {
    id: "physics-lab",
    title: "9. 4D Physics Laboratory",
    subtitle: "Coupled motion across XW & ZW",
    body: "In 4D, distances use all four coordinates: √(Δx² + Δy² + Δz² + Δw²). Watch a 4D spiral twist simultaneously through two independent rotation planes while preserving every vector length.",
    tryLabel: "Start Coupled 4D Motion",
    preset: {
      geometryId: "spiral-4d",
      particleCount: 8000,
      projection: "perspective",
      autoRotate: true,
      autoRotateSpeed: 0.9,
      sliceEnabled: false,
      colorByW: true,
      showWireframe: false,
    },
  },
  {
    id: "challenges",
    title: "10. Challenge Mode",
    subtitle: "Verify real 4D geometry live",
    body: "Try these hands-on goals:\n• Produce an exact 3D cube (8V / 12E) by slicing an unrotated Tesseract at W = 0.\n• Switch projection to Stereographic (S³).\n• Rotate along the XW plane past 0.8 rad.",
    tryLabel: "Start Cube Slice Challenge",
    preset: {
      geometryId: "tesseract",
      autoRotate: false,
      rotations: { XY: 0, XZ: 0, XW: 0, YZ: 0, YW: 0, ZW: 0 },
      sliceEnabled: true,
      slicePosition: 0.65,
      showWireframe: true,
    },
  },
];

interface Studio4DViewProps {
  mode: "studio4d" | "learn4d";
}

export function Studio4DView({ mode }: Studio4DViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PXL4DEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uiMode = useStudioStore((s) => s.uiMode);
  const showToast = useStudioStore((s) => s.showToast);
  const completedLessons = useStudioStore((s) => s.preferences.completedLessons);
  const markLessonComplete = useStudioStore((s) => s.markLessonComplete);

  const [state, setState] = useState<Engine4DState>(() => createDefault4DState());
  const [stats, setStats] = useState<Engine4DStats>({
    fps: 60,
    particleCount: 4000,
    vertices: 16,
    edges: 32,
    faces: 24,
    cells: 8,
    sliceVertices: 0,
    sliceEdges: 0,
  });
  const [lessonIndex, setLessonIndex] = useState(0);
  const [learningMode, setLearningMode] = useState<"guided" | "free">("guided");
  const [sweepPlaying, setSweepPlaying] = useState(false);

  // Real live challenge checks (never fake scores!)
  const challengeCubeSliceDone =
    state.geometryId === "tesseract" &&
    state.sliceEnabled &&
    stats.sliceVertices === 8 &&
    stats.sliceEdges === 12;
  const challengeStereoDone = state.projection === "stereographic";
  const challengeXWRotateDone = Math.abs(state.rotations.XW) >= 0.8;

  const geometries = listGeometries4D();
  const currentLesson = LEARN_4D_LESSONS[lessonIndex]!;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new PXL4DEngine({
      canvas,
      initialState: state,
      onStats: (st) => setStats(st),
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Initialize once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push state updates cleanly to the authoritative 4D engine
  const patchState = (partial: Partial<Engine4DState>) => {
    setState((prev) => {
      const next: Engine4DState = {
        ...prev,
        ...partial,
        rotations: partial.rotations ? { ...prev.rotations, ...partial.rotations } : prev.rotations,
      };
      engineRef.current?.updateState(partial);
      return next;
    });
  };

  // Optional animated W-slice sweep
  useEffect(() => {
    if (!sweepPlaying) return;
    let raf = 0;
    const start = performance.now();
    const tick = (ts: number) => {
      const w = Math.sin((ts - start) * 0.0012) * 1.15;
      patchState({ sliceEnabled: true, slicePosition: w });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sweepPlaying]);

  const handleSave4D = () => {
    const proj = createNew4DProject(`4D-${state.geometryId}`);
    Object.assign(proj, {
      geometryId: state.geometryId,
      projection: state.projection,
      projectionDistance: state.projectionDistance,
      rotations: state.rotations,
      autoRotate: state.autoRotate,
      autoRotateSpeed: state.autoRotateSpeed,
      sliceEnabled: state.sliceEnabled,
      slicePosition: state.slicePosition,
      sliceThickness: state.sliceThickness,
      colorByW: state.colorByW,
      showWireframe: state.showWireframe,
      pointSize: state.pointSize,
      opacity: state.opacity,
      particleCount: state.particleCount,
      primaryColor: state.primaryColor,
      secondaryColor: state.secondaryColor,
      backgroundColor: state.backgroundColor,
    });
    const packed = packProject4DArchive(proj);
    downloadBlob(new Blob([new Uint8Array(packed)], { type: "application/zip" }), `${proj.name}.pxl4d`);
    showToast("Downloaded portable .pxl4d project.", "success");
  };

  const handleImport4D = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const proj = unpackProject4DArchive(bytes);
      patchState({
        geometryId: proj.geometryId,
        projection: proj.projection,
        projectionDistance: proj.projectionDistance,
        rotations: proj.rotations,
        autoRotate: proj.autoRotate,
        autoRotateSpeed: proj.autoRotateSpeed,
        sliceEnabled: proj.sliceEnabled,
        slicePosition: proj.slicePosition,
        sliceThickness: proj.sliceThickness,
        colorByW: proj.colorByW,
        showWireframe: proj.showWireframe,
        pointSize: proj.pointSize,
        opacity: proj.opacity,
        particleCount: proj.particleCount,
        primaryColor: proj.primaryColor,
        secondaryColor: proj.secondaryColor,
        backgroundColor: proj.backgroundColor,
      });
      showToast(`Opened 4D project "${proj.name}".`, "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Invalid .pxl4d file.", "error");
    }
  };

  const handleExportPNG = async () => {
    try {
      const blob = await engineRef.current?.exportPNG();
      if (blob) {
        downloadBlob(blob, `pxl4d-${state.geometryId}.png`);
        showToast("Exported 4D PNG snapshot.", "success");
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : "4D PNG export failed.", "error");
    }
  };

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-studio-bg">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pxl4d,.zip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImport4D(f);
          e.target.value = "";
        }}
      />

      {/* Left Interactive Lesson Sidebar (Learn 4D mode) */}
      {mode === "learn4d" && (
        <aside className="flex w-72 xl:w-80 shrink-0 flex-col border-r border-studio-border bg-studio-panel">
          <PanelHeader
            title="Learn 4D"
            subtitle={`${completedLessons.length}/${LEARN_4D_LESSONS.length} completed`}
          />
          <div className="px-4 pt-3 space-y-2.5 border-b border-studio-border pb-3">
            <div className="h-1.5 w-full rounded-full bg-studio-bg overflow-hidden">
              <div
                className="h-full rounded-full bg-studio-accent4d transition-all duration-300"
                style={{
                  width: `${Math.round((completedLessons.length / LEARN_4D_LESSONS.length) * 100)}%`,
                }}
              />
            </div>
            <SegmentedControl
              value={learningMode}
              onChange={(m) => setLearningMode(m)}
              ariaLabel="Learning mode"
              options={[
                { value: "guided", label: "Guided" },
                { value: "free", label: "Free Explore" },
              ]}
            />
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
            {learningMode === "guided" && (
              <div className="border-b border-studio-border pb-5 space-y-3">
                <div>
                  <div className="text-[11px] font-medium text-studio-accent4d">
                    Lesson {lessonIndex + 1} of {LEARN_4D_LESSONS.length}
                  </div>
                  <h3 className="mt-1 text-[16px] font-semibold tracking-tight text-studio-text">
                    {currentLesson.title.replace(/^\d+\.\s*/, "")}
                  </h3>
                  <p className="mt-0.5 text-[12px] text-studio-muted">
                    {currentLesson.subtitle}
                  </p>
                </div>
                <p className="text-[12.5px] leading-[1.6] text-studio-secondary whitespace-pre-line">
                  {currentLesson.body}
                </p>

                {currentLesson.id === "challenges" && (
                  <div className="divide-y divide-studio-border border-t border-b border-studio-border text-[11px]">
                    <div className="flex items-center justify-between py-2 gap-2">
                      <span className="text-studio-secondary">Tesseract W=0 cube (8V/12E)</span>
                      <span className={`font-mono text-[10px] ${challengeCubeSliceDone ? "text-emerald-400" : "text-studio-muted"}`}>
                        {challengeCubeSliceDone ? "SOLVED" : "PENDING"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2 gap-2">
                      <span className="text-studio-secondary">Stereographic projection</span>
                      <span className={`font-mono text-[10px] ${challengeStereoDone ? "text-emerald-400" : "text-studio-muted"}`}>
                        {challengeStereoDone ? "SOLVED" : "PENDING"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2 gap-2">
                      <span className="text-studio-secondary">XW rotation ≥ 0.8 rad</span>
                      <span className={`font-mono text-[10px] ${challengeXWRotateDone ? "text-emerald-400" : "text-studio-muted"}`}>
                        {challengeXWRotateDone ? "SOLVED" : "PENDING"}
                      </span>
                    </div>
                  </div>
                )}

                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    patchState(currentLesson.preset);
                    markLessonComplete(currentLesson.id);
                    showToast(`Loaded demo: ${currentLesson.tryLabel}`, "info");
                  }}
                >
                  <IconLearn4D size={15} />
                  {currentLesson.tryLabel}
                </Button>
                <div className="flex items-center justify-between pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={lessonIndex === 0}
                    onClick={() => {
                      const next = Math.max(0, lessonIndex - 1);
                      setLessonIndex(next);
                      patchState(LEARN_4D_LESSONS[next]!.preset);
                    }}
                  >
                    <IconPrev size={15} /> Prev
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      markLessonComplete(currentLesson.id);
                      const next = Math.min(LEARN_4D_LESSONS.length - 1, lessonIndex + 1);
                      setLessonIndex(next);
                      patchState(LEARN_4D_LESSONS[next]!.preset);
                    }}
                  >
                    Next <IconNext size={15} />
                  </Button>
                </div>
              </div>
            )}

            <div className="divide-y divide-studio-border/60">
              {LEARN_4D_LESSONS.map((lesson, i) => {
                const done = completedLessons.includes(lesson.id);
                const active = i === lessonIndex;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => {
                      setLessonIndex(i);
                      patchState(lesson.preset);
                    }}
                    className={`flex w-full items-center gap-3 border-l-2 py-2.5 pl-3 pr-2 text-left text-[12px] transition-colors ${
                      active
                        ? "border-studio-accent4d bg-studio-surface/60 text-studio-text font-medium"
                        : "border-transparent text-studio-secondary hover:bg-studio-hover/40 hover:text-studio-text"
                    }`}
                  >
                    <span className="font-mono text-[10px] text-studio-muted w-5 shrink-0">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate flex-1">
                      {lesson.title.replace(/^\d+\.\s*/, "")}
                    </span>
                    {done && (
                      <IconCheck size={15} className="text-emerald-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      )}

      {/* Center Live 4D Projection Viewport */}
      <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden studio-viewport-bg">
        <canvas ref={canvasRef} className="block h-full w-full touch-none outline-none" />

        {/* Scientific telemetry readout */}
        <div className="pointer-events-none absolute left-4 top-3.5 flex flex-wrap items-center gap-2.5 rounded-[6px] bg-[#0b0d11]/70 px-2.5 py-1 font-mono text-[11px] text-studio-secondary backdrop-blur-sm">
          <span className="text-studio-accent4d font-medium">PXL4D</span>
          <span className="text-studio-muted">·</span>
          <span className="text-studio-text tabular-nums">{stats.fps} FPS</span>
          {stats.vertices > 0 && (
            <span className="hidden sm:inline tabular-nums">
              · {stats.vertices}V {stats.edges}E {stats.faces}F {stats.cells}C
            </span>
          )}
          {state.sliceEnabled && stats.sliceVertices > 0 && (
            <span className="text-amber-300 tabular-nums">
              · Slice {stats.sliceVertices}V {stats.sliceEdges}E
            </span>
          )}
        </div>

        {/* Tactile floating 4D instrument toolbar */}
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-[9px] border border-studio-borderLight/80 bg-studio-panel/92 p-1 shadow-float backdrop-blur-md">
          <ToolbarButton
            label={state.autoRotate ? "Pause" : "Auto-Rotate"}
            showLabel
            active={state.autoRotate}
            onClick={() => patchState({ autoRotate: !state.autoRotate })}
          >
            {state.autoRotate ? <IconPause size={17} /> : <IconPlay size={17} />}
          </ToolbarButton>
          <ToolbarButton
            label="Reset 4D rotation"
            onClick={() => {
              engineRef.current?.resetRotations();
              patchState({
                rotations: { XY: 0, XZ: 0, XW: 0, YZ: 0, YW: 0, ZW: 0 },
                autoRotate: false,
              });
            }}
          >
            <IconReset size={17} />
          </ToolbarButton>
          <ToolbarButton
            label="W Slice"
            active={state.sliceEnabled}
            onClick={() => patchState({ sliceEnabled: !state.sliceEnabled })}
          >
            <IconSlice size={17} />
          </ToolbarButton>
          <div className="mx-1 h-5 w-px bg-studio-border" />
          <ToolbarButton label="Export 4D PNG" onClick={() => void handleExportPNG()}>
            <IconDownload size={17} />
          </ToolbarButton>
          <ToolbarButton label="Import .pxl4d" onClick={() => fileInputRef.current?.click()}>
            <IconUpload size={17} />
          </ToolbarButton>
        </div>
      </div>

      {/* Right Controls Panel */}
      <aside className="hidden md:flex w-80 shrink-0 flex-col border-l border-studio-border bg-studio-panel">
        <PanelHeader
          title="4D Studio"
          subtitle="Beyond The Third Dimension"
          action={
            <Button variant="secondary" size="sm" onClick={handleSave4D}>
              .pxl4d
            </Button>
          }
        />

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <Section title="4D Object">
            <div className="divide-y divide-studio-border/60 border-t border-b border-studio-border">
              {geometries.map((g) => {
                const active = state.geometryId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    title={g.description}
                    onClick={() => patchState({ geometryId: g.id })}
                    className={`flex w-full items-center justify-between border-l-2 py-2 pl-2.5 pr-2 text-left text-[12px] transition-colors ${
                      active
                        ? "border-studio-accent4d bg-studio-surface/60 text-studio-text font-medium"
                        : "border-transparent text-studio-secondary hover:bg-studio-hover/40 hover:text-studio-text"
                    }`}
                  >
                    <span className="truncate">{g.name}</span>
                    <span className="font-mono text-[10px] text-studio-muted">
                      {g.intrinsicDimension}D
                    </span>
                  </button>
                );
              })}
            </div>
          </Section>

          <Section title="Projection (4D → 3D)">
            <SegmentedControl<ProjectionMode4D>
              value={state.projection}
              onChange={(projection) => patchState({ projection })}
              ariaLabel="4D projection mode"
              options={[
                { value: "orthographic", label: "Ortho" },
                { value: "perspective", label: "Persp" },
                { value: "stereographic", label: "Stereo" },
              ]}
            />
            {state.projection === "perspective" && (
              <SliderRow
                accent4d
                label="4D camera distance (D)"
                value={state.projectionDistance}
                min={2.2}
                max={10}
                step={0.1}
                onChange={(v) => patchState({ projectionDistance: v })}
              />
            )}
          </Section>

          <Section title="W Cross-Section Slice">
            <ToggleRow
              label="Enable W slice (w = c)"
              checked={state.sliceEnabled}
              onChange={(v) => patchState({ sliceEnabled: v })}
            />
            {state.sliceEnabled && (
              <>
                <SliderRow
                  accent4d
                  label="W position"
                  value={state.slicePosition}
                  min={-1.5}
                  max={1.5}
                  step={0.02}
                  onChange={(v) => patchState({ slicePosition: v })}
                />
                <SliderRow
                  accent4d
                  label="Slice thickness"
                  value={state.sliceThickness}
                  min={0.08}
                  max={1.2}
                  step={0.02}
                  onChange={(v) => patchState({ sliceThickness: v })}
                />
                <Button
                  variant={sweepPlaying ? "primary" : "secondary"}
                  size="sm"
                  fullWidth
                  onClick={() => setSweepPlaying(!sweepPlaying)}
                >
                  {sweepPlaying ? "Stop W Sweep" : "Animate W Sweep"}
                </Button>
              </>
            )}
          </Section>

          <Section title={uiMode === "advanced" ? "6-Plane Rotations (Radians)" : "4D Rotation"}>
            <ToggleRow
              label="Auto-rotate"
              checked={state.autoRotate}
              onChange={(v) => patchState({ autoRotate: v })}
            />
            {(uiMode === "advanced"
              ? ALL_ROTATION_PLANES
              : (["XW", "YW", "ZW"] as RotationPlane[])
            ).map((plane) => (
              <SliderRow
                key={plane}
                accent4d
                label={`${plane} plane`}
                value={state.rotations[plane]}
                min={-Math.PI}
                max={Math.PI}
                step={0.02}
                onChange={(angle) =>
                  patchState({ rotations: { ...state.rotations, [plane]: angle } })
                }
              />
            ))}
          </Section>

          <Section title="Appearance">
            <ToggleRow
              label="Color by W coordinate"
              checked={state.colorByW}
              onChange={(v) => patchState({ colorByW: v })}
            />
            <ToggleRow
              label="Show wireframe & corners"
              checked={state.showWireframe}
              onChange={(v) => patchState({ showWireframe: v })}
            />
            <SliderRow
              label="Dot size"
              value={state.pointSize}
              min={1}
              max={10}
              step={0.2}
              onChange={(v) => patchState({ pointSize: v })}
            />
            <SelectRow
              label="Particle density"
              value={String(state.particleCount)}
              options={[
                { value: "1500", label: "Light (1,500)" },
                { value: "4000", label: "Balanced (4,000)" },
                { value: "8000", label: "Dense (8,000)" },
                { value: "15000", label: "Ultra (15,000)" },
              ]}
              onChange={(v) => patchState({ particleCount: Number(v) })}
            />
          </Section>
        </div>
      </aside>
    </div>
  );
}
