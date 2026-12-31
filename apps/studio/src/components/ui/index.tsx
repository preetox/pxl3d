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
    "bg-studio-accent text-[#061016] font-semibold shadow-accent hover:bg-studio-accentHover active:bg-studio-accentPressed active:translate-y-[0.5px]",
  secondary:
    "bg-studio-elevated text-studio-text font-medium border border-studio-borderLight shadow-control hover:bg-studio-hover hover:border-[#424b5e] active:bg-studio-active active:translate-y-[0.5px]",
  ghost:
    "bg-transparent text-studio-secondary font-medium hover:text-studio-text hover:bg-studio-hover/80 active:bg-studio-active",
  destructive:
    "bg-studio-danger/12 text-[#F38C8C] font-medium border border-studio-danger/35 hover:bg-studio-danger/22 active:translate-y-[0.5px]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12.5px] gap-1.5 rounded-[6px]",
  md: "h-9 px-3.5 text-[13px] gap-2 rounded-[6px]",
  lg: "h-10 px-4.5 text-[14px] gap-2 rounded-[7px]",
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
      className={`inline-flex items-center justify-center whitespace-nowrap select-none transition-[background-color,border-color,color,transform,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 disabled:opacity-35 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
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
  const dim = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center justify-center select-none rounded-[6px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 disabled:opacity-30 disabled:pointer-events-none ${dim} ${
        active
          ? "bg-studio-accent/18 text-studio-accent"
          : "bg-transparent text-studio-secondary hover:bg-studio-hover hover:text-studio-text"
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
      className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 ${
        showLabel ? "px-2.5 text-[12.5px] font-medium" : "w-8"
      } ${
        active
          ? "bg-studio-accent/16 text-studio-accent"
          : "bg-transparent text-studio-secondary hover:bg-studio-hover hover:text-studio-text"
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
  accent4d?: boolean;
}

export function NavigationButton({
  active = false,
  accent4d = false,
  className = "",
  children,
  type = "button",
  ...rest
}: NavigationButtonProps) {
  const activeStyle = accent4d
    ? "bg-studio-accent4d/14 text-studio-text"
    : "bg-studio-elevated text-studio-text";
  return (
    <button
      type={type}
      aria-current={active ? "page" : undefined}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-3 text-[13px] font-medium select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 ${
        active
          ? activeStyle
          : "bg-transparent text-studio-secondary hover:bg-studio-hover/70 hover:text-studio-text"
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
      className="inline-flex items-center rounded-[7px] bg-studio-bg/90 p-0.5 border border-studio-border"
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[5px] font-medium select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55 ${
              size === "sm" ? "h-6.5 px-2.5 text-[11.5px] py-1" : "h-7.5 px-3 text-[12.5px] py-1"
            } ${
              active
                ? "bg-studio-elevated text-studio-text shadow-control"
                : "text-studio-muted hover:text-studio-secondary"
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
        {subtitle && <p className="text-[11.5px] text-studio-muted truncate">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
