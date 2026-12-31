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
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-studio-muted">{label}</span>
        <span className="font-mono text-studio-text tabular-nums">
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
    <label className="flex items-center justify-between cursor-pointer py-0.5 select-none">
      <span className="text-[11px] text-studio-muted">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
          checked ? "bg-studio-accent" : "bg-studio-border"
        }`}
      >
        <span
          className={`inline-block h-3 w-3 transform rounded-full bg-studio-bg transition-transform ${
            checked ? "translate-x-3.5" : "translate-x-0.5"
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
    <div className="space-y-2.5 border-b border-studio-border/80 pb-3.5">
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-studio-muted/90">
          {title}
        </h3>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="text-[10px] text-studio-muted hover:text-studio-accent transition-colors"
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
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] text-studio-muted shrink-0">{label}</span>
      <select
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-7 max-w-[160px] rounded border border-studio-border bg-studio-surface px-2 text-[11px] text-studio-text outline-none focus:border-studio-accent"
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
