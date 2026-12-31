import { ImagePlus, Sparkles, Wand2 } from "lucide-react";
import { Button } from "./ui";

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
      <div className="pointer-events-auto w-full max-w-[440px] rounded-2xl border border-studio-borderLight bg-[#121219]/95 p-7 shadow-panel backdrop-blur-lg">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-studio-borderLight bg-studio-surface shadow-control">
            <img src="/icon.svg" alt="PXL3D" className="h-8 w-8 rounded-md" />
          </div>
          <h1 className="text-[24px] font-semibold tracking-tight text-studio-text leading-snug">
            Turn Pixels Into Dimensions.
          </h1>
          <p className="text-[14px] leading-relaxed text-studio-secondary max-w-sm">
            Upload any photo to turn it into thousands of interactive 3D dots right in your browser.
            No 3D experience needed.
          </p>
        </div>

        <div className="mt-6 space-y-2.5">
          <Button variant="primary" size="lg" fullWidth onClick={onUploadImage}>
            <ImagePlus className="h-5 w-5" strokeWidth={2} />
            Upload an Image
          </Button>

          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="md" fullWidth onClick={onExplorePresets}>
              <Wand2 className="h-[18px] w-[18px] text-studio-accent" strokeWidth={1.85} />
              Explore Presets
            </Button>
            <Button variant="secondary" size="md" fullWidth onClick={onStartExample}>
              <Sparkles className="h-[18px] w-[18px] text-studio-accent" strokeWidth={1.85} />
              Try Example
            </Button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-studio-border pt-4 text-[12px] text-studio-muted">
          <span>1. Upload</span>
          <span aria-hidden="true">→</span>
          <span>2. Particles</span>
          <span aria-hidden="true">→</span>
          <span>3. Style</span>
          <span aria-hidden="true">→</span>
          <span>4. Play</span>
          <span aria-hidden="true">→</span>
          <span>5. Export</span>
        </div>
      </div>
    </div>
  );
}
