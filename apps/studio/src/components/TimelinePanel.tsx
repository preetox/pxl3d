import { Pause, Play, Repeat, RotateCcw, Square, X } from "lucide-react";
import { useStudioStore } from "../stores/useStudioStore";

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
    <div className="flex h-44 shrink-0 flex-col border-t border-studio-border bg-studio-panel">
      {/* Timeline Header */}
      <div className="flex h-9 items-center justify-between border-b border-studio-border px-3 gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (playing ? onPause() : onPlay())}
            aria-label={playing ? "Pause Timeline" : "Play Timeline"}
            className="flex h-6 w-6 items-center justify-center rounded bg-studio-accent text-studio-bg hover:bg-studio-accentHover"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop Timeline"
            className="flex h-6 w-6 items-center justify-center rounded border border-studio-border text-studio-muted hover:text-studio-text"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setTimeline({ ...timeline, loop: !timeline.loop })}
            title="Loop Playback"
            className={`flex h-6 w-6 items-center justify-center rounded border ${
              timeline.loop
                ? "border-studio-accent text-studio-accent bg-studio-accent/10"
                : "border-studio-border text-studio-muted"
            }`}
          >
            <Repeat className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setTimeline({ ...timeline, reverse: !timeline.reverse })}
            title="Reverse Playback"
            className={`flex h-6 w-6 items-center justify-center rounded border ${
              timeline.reverse
                ? "border-studio-accent text-studio-accent bg-studio-accent/10"
                : "border-studio-border text-studio-muted"
            }`}
          >
            <RotateCcw className="h-3 w-3" />
          </button>

          <span className="ml-2 font-mono text-[11px] tabular-nums text-studio-text">
            {time.toFixed(2)}s{" "}
            <span className="text-studio-muted">/ {timeline.duration.toFixed(1)}s</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <label className="hidden sm:flex items-center gap-1.5 text-[10px] text-studio-muted">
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
              className="h-5 w-12 rounded border border-studio-border bg-studio-surface px-1 font-mono text-[10px] text-studio-text"
            />
          </label>
          <button
            type="button"
            onClick={() => setTimelineOpen(false)}
            aria-label="Close Timeline"
            className="text-studio-muted hover:text-studio-text"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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
