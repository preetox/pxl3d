import { useCallback, useEffect, useRef, useState } from "react";
import {
  Axis3D,
  Crosshair,
  Download,
  Film,
  Grid,
  Home,
  Maximize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { PXL3DEngine } from "@pxl3d/engine";
import { validateImageFile } from "@pxl3d/image-processing";
import {
  archiveAssetsToBlobs,
  createNewProject,
  loadProjectFromDB,
  saveProjectToDB,
  unpackProjectArchive,
} from "@pxl3d/project-format";
import { Dialogs } from "./components/Dialogs";
import { HomeOverlay } from "./components/HomeOverlay";
import { Inspector } from "./components/Inspector";
import { TimelinePanel } from "./components/TimelinePanel";
import { TopBar } from "./components/TopBar";
import { useStudioStore, type NavSection } from "./stores/useStudioStore";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PXL3DEngine | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const depthInputRef = useRef<HTMLInputElement | null>(null);
  const projectInputRef = useRef<HTMLInputElement | null>(null);

  const [dragOver, setDragOver] = useState(false);
  const mountedRef = useRef(false);

  const project = useStudioStore((s) => s.project);
  const stats = useStudioStore((s) => s.stats);
  const inspectorOpen = useStudioStore((s) => s.inspectorOpen);
  const timelineOpen = useStudioStore((s) => s.timelineOpen);
  const simulationPlaying = useStudioStore((s) => s.simulationPlaying);
  const showGrid = useStudioStore((s) => s.showGrid);
  const showAxes = useStudioStore((s) => s.showAxes);
  const quality = useStudioStore((s) => s.quality);
  const toast = useStudioStore((s) => s.toast);
  const navSection = useStudioStore((s) => s.navSection);
  const sourceImageBlob = useStudioStore((s) => s.sourceImageBlob);

  const setNavSection = useStudioStore((s) => s.setNavSection);
  const setActiveTab = useStudioStore((s) => s.setActiveTab);
  const setActiveDialog = useStudioStore((s) => s.setActiveDialog);
  const setTimelineOpen = useStudioStore((s) => s.setTimelineOpen);
  const setSimulationPlaying = useStudioStore((s) => s.setSimulationPlaying);
  const setTimelinePlaying = useStudioStore((s) => s.setTimelinePlaying);
  const setTimelineTime = useStudioStore((s) => s.setTimelineTime);
  const setShowGrid = useStudioStore((s) => s.setShowGrid);
  const setShowAxes = useStudioStore((s) => s.setShowAxes);
  const setQuality = useStudioStore((s) => s.setQuality);
  const setStats = useStudioStore((s) => s.setStats);
  const setAudioMetrics = useStudioStore((s) => s.setAudioMetrics);
  const setSaveStatus = useStudioStore((s) => s.setSaveStatus);
  const setProject = useStudioStore((s) => s.setProject);
  const setSourceImageBlob = useStudioStore((s) => s.setSourceImageBlob);
  const showToast = useStudioStore((s) => s.showToast);

  // Initialize PXL3DEngine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new PXL3DEngine({
      canvas,
      quality: "high",
      initialProject: useStudioStore.getState().project,
    });
    engineRef.current = engine;

    const unStats = engine.on("stats", (s) => setStats(s));
    const unTick = engine.on("timelineTick", (t) => {
      setTimelineTime(t.time);
      setTimelinePlaying(t.playing);
    });
    const unAudio = engine.on("audio", (m) => setAudioMetrics(m));
    const unLost = engine.on("contextLost", () => {
      showToast("WebGL context lost — attempting recovery...", "error");
    });
    const unRestored = engine.on("contextRestored", () => {
      showToast("WebGL context restored.", "success");
    });

    void engine.initialize();

    return () => {
      unStats();
      unTick();
      unAudio();
      unLost();
      unRestored();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync generation changes to engine (skip initial mount since initialize() already generated)
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    engineRef.current?.updateGeneration(project.generation);
  }, [project.generation]);

  // Sync appearance changes to engine
  useEffect(() => {
    engineRef.current?.updateAppearance(project.appearance);
  }, [project.appearance]);

  // Sync physics changes to engine
  useEffect(() => {
    engineRef.current?.updatePhysics(project.physics);
  }, [project.physics]);

  // Sync effects changes to engine
  useEffect(() => {
    engineRef.current?.updateEffects(project.effects);
  }, [project.effects]);

  // Sync camera changes to engine
  useEffect(() => {
    engineRef.current?.updateCamera(project.camera);
  }, [project.camera]);

  // Sync timeline data to engine
  useEffect(() => {
    engineRef.current?.setTimelineData(project.timeline);
  }, [project.timeline]);

  // Sync overlays & quality
  useEffect(() => {
    engineRef.current?.setOverlays({ grid: showGrid, axes: showAxes });
  }, [showGrid, showAxes]);

  useEffect(() => {
    engineRef.current?.setQuality(quality);
  }, [quality]);

  // Save handler
  const handleSaveProject = useCallback(
    async (silent = false) => {
      const engine = engineRef.current;
      if (!engine) return;
      setSaveStatus("saving");
      try {
        const thumb = engine.captureThumbnail(220);
        await saveProjectToDB(useStudioStore.getState().project, {
          thumbnailDataUrl: thumb,
          sourceImageBlob: sourceImageBlob ?? undefined,
        });
        setSaveStatus("saved");
        if (!silent) showToast("Project saved to local IndexedDB.", "success");
      } catch (e) {
        setSaveStatus("unsaved");
        if (!silent) {
          showToast(e instanceof Error ? e.message : "Failed to save project.", "error");
        }
      }
    },
    [sourceImageBlob, setSaveStatus, showToast],
  );

  // Debounced autosave
  useEffect(() => {
    const timer = setTimeout(() => {
      if (useStudioStore.getState().saveStatus === "unsaved") {
        void handleSaveProject(true);
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [project, handleSaveProject]);

  // Import image file
  const handleImageFile = useCallback(
    async (file: File) => {
      const check = validateImageFile(file);
      if (!check.valid) {
        showToast(check.error || "Invalid image file.", "error");
        return;
      }
      try {
        const res = await engineRef.current?.loadImage(file);
        setSourceImageBlob(file);
        if (res) {
          const store = useStudioStore.getState();
          store.patchGeneration({
            mode: "image",
            density: 1.0,
            sampleStep: 1,
            particleCount: Math.max(store.project.generation.particleCount, res.width * res.height),
          });
          store.patchAppearance({
            colorMode: "original",
            particleShape: "pixel",
            particleSize: 3.4,
            opacity: 1.0,
            brightness: 1.15,
          });
          showToast(
            `Loaded ${file.name} (${res.width}×${res.height}) — up to 1M dots ready.`,
            "success",
          );
        }
      } catch (e) {
        showToast(e instanceof Error ? e.message : "Failed to decode image.", "error");
      }
    },
    [setSourceImageBlob, showToast],
  );

  // Import .pxl3d archive
  const handleImportProjectFile = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const unpacked = unpackProjectArchive(bytes);
      const blobs = archiveAssetsToBlobs(unpacked.assets);
      setProject(unpacked.project, true);
      if (blobs.sourceImageBlob) {
        setSourceImageBlob(blobs.sourceImageBlob);
        await engineRef.current?.loadImage(blobs.sourceImageBlob);
      }
      engineRef.current?.setProject(unpacked.project, true);
      showToast(`Imported project "${unpacked.project.name}".`, "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Failed to import .pxl3d file.", "error");
    }
  };

  const handleOpenStoredProject = async (id: string) => {
    const rec = await loadProjectFromDB(id);
    if (!rec) {
      showToast("Project could not be found in IndexedDB.", "error");
      return;
    }
    setProject(rec.project, false);
    if (rec.sourceImageBlob) {
      setSourceImageBlob(rec.sourceImageBlob);
      await engineRef.current?.loadImage(rec.sourceImageBlob);
    }
    engineRef.current?.setProject(rec.project, true);
    setSaveStatus("saved");
    showToast(`Opened "${rec.project.name}".`, "success");
  };

  const handleNewProject = () => {
    const np = createNewProject("Untitled Particle Scene");
    setSourceImageBlob(null);
    engineRef.current?.setRawImage(null);
    setProject(np, true);
    engineRef.current?.setProject(np, true);
    showToast("Created new project.", "info");
  };

  // Global keyboard shortcuts (never intercept inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSaveProject(false);
      } else if (mod && e.key.toLowerCase() === "e") {
        e.preventDefault();
        setActiveDialog("export");
      } else if (mod && e.key.toLowerCase() === "o") {
        e.preventDefault();
        setActiveDialog("library");
      } else if (mod && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleNewProject();
      } else if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) useStudioStore.getState().redo();
        else useStudioStore.getState().undo();
      } else if (e.key === " ") {
        e.preventDefault();
        const next = !useStudioStore.getState().simulationPlaying;
        setSimulationPlaying(next);
        if (next) engineRef.current?.play();
        else engineRef.current?.pause();
      } else if (e.key.toLowerCase() === "r") {
        engineRef.current?.setCameraView("reset");
      } else if (e.key.toLowerCase() === "f") {
        engineRef.current?.focusObject();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSaveProject, setActiveDialog, setSimulationPlaying]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-studio-bg text-studio-text">
      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImageFile(f);
          e.target.value = "";
        }}
      />
      <input
        ref={depthInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            await engineRef.current?.loadDepthMap(f);
            showToast("Custom depth map loaded.", "success");
          }
          e.target.value = "";
        }}
      />
      <input
        ref={projectInputRef}
        type="file"
        accept=".pxl3d,.zip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportProjectFile(f);
          e.target.value = "";
        }}
      />

      {/* Top Toolbar */}
      <TopBar
        onSaveProject={() => void handleSaveProject(false)}
        onUndo={() => useStudioStore.getState().undo()}
        onRedo={() => useStudioStore.getState().redo()}
      />

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Central 3D Viewport + Timeline */}
        <div className="flex flex-1 flex-col min-w-0 min-h-0">
          <div
            ref={viewportRef}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) {
                setNavSection("create");
                void handleImageFile(f);
              }
            }}
            className="relative flex-1 min-h-0 overflow-hidden studio-viewport-bg"
          >
            <canvas ref={canvasRef} className="block h-full w-full touch-none outline-none" />

            {/* Simple First Experience Welcome Overlay */}
            {navSection === "home" && (
              <HomeOverlay
                onUploadImage={() => {
                  setNavSection("create");
                  imageInputRef.current?.click();
                }}
                onExplorePresets={() => {
                  setNavSection("create");
                  setActiveTab("presets");
                }}
                onStartExample={() => {
                  setNavSection("create");
                }}
              />
            )}

            {/* Drop Overlay */}
            {dragOver && (
              <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-lg border-2 border-dashed border-studio-accent bg-studio-bg/80 backdrop-blur-sm">
                <p className="text-sm font-medium text-studio-accent">
                  Drop PNG, JPEG, or WebP to reconstruct into 3D particles
                </p>
              </div>
            )}

            {/* Top-left telemetry badge */}
            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2.5 rounded border border-studio-border/80 bg-studio-panel/85 px-2.5 py-1 text-[10px] font-mono text-studio-muted backdrop-blur-sm">
              <span className="text-studio-text font-semibold">
                {stats.particleCount.toLocaleString()} pts
              </span>
              <span>·</span>
              <span>{stats.fps} FPS</span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">WebGL{stats.webglVersion}</span>
            </div>

            {/* Top-right quality selector */}
            <div className="absolute right-3 top-3 flex items-center gap-1 rounded border border-studio-border/80 bg-studio-panel/85 p-1 backdrop-blur-sm">
              {(["low", "medium", "high", "ultra"] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuality(q)}
                  className={`rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide transition-colors ${
                    quality === q
                      ? "bg-studio-accent text-studio-bg"
                      : "text-studio-muted hover:text-studio-text"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Bottom floating viewport toolbar */}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-md border border-studio-border/90 bg-studio-panel/90 px-2 py-1 shadow-lg backdrop-blur-sm">
              <button
                type="button"
                title="Play / Pause Simulation (Space)"
                onClick={() => {
                  const next = !simulationPlaying;
                  setSimulationPlaying(next);
                  if (next) engineRef.current?.play();
                  else engineRef.current?.pause();
                }}
                className="flex h-7 w-7 items-center justify-center rounded text-studio-text hover:bg-studio-hover"
              >
                {simulationPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                title="Reset Simulation"
                onClick={() => engineRef.current?.resetSimulation()}
                className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <div className="mx-1 h-4 w-px bg-studio-border" />
              <button
                type="button"
                title="Focus Formation (F)"
                onClick={() => engineRef.current?.focusObject()}
                className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text"
              >
                <Crosshair className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Toggle Grid"
                onClick={() => setShowGrid(!showGrid)}
                className={`flex h-7 w-7 items-center justify-center rounded ${
                  showGrid ? "bg-studio-accent/20 text-studio-accent" : "text-studio-muted hover:text-studio-text"
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Toggle Axes"
                onClick={() => setShowAxes(!showAxes)}
                className={`flex h-7 w-7 items-center justify-center rounded ${
                  showAxes ? "bg-studio-accent/20 text-studio-accent" : "text-studio-muted hover:text-studio-text"
                }`}
              >
                <Axis3D className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Toggle Timeline"
                onClick={() => setTimelineOpen(!timelineOpen)}
                className={`flex h-7 w-7 items-center justify-center rounded ${
                  timelineOpen ? "bg-studio-accent/20 text-studio-accent" : "text-studio-muted hover:text-studio-text"
                }`}
              >
                <Film className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Audio reactivity"
                onClick={() => setActiveDialog("audio")}
                className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text"
              >
                <Music className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Fullscreen Viewport"
                onClick={() => {
                  if (document.fullscreenElement) void document.exitFullscreen();
                  else void viewportRef.current?.requestFullscreen();
                }}
                className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {timelineOpen && (
            <TimelinePanel
              onPlay={() => engineRef.current?.playTimeline()}
              onPause={() => engineRef.current?.pauseTimeline()}
              onStop={() => engineRef.current?.stopTimeline()}
              onSeek={(t) => engineRef.current?.seekTimeline(t)}
            />
          )}
        </div>

        {/* Right Inspector */}
        {inspectorOpen && (
          <Inspector
            onImportImage={() => imageInputRef.current?.click()}
            onMorphToMode={(mode) => {
              engineRef.current?.morphToMode(mode, 1100);
              showToast(`Morphing into ${mode}...`, "info");
            }}
            onUploadDepthMap={() => depthInputRef.current?.click()}
            onClearDepthMap={() => {
              engineRef.current?.clearDepthMap();
              showToast("Cleared custom depth map.", "info");
            }}
            onSetCameraView={(view) => engineRef.current?.setCameraView(view)}
          />
        )}
      </div>

      {/* Simple Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden h-14 shrink-0 items-center justify-around border-t border-studio-border bg-studio-panel px-2"
      >
        {(
          [
            { id: "home", label: "Home", icon: Home },
            { id: "create", label: "Create", icon: Sparkles },
            { id: "animate", label: "Animate", icon: Film },
            { id: "export", label: "Export", icon: Download },
          ] as Array<{ id: NavSection; label: string; icon: typeof Home }>
        ).map((item) => {
          const Icon = item.icon;
          const active = navSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setNavSection(item.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors ${
                active ? "text-studio-accent" : "text-studio-muted"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Dialogs */}
      <Dialogs
        engineRef={engineRef}
        onNewProject={handleNewProject}
        onOpenStoredProject={(id) => void handleOpenStoredProject(id)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 rounded-md border px-3 py-2 text-xs shadow-xl backdrop-blur-sm ${
            toast.tone === "error"
              ? "border-rose-500/50 bg-rose-950/90 text-rose-200"
              : toast.tone === "success"
                ? "border-emerald-500/50 bg-emerald-950/90 text-emerald-200"
                : "border-studio-border bg-studio-panel/95 text-studio-text"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
