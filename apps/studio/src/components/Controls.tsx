import React from "react";

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.01,
  suffix = "",
  onChange,
}: SliderRowProps) {
  const display =
    step >= 1 ? Math.round(value).toString() : value.toFixed(step < 0.05 ? 2 : 1);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-studio-secondary">{label}</span>
        <span className="rounded bg-studio-bg px-1.5 py-0.5 font-mono text-[12px] text-studio-text tabular-nums border border-studio-border/80">
          {display}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider"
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
      <span className="text-[13px] font-medium text-studio-secondary group-hover:text-studio-text transition-colors">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 ${
          checked
            ? "bg-studio-accent border-studio-accent"
            : "bg-studio-bg border-studio-borderLight"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full shadow-sm transition-transform duration-150 ${
            checked ? "translate-x-[18px] bg-[#071016]" : "translate-x-[2px] bg-studio-secondary"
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
        <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-studio-muted">
          {title}
        </h3>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="rounded px-1.5 py-0.5 text-[12px] font-medium text-studio-muted hover:bg-studio-hover hover:text-studio-accent transition-colors"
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
      <span className="text-[13px] font-medium text-studio-secondary shrink-0">{label}</span>
      <select
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-9 max-w-[175px] flex-1 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[13px] text-studio-text shadow-control outline-none transition-colors hover:border-studio-borderLight focus:border-studio-accent focus:ring-2 focus:ring-studio-accent/30"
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
