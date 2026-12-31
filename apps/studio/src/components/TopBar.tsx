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
import { useStudioStore, type NavSection, type UiMode } from "../stores/useStudioStore";
import { Button, IconButton, NavigationButton, SegmentedControl } from "./ui";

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
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-studio-border bg-studio-panel px-3 sm:px-4 gap-3">
      {/* Left: Brand, editable project name & save indicator */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setNavSection("home")}
          className="flex items-center gap-2.5 shrink-0 rounded-lg p-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60"
          title="Back to Home"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-borderLight bg-studio-surface shadow-control">
            <img src="/icon.svg" alt="PXL3D" className="h-6 w-6 rounded" />
          </div>
          <span className="hidden sm:inline text-[15px] font-semibold tracking-tight text-studio-text">
            PXL3D
          </span>
        </button>

        <span className="hidden sm:inline h-5 w-px bg-studio-border" aria-hidden="true" />

        <input
          type="text"
          value={project.name}
          onChange={(e) => renameProject(e.target.value)}
          aria-label="Project name"
          className="h-8 min-w-0 flex-1 max-w-[140px] sm:max-w-[190px] truncate rounded-lg border border-transparent bg-transparent px-2 text-[14px] font-medium text-studio-text transition-colors hover:border-studio-border hover:bg-studio-surface focus:border-studio-accent focus:bg-studio-surface focus:outline-none focus:ring-2 focus:ring-studio-accent/30"
        />

        <span
          className="hidden xl:inline-flex items-center gap-1.5 rounded-md border border-studio-border bg-studio-bg px-2.5 py-1 text-[12px] font-medium text-studio-secondary"
          title="Changes autosave locally in your browser"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              saveStatus === "saved"
                ? "bg-emerald-400"
                : saveStatus === "saving"
                  ? "bg-amber-400"
                  : "bg-studio-accent"
            }`}
          />
          {saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving…" : "Unsaved"}
        </span>
      </div>

      {/* Center: Primary 4-item navigation */}
      <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = navSection === item.id;
          return (
            <NavigationButton
              key={item.id}
              active={active}
              onClick={() => setNavSection(item.id)}
            >
              <Icon
                className={`h-[18px] w-[18px] ${active ? "text-studio-accent" : "text-studio-muted"}`}
                strokeWidth={1.85}
              />
              <span>{item.label}</span>
            </NavigationButton>
          );
        })}
      </nav>

      {/* Right: Mode switch, Undo/Redo, Library, Save */}
      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden sm:block">
          <SegmentedControl<UiMode>
            value={uiMode}
            onChange={setUiMode}
            ariaLabel="Interface mode"
            options={[
              { value: "simple", label: "Simple" },
              {
                value: "advanced",
                label: "Advanced",
                icon: <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.85} />,
              },
            ]}
          />
        </div>

        <div className="hidden lg:flex items-center gap-0.5 border-l border-studio-border pl-2">
          <IconButton
            label="Undo (Ctrl/Cmd+Z)"
            size="sm"
            disabled={historyLen === 0}
            onClick={onUndo}
          >
            <Undo2 className="h-[18px] w-[18px]" strokeWidth={1.85} />
          </IconButton>
          <IconButton
            label="Redo (Ctrl/Cmd+Shift+Z)"
            size="sm"
            disabled={futureLen === 0}
            onClick={onRedo}
          >
            <Redo2 className="h-[18px] w-[18px]" strokeWidth={1.85} />
          </IconButton>
        </div>

        <IconButton
          label="Saved projects"
          size="sm"
          onClick={() => setActiveDialog("library")}
        >
          <FolderOpen className="h-[18px] w-[18px]" strokeWidth={1.85} />
        </IconButton>

        <Button
          variant="primary"
          size="sm"
          onClick={onSaveProject}
          title="Save project (Ctrl/Cmd+S)"
        >
          <Save className="h-[17px] w-[17px]" strokeWidth={2} />
          <span className="hidden sm:inline">Save</span>
        </Button>
      </div>
    </header>
  );
}
