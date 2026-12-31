import React from "react";

export interface CreativeIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number;
}

function Svg({
  size = 18,
  strokeWidth = 1.7,
  className = "",
  children,
  ...rest
}: CreativeIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Viewfinder corners framing floating pixel dots */
export function IconUploadImage(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 9V6a2 2 0 0 1 2-2h3" />
      <path d="M15 4h3a2 2 0 0 1 2 2v3" />
      <path d="M20 15v3a2 2 0 0 1-2 2h-3" />
      <path d="M9 20H6a2 2 0 0 1-2-2v-3" />
      <circle cx="9.5" cy="9.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="9.5" r="1" fill="currentColor" stroke="none" opacity="0.65" />
      <circle cx="9.5" cy="14.5" r="1" fill="currentColor" stroke="none" opacity="0.65" />
      <circle cx="14.5" cy="14.5" r="1.4" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Isometric particle cube with glowing vertex dots */
export function IconCreate3D(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.5 19.5 7.8v8.4L12 20.5l-7.5-4.3V7.8L12 3.5Z" />
      <path d="M12 12 19.5 7.8M12 12 4.5 7.8M12 12v8.5" opacity="0.55" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="3.5" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** True nested Tesseract hypercube mark */
export function IconExplore4D(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" opacity="0.7" />
      <rect x="8.2" y="8.2" width="7.6" height="7.6" rx="0.8" />
      <path d="M3.5 3.5 8.2 8.2M20.5 3.5 15.8 8.2M20.5 20.5 15.8 15.8M3.5 20.5 8.2 15.8" opacity="0.55" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Prism exhibition book radiating dimensional arcs */
export function IconLearn4D(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M3 7.5c3-1.2 6-1.2 9 .8 3-2 6-2 9-.8v10.8c-3-1.2-6-1.2-9 .8-3-2-6-2-9-.8V7.5Z" />
      <path d="M12 8.3v10.8" opacity="0.55" />
      <circle cx="12" cy="4.2" r="1.2" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Layered geometric formation + orbiting particle */
export function IconShapes(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="m12 3 8 4.8-8 4.8-8-4.8L12 3Z" />
      <path d="m4 12.2 8 4.8 8-4.8" opacity="0.65" />
      <path d="m4 16.4 8 4.6 8-4.6" opacity="0.4" />
    </Svg>
  );
}

/** 3x3 precision particle constellation preset mark */
export function IconPresets(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <circle cx="6.5" cy="6.5" r="1.3" fill="currentColor" stroke="none" opacity="0.55" />
      <circle cx="12" cy="6.5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none" opacity="0.45" />
      <circle cx="6.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="12" r="1.4" fill="currentColor" stroke="none" opacity="0.8" />
      <circle cx="6.5" cy="17.5" r="1.1" fill="currentColor" stroke="none" opacity="0.45" />
      <circle cx="12" cy="17.5" r="1.4" fill="currentColor" stroke="none" opacity="0.8" />
      <circle cx="17.5" cy="17.5" r="1.7" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Concentric chromatic rings with offset spectrum dot */
export function IconColor(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.2" opacity="0.7" />
      <circle cx="10.2" cy="10.2" r="3.2" />
      <circle cx="15.2" cy="14.8" r="1.7" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Bursting radial particle star spark */
export function IconEffects(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <path d="m5.8 5.8 2.8 2.8M15.4 15.4l2.8 2.8M18.2 5.8l-2.8 2.8M8.6 15.4l-2.8 2.8" opacity="0.55" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Magnetic orbital field lines with particles */
export function IconPhysics(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-32 12 12)" opacity="0.7" />
      <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(32 12 12)" opacity="0.7" />
      <circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none" />
      <circle cx="18.6" cy="7.9" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Scrubber timeline with diamond keyframes */
export function IconTimeline(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M3 7h18M3 12h18M3 17h18" opacity="0.4" />
      <path d="M9 4v16" opacity="0.8" />
      <path d="m14.5 9.6 2.4 2.4-2.4 2.4-2.4-2.4 2.4-2.4Z" fill="currentColor" stroke="none" />
      <path d="m9 4.6 2 2-2 2-2-2 2-2Z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Minimal drafting save cartridge */
export function IconSave(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4Z" />
      <path d="M8 4v5h7V4" opacity="0.65" />
      <circle cx="12" cy="14.8" r="1.8" />
    </Svg>
  );
}

/** Stacked layered scene plates */
export function IconLibrary(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="8" width="13" height="12" rx="1.5" />
      <path d="M7.5 8V6a2 2 0 0 1 2-2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-1" opacity="0.6" />
      <circle cx="8.5" cy="12.5" r="1.1" fill="currentColor" stroke="none" />
      <path d="m7 17 3.2-2.6 2.5 2 2-1.6" opacity="0.7" />
    </Svg>
  );
}

export function IconUndo(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M7 9H4V6" />
      <path d="M4.6 9A8 8 0 1 1 7.2 18.6" />
    </Svg>
  );
}

export function IconRedo(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M17 9h3V6" />
      <path d="M19.4 9A8 8 0 1 0 16.8 18.6" />
    </Svg>
  );
}

export function IconPlay(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M7.5 5.2v13.6L19 12 7.5 5.2Z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconPause(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconReset(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 11.5A7.5 7.5 0 1 1 7 17.6" />
      <path d="M4.5 7v4.5H9" />
    </Svg>
  );
}

export function IconFocus(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3" />
      <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconGrid(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 9h16M4 15h16M9 4v16M15 4v16" opacity="0.7" />
      <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconAxes(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 12V4.5M12 12l6.5 3.8M12 12l-6.5 3.8" />
      <circle cx="12" cy="4" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="19" cy="16.1" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="5" cy="16.1" r="1.3" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconAudio(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 10v4M8.5 7v10M12.5 4.5v15M16.5 8v8M20.5 10.5v3" />
    </Svg>
  );
}

export function IconFullscreen(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Svg>
  );
}

export function IconSlice(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1.5" opacity="0.4" />
      <path d="M2.5 12h19" strokeWidth="2.1" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconDownload(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
      <path d="M5 19h14" opacity="0.65" />
    </Svg>
  );
}

export function IconUpload(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5" />
      <path d="M5 19h14" opacity="0.65" />
    </Svg>
  );
}

export function IconHome(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10.8 12 4l8 6.8V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.2Z" />
      <circle cx="12" cy="13.5" r="1.7" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconPlus(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

export function IconClose(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Svg>
  );
}

export function IconCheck(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" opacity="0.45" />
      <path d="m8.5 12.2 2.4 2.4 4.8-5" />
    </Svg>
  );
}

export function IconPrev(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="m14.5 6.5-5.5 5.5 5.5 5.5" />
    </Svg>
  );
}

export function IconNext(props: CreativeIconProps) {
  return (
    <Svg {...props}>
      <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />
    </Svg>
  );
}
