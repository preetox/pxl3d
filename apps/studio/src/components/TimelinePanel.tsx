import { Pause, Play, Repeat, RotateCcw, Square, X } from "lucide-react";
import { useStudioStore } from "../stores/useStudioStore";
import { Button, IconButton } from "./ui";

interface TimelinePanelProps {
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onSeek: (time: number) => void;
}

export function TimelinePanel({ onPlay, onPause, onStop, onSeek }: TimelinePanelProps) {
  const timeline = useStudioStore((s) => s.project.timeline);
  const setTimeline = useStudioStore((s) => s.setTimeline);
  const time = useStudioStore((s) => s.timelineTime);
  const playing = useStudioStore((s) => s.timelinePlaying);
  const setTimelineOpen = useStudioStore((s) => s.setTimelineOpen);

  const pct = timeline.duration > 0 ? (time / timeline.duration) * 100 : 0;

  return (
    <div className="flex h-48 shrink-0 flex-col border-t border-studio-border bg-studio-panel">
      {/* Timeline Header */}
      <div className="flex h-12 items-center justify-between border-b border-studio-border px-4 gap-2">
        <div className="flex items-center gap-1.5">
          <Button
            variant="primary"
            size="sm"
            onClick={() => (playing ? onPause() : onPlay())}
            aria-label={playing ? "Pause Timeline" : "Play Timeline"}
          >
            {playing ? (
              <Pause className="h-4 w-4" strokeWidth={2} />
            ) : (
              <Play className="h-4 w-4" strokeWidth={2} />
            )}
            <span className="hidden sm:inline">{playing ? "Pause" : "Play"}</span>
          </Button>
          <IconButton label="Stop timeline" size="sm" onClick={onStop}>
            <Square className="h-[17px] w-[17px]" strokeWidth={1.85} />
          </IconButton>
          <IconButton
            label="Loop playback"
            size="sm"
            active={timeline.loop}
            onClick={() => setTimeline({ ...timeline, loop: !timeline.loop })}
          >
            <Repeat className="h-[17px] w-[17px]" strokeWidth={1.85} />
          </IconButton>
          <IconButton
            label="Reverse playback"
            size="sm"
            active={timeline.reverse}
            onClick={() => setTimeline({ ...timeline, reverse: !timeline.reverse })}
          >
            <RotateCcw className="h-[17px] w-[17px]" strokeWidth={1.85} />
          </IconButton>

          <span className="ml-2 rounded-md border border-studio-border bg-studio-bg px-2 py-1 font-mono text-[12px] tabular-nums text-studio-text">
            {time.toFixed(2)}s{" "}
            <span className="text-studio-muted">/ {timeline.duration.toFixed(1)}s</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <label className="hidden sm:flex items-center gap-2 text-[12px] font-medium text-studio-secondary">
            <span>Duration</span>
            <input
              type="number"
              min={1}
              max={120}
              value={timeline.duration}
              onChange={(e) =>
                setTimeline({
                  ...timeline,
                  duration: Math.max(1, Math.min(120, Number(e.target.value) || 10)),
                })
              }
              className="h-8 w-14 rounded-lg border border-studio-border bg-studio-surface px-2 font-mono text-[12px] text-studio-text outline-none focus:border-studio-accent"
            />
          </label>
          <IconButton label="Close timeline" size="sm" onClick={() => setTimelineOpen(false)}>
            <X className="h-[18px] w-[18px]" strokeWidth={1.85} />
          </IconButton>
        </div>
      </div>

      {/* Tracks Area */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
        {/* Interactive scrubber */}
        <div className="flex items-center gap-3">
          <div className="w-28 text-[10px] font-mono text-studio-muted">PLAYHEAD</div>
          <div className="relative flex-1">
            <input
              type="range"
              className="studio-slider"
              min={0}
              max={timeline.duration}
              step={0.02}
              value={time}
              aria-label="Timeline playhead"
              onChange={(e) => onSeek(parseFloat(e.target.value))}
            />
          </div>
        </div>

        {timeline.tracks.map((track, idx) => (
          <div key={track.id} className="flex items-center gap-3">
            <label className="flex w-28 items-center gap-1.5 text-[11px] text-studio-muted truncate cursor-pointer">
              <input
                type="checkbox"
                checked={track.enabled}
                onChange={(e) => {
                  const tracks = [...timeline.tracks];
                  tracks[idx] = { ...track, enabled: e.target.checked };
                  setTimeline({ ...timeline, tracks });
                }}
                className="accent-sky-400"
              />
              <span className="truncate">{track.label}</span>
            </label>
            <div className="relative h-5 flex-1 rounded bg-studio-surface border border-studio-border/60 overflow-hidden">
              {/* Keyframe diamonds */}
              {track.keyframes.map((kf) => {
                const kp = timeline.duration > 0 ? (kf.time / timeline.duration) * 100 : 0;
                return (
                  <button
                    key={kf.id}
                    type="button"
                    onClick={() => onSeek(kf.time)}
                    title={`${kf.time.toFixed(2)}s = ${kf.value.toFixed(2)} (${kf.easing})`}
                    style={{ left: `${kp}%` }}
                    className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border ${
                      track.enabled
                        ? "border-studio-bg bg-studio-accent"
                        : "border-studio-bg bg-studio-muted/50"
                    }`}
                  />
                );
              })}
              {/* Playhead vertical line */}
              <div
                style={{ left: `${pct}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-sky-300/80"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
