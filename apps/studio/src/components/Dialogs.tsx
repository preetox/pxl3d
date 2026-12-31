import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Film,
  Image as ImageIcon,
  Keyboard,
  Mic,
  MicOff,
  Music,
  Plus,
  Search,
  Trash2,
  Copy,
  FolderOpen,
  X,
  HardDrive,
} from "lucide-react";
import type { PXL3DEngine } from "@pxl3d/engine";
import {
  clearAllLocalProjects,
  deleteProjectFromDB,
  getStorageEstimate,
  listProjects,
  loadProjectFromDB,
  packProjectArchive,
  saveProjectToDB,
  type StoredProjectMeta,
} from "@pxl3d/project-format";
import { downloadBlob } from "@pxl3d/engine";
import { useStudioStore } from "../stores/useStudioStore";
import { Button, IconButton } from "./ui";

interface DialogsProps {
  engineRef: React.MutableRefObject<PXL3DEngine | null>;
  onNewProject: () => void;
  onOpenStoredProject: (id: string) => void;
}

export function Dialogs({ engineRef, onNewProject, onOpenStoredProject }: DialogsProps) {
  const activeDialog = useStudioStore((s) => s.activeDialog);
  const setActiveDialog = useStudioStore((s) => s.setActiveDialog);
  const project = useStudioStore((s) => s.project);
  const sourceImageBlob = useStudioStore((s) => s.sourceImageBlob);
  const showToast = useStudioStore((s) => s.showToast);
  const audioMetrics = useStudioStore((s) => s.audioMetrics);
  const audioActive = useStudioStore((s) => s.audioActive);
  const setAudioActive = useStudioStore((s) => s.setAudioActive);

  // Export state
  const [exportFormat, setExportFormat] = useState<"png" | "webm" | "gif">("png");
  const [showAdvExport, setShowAdvExport] = useState(false);
  const [pngScale, setPngScale] = useState<1 | 2 | 4>(2);
  const [pngTransparent, setPngTransparent] = useState(false);
  const [videoDuration, setVideoDuration] = useState(4);
  const [videoFps, setVideoFps] = useState(30);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifFps, setGifFps] = useState(12);
  const [gifDuration, setGifDuration] = useState(3);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  // Library state
  const [projects, setProjects] = useState<StoredProjectMeta[]>([]);
  const [search, setSearch] = useState("");
  const [storageInfo, setStorageInfo] = useState<{ usage: number; quota: number } | null>(null);

  const refreshLibrary = React.useCallback(async () => {
    try {
      const list = await listProjects();
      setProjects(list);
      const est = await getStorageEstimate();
      setStorageInfo(est);
    } catch {
      showToast("Could not read IndexedDB project library.", "error");
    }
  }, [showToast]);

  useEffect(() => {
    if (activeDialog !== "library") return;
    let cancelled = false;
    void (async () => {
      try {
        const [list, est] = await Promise.all([listProjects(), getStorageEstimate()]);
        if (!cancelled) {
          setProjects(list);
          setStorageInfo(est);
        }
      } catch {
        if (!cancelled) showToast("Could not read IndexedDB project library.", "error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeDialog, showToast]);

  if (!activeDialog) return null;

  const close = () => {
    if (exporting) return;
    setActiveDialog(null);
  };

  const handleExport = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    setExporting(true);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const safeName = project.name.toLowerCase().replace(/[^a-z0-9-_]+/gi, "-") || "pxl3d";
      if (exportFormat === "png") {
        const blob = await engine.exportPNG({ scale: pngScale, transparent: pngTransparent });
        downloadBlob(blob, `${safeName}-${pngScale}x.png`);
        showToast("PNG exported successfully.", "success");
      } else if (exportFormat === "webm") {
        const blob = await engine.exportWebM({
          width: 1280,
          height: 720,
          fps: videoFps,
          duration: videoDuration,
          onProgress: (p) => setProgress(p),
          signal: controller.signal,
        });
        downloadBlob(blob, `${safeName}.webm`);
        showToast("WebM video exported successfully.", "success");
      } else {
        const h = Math.round((gifWidth * 9) / 16);
        const blob = await engine.exportGIF({
          width: gifWidth,
          height: h,
          fps: gifFps,
          duration: gifDuration,
          onProgress: (p) => setProgress(p),
          signal: controller.signal,
        });
        downloadBlob(blob, `${safeName}.gif`);
        showToast("Animated GIF exported successfully.", "success");
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        showToast("Export cancelled.", "info");
      } else {
        showToast(e instanceof Error ? e.message : "Export failed.", "error");
      }
    } finally {
      setExporting(false);
      setProgress(0);
      abortRef.current = null;
    }
  };

  const handleDownloadArchive = async (metaId?: string) => {
    try {
      let proj = project;
      let blob = sourceImageBlob;
      if (metaId && metaId !== project.id) {
        const rec = await loadProjectFromDB(metaId);
        if (!rec) return;
        proj = rec.project;
        blob = rec.sourceImageBlob ?? null;
      }
      const imgBytes = blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
      const ext = blob?.type.includes("jpeg") ? "jpg" : blob?.type.includes("webp") ? "webp" : "png";
      const packed = packProjectArchive(proj, {
        sourceImageBytes: imgBytes,
        sourceImageExt: ext,
      });
      const outBlob = new Blob([new Uint8Array(packed)], { type: "application/zip" });
      const safeName = proj.name.toLowerCase().replace(/[^a-z0-9-_]+/gi, "-") || "project";
      downloadBlob(outBlob, `${safeName}.pxl3d`);
      showToast("Downloaded portable .pxl3d archive.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Failed to pack .pxl3d file.", "error");
    }
  };

  const handleDuplicate = async (id: string) => {
    const rec = await loadProjectFromDB(id);
    if (!rec) return;
    const copy = {
      ...rec.project,
      id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${rec.project.name} (Copy)`,
    };
    await saveProjectToDB(copy, {
      thumbnailDataUrl: rec.meta.thumbnailDataUrl,
      sourceImageBlob: rec.sourceImageBlob,
      depthMapBlob: rec.depthMapBlob,
    });
    await refreshLibrary();
    showToast("Project duplicated.", "success");
  };

  const handleDelete = async (id: string) => {
    await deleteProjectFromDB(id);
    await refreshLibrary();
    showToast("Project deleted.", "info");
  };

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-studio-borderLight bg-studio-panel shadow-panel overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-studio-text flex items-center gap-2.5">
            {activeDialog === "export" && (
              <>
                <Download className="h-5 w-5 text-studio-accent" strokeWidth={1.9} /> Export Studio
              </>
            )}
            {activeDialog === "library" && (
              <>
                <FolderOpen className="h-5 w-5 text-studio-accent" strokeWidth={1.9} /> Local Project Library
              </>
            )}
            {activeDialog === "audio" && (
              <>
                <Music className="h-5 w-5 text-studio-accent" strokeWidth={1.9} /> Audio-Reactive Particles
              </>
            )}
            {activeDialog === "shortcuts" && (
              <>
                <Keyboard className="h-5 w-5 text-studio-accent" strokeWidth={1.9} /> Keyboard Shortcuts
              </>
            )}
          </h2>
          <IconButton label="Close dialog" size="sm" onClick={close}>
            <X className="h-[18px] w-[18px]" strokeWidth={1.85} />
          </IconButton>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {activeDialog === "export" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "png", label: "Image (PNG)", icon: ImageIcon },
                    { id: "gif", label: "Animation (GIF)", icon: Film },
                    { id: "webm", label: "Video (WebM)", icon: Film },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = exportFormat === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={exporting}
                      onClick={() => setExportFormat(item.id)}
                      className={`flex flex-col items-center gap-1 rounded border p-3 text-xs transition-colors ${
                        active
                          ? "border-studio-accent bg-studio-accent/15 text-studio-accent font-medium"
                          : "border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowAdvExport(!showAdvExport)}
                className="text-[11px] font-medium text-studio-muted hover:text-studio-accent"
              >
                {showAdvExport ? "Hide advanced export settings" : "Show advanced export settings"}
              </button>

              {showAdvExport && exportFormat === "png" && (
                <div className="space-y-3 rounded border border-studio-border bg-studio-surface/60 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-studio-muted">Resolution Scale</span>
                    <div className="flex gap-1">
                      {([1, 2, 4] as const).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setPngScale(sc)}
                          className={`rounded px-2.5 py-1 text-[11px] font-mono border ${
                            pngScale === sc
                              ? "border-studio-accent bg-studio-accent/20 text-studio-accent"
                              : "border-studio-border text-studio-muted"
                          }`}
                        >
                          {sc}x
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-studio-muted">Transparent Background</span>
                    <input
                      type="checkbox"
                      checked={pngTransparent}
                      onChange={(e) => setPngTransparent(e.target.checked)}
                      className="accent-sky-400"
                    />
                  </label>
                </div>
              )}

              {showAdvExport && exportFormat === "webm" && (
                <div className="space-y-3 rounded border border-studio-border bg-studio-surface/60 p-3 text-xs">
                  <p className="text-[11px] text-studio-muted">
                    Uses browser MediaRecorder capturing the live WebGL2 canvas with deterministic
                    timeline stepping.
                  </p>
                  <label className="flex items-center justify-between">
                    <span className="text-studio-muted">Duration (seconds)</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={videoDuration}
                      onChange={(e) => setVideoDuration(Math.max(1, Math.min(30, Number(e.target.value) || 4)))}
                      className="w-20 rounded border border-studio-border bg-studio-bg px-2 py-1 font-mono text-studio-text"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-studio-muted">FPS</span>
                    <input
                      type="number"
                      min={12}
                      max={60}
                      value={videoFps}
                      onChange={(e) => setVideoFps(Math.max(12, Math.min(60, Number(e.target.value) || 30)))}
                      className="w-20 rounded border border-studio-border bg-studio-bg px-2 py-1 font-mono text-studio-text"
                    />
                  </label>
                </div>
              )}

              {showAdvExport && exportFormat === "gif" && (
                <div className="space-y-3 rounded border border-studio-border bg-studio-surface/60 p-3 text-xs">
                  <p className="text-[11px] text-studio-muted">
                    Encodes a real animated GIF locally using quantized 256-color palettes (gifenc).
                  </p>
                  <label className="flex items-center justify-between">
                    <span className="text-studio-muted">Width (16:9 px)</span>
                    <input
                      type="number"
                      min={160}
                      max={960}
                      step={40}
                      value={gifWidth}
                      onChange={(e) => setGifWidth(Math.max(160, Math.min(960, Number(e.target.value) || 480)))}
                      className="w-20 rounded border border-studio-border bg-studio-bg px-2 py-1 font-mono text-studio-text"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-studio-muted">Duration (seconds)</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={gifDuration}
                      onChange={(e) => setGifDuration(Math.max(1, Math.min(10, Number(e.target.value) || 3)))}
                      className="w-20 rounded border border-studio-border bg-studio-bg px-2 py-1 font-mono text-studio-text"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-studio-muted">FPS</span>
                    <input
                      type="number"
                      min={5}
                      max={24}
                      value={gifFps}
                      onChange={(e) => setGifFps(Math.max(5, Math.min(24, Number(e.target.value) || 12)))}
                      className="w-20 rounded border border-studio-border bg-studio-bg px-2 py-1 font-mono text-studio-text"
                    />
                  </label>
                </div>
              )}

              {exporting && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-studio-muted">
                    <span>Encoding {exportFormat.toUpperCase()}...</span>
                    <span className="font-mono">{Math.round(progress * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-studio-surface overflow-hidden">
                    <div
                      className="h-full bg-studio-accent transition-all"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                <Button variant="secondary" size="md" onClick={() => handleDownloadArchive()}>
                  Editable Project (.pxl3d)
                </Button>
                <div className="flex gap-2">
                  {exporting ? (
                    <Button variant="destructive" size="md" onClick={() => abortRef.current?.abort()}>
                      Cancel
                    </Button>
                  ) : (
                    <Button variant="primary" size="md" onClick={handleExport}>
                      <Download className="h-[18px] w-[18px]" strokeWidth={2} />
                      Export {exportFormat.toUpperCase()}
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}

          {activeDialog === "library" && (
            <>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-muted" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search saved projects..."
                    className="h-8 w-full rounded border border-studio-border bg-studio-surface pl-8 pr-2 text-xs text-studio-text outline-none focus:border-studio-accent"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNewProject();
                    setActiveDialog(null);
                  }}
                  className="flex h-8 items-center gap-1 rounded bg-studio-accent px-3 text-xs font-semibold text-studio-bg hover:bg-studio-accentHover"
                >
                  <Plus className="h-3.5 w-3.5" /> New
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredProjects.length === 0 ? (
                  <p className="py-6 text-center text-xs text-studio-muted">
                    No local projects found yet. Save your current scene to keep it in IndexedDB.
                  </p>
                ) : (
                  filteredProjects.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-3 rounded border border-studio-border bg-studio-surface/70 p-2"
                    >
                      <div className="h-12 w-20 shrink-0 rounded bg-studio-bg border border-studio-border overflow-hidden">
                        {p.thumbnailDataUrl ? (
                          <img
                            src={p.thumbnailDataUrl}
                            alt={p.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[9px] text-studio-muted">
                            NO PREVIEW
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenStoredProject(p.id);
                          setActiveDialog(null);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="text-xs font-medium text-studio-text truncate">{p.name}</div>
                        <div className="text-[10px] text-studio-muted">
                          {p.mode} · {p.particleCount.toLocaleString()} pts ·{" "}
                          {new Date(p.updatedAt).toLocaleDateString()}
                        </div>
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadArchive(p.id)}
                          title="Download .pxl3d"
                          className="p-1.5 text-studio-muted hover:text-studio-accent"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(p.id)}
                          title="Duplicate"
                          className="p-1.5 text-studio-muted hover:text-studio-text"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          title="Delete"
                          className="p-1.5 text-studio-muted hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between border-t border-studio-border pt-3 text-[10px] text-studio-muted">
                <span className="flex items-center gap-1.5">
                  <HardDrive className="h-3 w-3" />
                  {storageInfo
                    ? `${(storageInfo.usage / (1024 * 1024)).toFixed(2)} MB used locally`
                    : "Local IndexedDB storage"}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await clearAllLocalProjects();
                    await refreshLibrary();
                    showToast("All local project data cleared.", "info");
                  }}
                  className="text-rose-400 hover:underline"
                >
                  Clear Local Data
                </button>
              </div>
              <p className="text-[10px] text-studio-muted/80">
                All projects stay private in your browser. Browser storage may be cleared by the
                system, so download `.pxl3d` files for important work.
              </p>
            </>
          )}

          {activeDialog === "audio" && (
            <div className="space-y-4">
              <p className="text-xs text-studio-muted leading-relaxed">
                Audio is processed 100% locally in your browser using the Web Audio API. Nothing is
                uploaded or transmitted. Microphone access is only requested when you click the
                button below.
              </p>
              <div className="space-y-2">
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={async () => {
                    try {
                      await engineRef.current?.enableAudioSystem(() => {
                        setAudioActive(false);
                        showToast("Music audio capture stopped.", "info");
                      });
                      setAudioActive(true);
                      showToast("Reacting to currently playing music.", "success");
                    } catch (e) {
                      showToast(
                        e instanceof Error ? e.message : "Audio capture cancelled.",
                        "error",
                      );
                    }
                  }}
                >
                  <Music className="h-[18px] w-[18px]" strokeWidth={2} />
                  React to Currently Playing Music (Tab / System Audio)
                </Button>
                <p className="text-[11px] text-studio-muted">
                  On Chrome or Edge, choose a tab (like YouTube or Spotify Web) or your screen and
                  check &ldquo;Share audio&rdquo;.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={async () => {
                    try {
                      await engineRef.current?.enableAudioMicrophone();
                      setAudioActive(true);
                      showToast("Microphone audio reactivity enabled.", "success");
                    } catch (e) {
                      showToast(
                        e instanceof Error ? e.message : "Microphone access denied.",
                        "error",
                      );
                    }
                  }}
                >
                  <Mic className="h-[18px] w-[18px] text-studio-accent" strokeWidth={1.85} />
                  Use Microphone
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = "audio/*";
                    input.onchange = async () => {
                      const f = input.files?.[0];
                      if (!f) return;
                      try {
                        await engineRef.current?.enableAudioFile(f);
                        setAudioActive(true);
                        showToast(`Playing audio: ${f.name}`, "success");
                      } catch (e) {
                        showToast(e instanceof Error ? e.message : "Audio load failed.", "error");
                      }
                    };
                    input.click();
                  }}
                >
                  <Music className="h-[18px] w-[18px] text-studio-accent" strokeWidth={1.85} />
                  Load Audio File
                </Button>
              </div>

              {audioActive && (
                <div className="space-y-2 rounded border border-studio-border bg-studio-surface/70 p-3">
                  {(
                    [
                      ["Bass (Size)", audioMetrics.bass],
                      ["Mid (Wave)", audioMetrics.mid],
                      ["Treble (Glow)", audioMetrics.treble],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label} className="space-y-1">
                      <div className="flex justify-between text-[10px] text-studio-muted">
                        <span>{label}</span>
                        <span className="font-mono">{Math.round(val * 100)}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-studio-bg overflow-hidden">
                        <div
                          className="h-full bg-studio-accent transition-all duration-75"
                          style={{ width: `${Math.min(100, Math.round(val * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.stopAudio();
                      setAudioActive(false);
                      showToast("Audio reactivity stopped.", "info");
                    }}
                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded border border-rose-500/40 bg-rose-500/10 py-1.5 text-xs text-rose-300"
                  >
                    <MicOff className="h-3.5 w-3.5" /> Stop Audio Input
                  </button>
                </div>
              )}
            </div>
          )}

          {activeDialog === "shortcuts" && (
            <div className="grid grid-cols-1 gap-1.5 text-xs">
              {[
                ["Ctrl / Cmd + N", "New Project"],
                ["Ctrl / Cmd + O", "Open Project Library"],
                ["Ctrl / Cmd + S", "Save Project to IndexedDB"],
                ["Ctrl / Cmd + Z", "Undo"],
                ["Ctrl / Cmd + Shift + Z", "Redo"],
                ["Space", "Play / Pause Simulation"],
                ["F", "Focus Particle Formation"],
                ["R", "Reset Camera"],
                ["Ctrl / Cmd + E", "Open Export Studio"],
              ].map(([key, action]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded border border-studio-border/60 bg-studio-surface/60 px-3 py-1.5"
                >
                  <span className="text-studio-muted">{action}</span>
                  <kbd className="rounded border border-studio-border bg-studio-bg px-1.5 py-0.5 font-mono text-[10px] text-studio-text">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
