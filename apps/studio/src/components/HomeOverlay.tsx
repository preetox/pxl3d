import { ImagePlus, Sparkles, Wand2 } from "lucide-react";

interface HomeOverlayProps {
  onUploadImage: () => void;
  onExplorePresets: () => void;
  onStartExample: () => void;
}

export function HomeOverlay({
  onUploadImage,
  onExplorePresets,
  onStartExample,
}: HomeOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
      <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-studio-border/90 bg-studio-panel/85 p-6 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col items-center text-center space-y-2">
          <img src="/icon.svg" alt="PXL3D" className="h-11 w-11 rounded-xl" />
          <h1 className="text-2xl font-semibold tracking-tight text-studio-text">
            Turn Pixels Into Dimensions.
          </h1>
          <p className="text-xs leading-relaxed text-studio-muted max-w-sm">
            Drop in any photo and reshape it into thousands of interactive 3D particles right in
            your browser. Private, fast, and no 3D experience required.
          </p>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onUploadImage}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-studio-accent px-4 py-2.5 text-sm font-semibold text-studio-bg shadow-sm hover:bg-studio-accentHover transition-colors"
          >
            <ImagePlus className="h-4 w-4" />
            Upload an Image
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExplorePresets}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 py-2 text-xs font-medium text-studio-text hover:border-studio-accent/60 hover:bg-studio-hover transition-colors"
            >
              <Wand2 className="h-3.5 w-3.5 text-studio-accent" />
              Explore Presets
            </button>
            <button
              type="button"
              onClick={onStartExample}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 py-2 text-xs font-medium text-studio-text hover:border-studio-accent/60 hover:bg-studio-hover transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-studio-accent" />
              Start with Example
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-studio-border/80 pt-3.5 text-[10px] text-studio-muted">
          <span>1. Upload</span>
          <span className="opacity-40">→</span>
          <span>2. Particles</span>
          <span className="opacity-40">→</span>
          <span>3. Style</span>
          <span className="opacity-40">→</span>
          <span>4. Play</span>
          <span className="opacity-40">→</span>
          <span>5. Export</span>
        </div>
      </div>
    </div>
  );
}
