import React from "react";

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  accent4d?: boolean;
  onChange: (value: number) => void;
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.01,
  suffix = "",
  accent4d = false,
  onChange,
}: SliderRowProps) {
  const display =
    step >= 1 ? Math.round(value).toString() : value.toFixed(step < 0.05 ? 2 : 1);
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  const style = {
    "--slider-pct": `${pct}%`,
    "--slider-color": accent4d ? "#a78bfa" : "#3cc5f3",
  } as React.CSSProperties;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-studio-secondary">{label}</span>
        <span className="font-mono text-[11.5px] text-studio-text tabular-nums">
          {display}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider"
        style={style}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleRow({ label, checked, onChange }: ToggleRowProps) {
  return (
    <label className="flex items-center justify-between gap-3 cursor-pointer py-1 select-none group">
      <span className="text-[12.5px] font-medium text-studio-secondary group-hover:text-studio-text transition-colors">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 ${
          checked ? "bg-studio-accent" : "bg-[#2a3140]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full shadow-sm transition-transform duration-150 ${
            checked ? "translate-x-[16px] bg-[#061016]" : "translate-x-[2px] bg-[#a4adbd]"
          }`}
        />
      </button>
    </label>
  );
}

interface SectionProps {
  title: string;
  onReset?: () => void;
  children: React.ReactNode;
}

export function Section({ title, onReset, children }: SectionProps) {
  return (
    <div className="space-y-3 border-b border-studio-border/80 pb-4 last:border-b-0">
      <div className="flex items-center justify-between">
        <h3 className="text-[12px] font-semibold text-studio-text/90 tracking-[-0.01em]">
          {title}
        </h3>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="text-[11px] font-medium text-studio-muted hover:text-studio-accent transition-colors"
          >
            Reset
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

interface SelectRowProps<T extends string> {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

export function SelectRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: SelectRowProps<T>) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12.5px] font-medium text-studio-secondary shrink-0">{label}</span>
      <select
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-8 max-w-[168px] flex-1 rounded-[6px] border border-studio-border bg-studio-elevated px-2.5 text-[12.5px] text-studio-text outline-none transition-colors hover:border-studio-borderLight focus:border-studio-accent"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
