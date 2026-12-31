import { useEffect, useRef, useState } from "react";
import { PXL3DEngine } from "@pxl3d/engine";
import { listProjects, type StoredProjectMeta } from "@pxl3d/project-format";
import { ArtworkPreview, type ArtworkKind } from "./ArtworkPreview";
import { Button } from "./ui";
import {
  IconCreate3D,
  IconExplore4D,
  IconLearn4D,
  IconPlus,
  IconUploadImage,
} from "./ui/icons";

interface HomeOverlayProps {
  onUploadImage: () => void;
  onExplorePresets: () => void;
  onStartExample: () => void;
  onOpen4D: () => void;
  onOpenLearn4D: () => void;
  onOpenLibrary: () => void;
  onOpenProject: (id: string) => void;
}

const DISCOVER_SCENES: Array<{
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  art: ArtworkKind;
  action: "presets" | "4d" | "torus" | "wave" | "upload" | "learn";
}> = [
  {
    id: "disc-galaxy",
    title: "Particle Galaxy",
    subtitle: "3D spiral starfield",
    tag: "3D",
    art: "galaxy",
    action: "presets",
  },
  {
    id: "disc-tesseract",
    title: "Rotating Tesseract",
    subtitle: "6-plane 4D hypercube",
    tag: "4D",
    art: "tesseract",
    action: "4d",
  },
  {
    id: "disc-torus",
    title: "Clifford Torus",
    subtitle: "Flat torus on S³",
    tag: "4D",
    art: "torus",
    action: "learn",
  },
  {
    id: "disc-wave",
    title: "Wave Surface",
    subtitle: "Topographic ripple field",
    tag: "3D",
    art: "wave",
    action: "presets",
  },
];

function guessArtworkForMode(mode: string): ArtworkKind {
  if (mode.includes("galaxy") || mode.includes("spiral")) return "galaxy";
  if (mode.includes("wave")) return "wave";
  if (mode.includes("tesseract")) return "tesseract";
  return "portrait";
}

