import {
  Download,
  Film,
  FolderOpen,
  Home,
  Redo2,
  Save,
  SlidersHorizontal,
  Sparkles,
  Undo2,
} from "lucide-react";
import { useStudioStore, type NavSection } from "../stores/useStudioStore";

interface TopBarProps {
  onSaveProject: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "create", label: "Create", icon: Sparkles },
  { id: "animate", label: "Animate", icon: Film },
  { id: "export", label: "Export", icon: Download },
];

export function TopBar({ onSaveProject, onUndo, onRedo }: TopBarProps) {
  const project = useStudioStore((s) => s.project);
  const saveStatus = useStudioStore((s) => s.saveStatus);
  const historyLen = useStudioStore((s) => s.history.length);
  const futureLen = useStudioStore((s) => s.future.length);
  const navSection = useStudioStore((s) => s.navSection);
  const uiMode = useStudioStore((s) => s.uiMode);
  const renameProject = useStudioStore((s) => s.renameProject);
  const setNavSection = useStudioStore((s) => s.setNavSection);
  const setUiMode = useStudioStore((s) => s.setUiMode);
  const setActiveDialog = useStudioStore((s) => s.setActiveDialog);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-studio-border bg-studio-panel px-3 gap-2">
      {/* Left: Brand & Project Name */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setNavSection("home")}
          className="flex items-center gap-2 shrink-0 hover:opacity-90"
          title="Go to Home"
        >
          <img src="/icon.svg" alt="PXL3D" className="h-6 w-6 rounded" />
          <span className="text-sm font-semibold tracking-tight text-studio-text hidden sm:inline">
            PXL3D
          </span>
        </button>
        <span className="text-studio-border hidden sm:inline">/</span>
        <input
          type="text"
          value={project.name}
          onChange={(e) => renameProject(e.target.value)}
          aria-label="Project name"
          className="h-7 min-w-0 flex-1 max-w-[140px] sm:max-w-[180px] truncate rounded bg-transparent px-1.5 text-xs font-medium text-studio-text hover:bg-studio-surface focus:bg-studio-surface focus:outline-none focus:ring-1 focus:ring-studio-accent"
        />
        <span
          className="hidden lg:inline-flex items-center gap-1.5 rounded border border-studio-border/80 bg-studio-surface px-2 py-0.5 text-[10px] text-studio-muted"
          title="Autosaves quietly in your browser"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              saveStatus === "saved"
                ? "bg-emerald-400"
                : saveStatus === "saving"
                  ? "bg-amber-400"
                  : "bg-sky-400"
            }`}
          />
          {saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving..." : "Unsaved"}
        </span>
      </div>

      {/* Center: Primary 4-item navigation (desktop/tablet) */}
      <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = navSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setNavSection(item.id)}
              className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                active
                  ? "bg-studio-accent/15 text-studio-accent"
                  : "text-studio-muted hover:bg-studio-hover hover:text-studio-text"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Mode switch, Undo/Redo, Save, Library */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Simple / Advanced toggle */}
        <div
          className="hidden sm:flex items-center rounded-md border border-studio-border bg-studio-surface p-0.5"
          role="group"
          aria-label="Interface mode"
        >
          <button
            type="button"
            onClick={() => setUiMode("simple")}
            className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
              uiMode === "simple"
                ? "bg-studio-accent text-studio-bg"
                : "text-studio-muted hover:text-studio-text"
            }`}
          >
            Simple
          </button>
          <button
            type="button"
            onClick={() => setUiMode("advanced")}
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
              uiMode === "advanced"
                ? "bg-studio-accent text-studio-bg"
                : "text-studio-muted hover:text-studio-text"
            }`}
          >
            <SlidersHorizontal className="h-2.5 w-2.5" />
            Advanced
          </button>
        </div>

        <button
          type="button"
          onClick={onUndo}
          disabled={historyLen === 0}
          title="Undo (Ctrl/Cmd+Z)"
          aria-label="Undo"
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text disabled:opacity-35 disabled:pointer-events-none"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={futureLen === 0}
          title="Redo (Ctrl/Cmd+Shift+Z)"
          aria-label="Redo"
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text disabled:opacity-35 disabled:pointer-events-none"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveDialog("library")}
          title="Saved Projects"
          aria-label="Saved Projects"
          className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text"
        >
          <FolderOpen className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onSaveProject}
          title="Save Project (Ctrl/Cmd+S)"
          className="flex h-7 items-center gap-1 rounded border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text hover:border-studio-accent/60 hover:bg-studio-hover transition-colors"
        >
          <Save className="h-3.5 w-3.5 text-studio-accent" />
          <span className="hidden sm:inline">Save</span>
        </button>
      </div>
    </header>
  );
}
