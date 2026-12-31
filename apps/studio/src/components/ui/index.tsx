import React from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-studio-accent text-[#071016] font-semibold shadow-accent border border-white/15 hover:bg-studio-accentHover active:bg-studio-accentPressed active:translate-y-[0.5px]",
  secondary:
    "bg-studio-surface text-studio-text font-medium border border-studio-border shadow-control hover:bg-studio-hover hover:border-studio-borderLight active:bg-studio-active active:translate-y-[0.5px]",
  ghost:
    "bg-transparent text-studio-secondary font-medium border border-transparent hover:bg-studio-hover hover:text-studio-text active:bg-studio-active",
  destructive:
    "bg-studio-danger/10 text-[#F28B8B] font-medium border border-studio-danger/35 hover:bg-studio-danger/20 hover:border-studio-danger/55 active:translate-y-[0.5px]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-9 px-3.5 text-[14px] gap-2 rounded-lg",
  lg: "h-11 px-5 text-[15px] gap-2.5 rounded-xl",
};

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  fullWidth = false,
  className = "",
  disabled,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center whitespace-nowrap select-none transition-[background-color,border-color,color,transform,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-studio-bg disabled:opacity-40 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: "sm" | "md";
  label: string;
}

export function IconButton({
  active = false,
  size = "md",
  label,
  title,
  className = "",
  children,
  type = "button",
  ...rest
}: IconButtonProps) {
  const dim = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-lg";
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center justify-center select-none border transition-[background-color,border-color,color,transform,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 disabled:opacity-35 disabled:pointer-events-none active:translate-y-[0.5px] ${dim} ${
        active
          ? "bg-studio-accent/15 border-studio-accent/45 text-studio-accent"
          : "bg-transparent border-transparent text-studio-secondary hover:bg-studio-hover hover:text-studio-text"
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface ToolbarButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  label: string;
  showLabel?: boolean;
}

export function ToolbarButton({
  active = false,
  label,
  showLabel = false,
  className = "",
  children,
  type = "button",
  ...rest
}: ToolbarButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border select-none transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 active:translate-y-[0.5px] ${
        showLabel ? "px-3 text-[13px] font-medium" : "w-9"
      } ${
        active
          ? "bg-studio-accent/15 border-studio-accent/45 text-studio-accent"
          : "bg-transparent border-transparent text-studio-secondary hover:bg-studio-hover hover:text-studio-text"
      } ${className}`}
      {...rest}
    >
      {children}
      {showLabel && <span>{label}</span>}
    </button>
  );
}

export interface NavigationButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export function NavigationButton({
  active = false,
  className = "",
  children,
  type = "button",
  ...rest
}: NavigationButtonProps) {
  return (
    <button
      type={type}
      aria-current={active ? "page" : undefined}
      className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-[14px] font-medium select-none transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 active:translate-y-[0.5px] ${
        active
          ? "bg-studio-surface border-studio-borderLight text-studio-text shadow-control"
          : "bg-transparent border-transparent text-studio-secondary hover:bg-studio-hover/70 hover:text-studio-text"
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  options: Array<SegmentedOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = "sm",
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-lg border border-studio-border bg-studio-bg p-0.5 shadow-inner"
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium select-none transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 ${
              size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[13px]"
            } ${
              active
                ? "bg-studio-surface text-studio-text shadow-control border border-studio-borderLight/70"
                : "border border-transparent text-studio-muted hover:text-studio-secondary"
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface PanelHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function PanelHeader({ title, subtitle, action }: PanelHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-studio-border px-4 py-3">
      <div className="min-w-0">
        <h2 className="text-[14px] font-semibold tracking-tight text-studio-text truncate">
          {title}
        </h2>
        {subtitle && <p className="text-[12px] text-studio-muted truncate">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