export function HomeOverlay({
  onUploadImage,
  onExplorePresets,
  onStartExample,
  onOpen4D,
  onOpenLearn4D,
  onOpenLibrary,
  onOpenProject,
}: HomeOverlayProps) {
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [recentProjects, setRecentProjects] = useState<StoredProjectMeta[]>([]);

  // Live interactive particle sculpture stage right inside the creative launchpad
  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    const engine = new PXL3DEngine({ canvas, quality: "medium" });
    engine.updateGeneration({
      mode: "galaxy",
      particleCount: 48000,
      scale: 4.5,
    });
    engine.updateAppearance({
      particleSize: 1.0,
      colorMode: "dual",
      primaryColor: "#3CC5F3",
      secondaryColor: "#A78BFA",
      brightness: 1.3,
      backgroundColor: "#0b0d11",
      blendMode: "additive",
    });
    void engine.initialize().then(() => {
      engine.setCameraView("isometric");
    });
    return () => {
      engine.dispose();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void listProjects()
      .then((list) => {
        if (!cancelled) setRecentProjects(list.slice(0, 4));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const triggerDiscover = (action: (typeof DISCOVER_SCENES)[number]["action"]) => {
    if (action === "4d") onOpen4D();
    else if (action === "learn") onOpenLearn4D();
    else if (action === "upload") onUploadImage();
    else onExplorePresets();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-studio-bg text-studio-text">
      <div className="mx-auto w-full max-w-[1360px] px-5 py-6 sm:px-8 sm:py-7 space-y-8">
        {/* Live Interactive Studio Stage (feels like opening a creative app, not a landing page) */}
        <section className="relative h-[320px] sm:h-[360px] w-full overflow-hidden rounded-[10px] border border-studio-border bg-[#0b0d11]">
          <canvas
            ref={stageCanvasRef}
            className="block h-full w-full touch-none outline-none"
            aria-label="Interactive 3D particle galaxy stage"
          />

          {/* Soft bottom studio scrim for readable docked controls */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0b0d11] via-[#0b0d11]/80 to-transparent" />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col sm:flex-row sm:items-end justify-between gap-4 p-5 sm:p-6">
            <div className="space-y-1">
              <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-white">
                Spatial Creative Studio
              </h1>
              <p className="text-[13px] text-studio-secondary">
                Drag to orbit · Move cursor to brush particles · Choose a photo or explore 4D space
              </p>
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center gap-2">
              <Button variant="primary" size="md" onClick={onUploadImage}>
                <IconUploadImage size={17} strokeWidth={1.9} />
                Upload Image
              </Button>
              <Button variant="secondary" size="md" onClick={onStartExample}>
                <IconCreate3D size={17} className="text-studio-accent" />
                Create in 3D
              </Button>
              <Button variant="secondary" size="md" onClick={onOpen4D}>
                <IconExplore4D size={17} className="text-studio-accent4d" />
                Explore 4D
              </Button>
              <Button variant="ghost" size="md" onClick={onOpenLearn4D}>
                <IconLearn4D size={17} />
                Learn 4D
              </Button>
            </div>
          </div>
        </section>

        {/* Discover — Real Mathematically Rendered Artwork Tiles */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight text-studio-text">
              Featured Experiments
            </h2>
            <button
              type="button"
              onClick={onExplorePresets}
              className="text-[12.5px] font-medium text-studio-secondary hover:text-studio-accent transition-colors"
            >
              Browse all presets
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DISCOVER_SCENES.map((scene) => (
              <button
                key={scene.id}
                type="button"
                onClick={() => triggerDiscover(scene.action)}
                className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 rounded-[8px]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[8px] border border-studio-border bg-[#0b0d12] transition-[border-color,transform] duration-200 group-hover:border-studio-borderLight group-hover:-translate-y-[1px]">
                  <ArtworkPreview kind={scene.art} />
                  <span
                    className={`absolute right-2 top-2 rounded-[4px] bg-[#0b0d12]/80 px-1.5 py-0.5 font-mono text-[10px] font-medium backdrop-blur-sm ${
                      scene.tag === "4D" ? "text-studio-accent4d" : "text-studio-accent"
                    }`}
                  >
                    {scene.tag}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-[13.5px] font-medium text-studio-text group-hover:text-white">
                    {scene.title}
                  </span>
                  <span className="text-[11.5px] text-studio-muted truncate">{scene.subtitle}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Recent Local Projects — Real Thumbnails with Procedural Artwork Fallback */}
        <section className="space-y-3.5 pb-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight text-studio-text">
              Recent Projects
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onStartExample}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-studio-secondary hover:text-studio-text transition-colors"
              >
                <IconPlus size={14} /> New scene
              </button>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="text-[12.5px] font-medium text-studio-secondary hover:text-studio-accent transition-colors"
              >
                Open Library
              </button>
            </div>
          </div>

          {recentProjects.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={onUploadImage}
                className="group flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-studio-borderLight bg-studio-panel/60 text-studio-secondary transition-colors hover:border-studio-accent/60 hover:text-studio-text"
              >
                <IconUploadImage size={22} className="text-studio-accent" />
                <span className="text-[13px] font-medium">Start with an image</span>
              </button>
              <button
                type="button"
                onClick={onOpen4D}
                className="group flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-studio-borderLight bg-studio-panel/60 text-studio-secondary transition-colors hover:border-studio-accent4d/60 hover:text-studio-text"
              >
                <IconExplore4D size={22} className="text-studio-accent4d" />
                <span className="text-[13px] font-medium">Launch a 4D Tesseract</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentProjects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProject(p.id)}
                  className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 rounded-[8px]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-[8px] border border-studio-border bg-[#0b0d12] transition-[border-color,transform] duration-200 group-hover:border-studio-borderLight group-hover:-translate-y-[1px]">
                    {p.thumbnailDataUrl && p.thumbnailDataUrl.length > 200 ? (
                      <img
                        src={p.thumbnailDataUrl}
                        alt={p.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ArtworkPreview kind={guessArtworkForMode(p.mode)} />
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13.5px] font-medium text-studio-text">
                      {p.name}
                    </span>
                    <span className="font-mono text-[11px] text-studio-muted shrink-0">
                      {new Date(p.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-studio-muted">
                    3D · {p.mode} · {p.particleCount.toLocaleString()} dots
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
