import { useStudioStore, type NavSection, type UiMode } from "../stores/useStudioStore";
import { Button, IconButton, NavigationButton, SegmentedControl } from "./ui";
import { IconLibrary, IconRedo, IconSave, IconUndo } from "./ui/icons";

interface TopBarProps {
  onSaveProject: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; accent4d?: boolean }> = [
  { id: "home", label: "Home" },
  { id: "create", label: "3D Studio" },
  { id: "studio4d", label: "4D Studio", accent4d: true },
  { id: "learn4d", label: "Learn 4D", accent4d: true },
  { id: "animate", label: "Animate" },
  { id: "export", label: "Export" },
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

  const isHome = navSection === "home";
  const is4D = navSection === "studio4d" || navSection === "learn4d";

  return (
    <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-studio-border bg-studio-panel px-4 gap-3">
      {/* Left: Brand mark + contextual project title */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <button
          type="button"
          onClick={() => setNavSection("home")}
          className="flex items-center gap-2 rounded-[6px] py-1 pr-1.5 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/55"
          title="PXL3D Home"
        >
          <img src="/icon.svg" alt="PXL3D" className="h-6 w-6 rounded-[5px]" />
          <span className="text-[14.5px] font-semibold tracking-tight text-studio-text">
            {is4D ? "PXL4D" : "PXL3D"}
          </span>
        </button>

        {!isHome && (
          <>
            <span className="hidden xl:inline h-4 w-px bg-studio-borderLight" aria-hidden="true" />
            <input
              type="text"
              value={project.name}
              onChange={(e) => renameProject(e.target.value)}
              aria-label="Project name"
              className="hidden xl:block h-7 w-44 truncate rounded-[5px] bg-transparent px-1.5 text-[13px] font-medium text-studio-secondary hover:bg-studio-surface hover:text-studio-text focus:bg-studio-surface focus:text-studio-text focus:outline-none"
            />
            <span
              className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-medium text-studio-muted"
              title="Autosaves locally in your browser"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  saveStatus === "saved"
                    ? "bg-emerald-400"
                    : saveStatus === "saving"
                      ? "bg-amber-400"
                      : "bg-studio-accent"
                }`}
              />
              {saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving…" : "Unsaved"}
            </span>
          </>
        )}
      </div>

      {/* Center: Clean workspace navigation */}
      <nav aria-label="Primary navigation" className="hidden md:flex shrink-0 items-center gap-1">
        {NAV_ITEMS.map((item) => (
          <NavigationButton
            key={item.id}
            active={navSection === item.id}
            accent4d={item.accent4d}
            onClick={() => setNavSection(item.id)}
          >
            {item.label}
          </NavigationButton>
        ))}
      </nav>

      {/* Right: Studio actions */}
      <div className="flex shrink-0 items-center gap-2">
        {!isHome && (
          <div className="hidden sm:block">
            <SegmentedControl<UiMode>
              value={uiMode}
              onChange={setUiMode}
              ariaLabel="Interface mode"
              options={[
                { value: "simple", label: "Simple" },
                { value: "advanced", label: "Advanced" },
              ]}
            />
          </div>
        )}

        {!isHome && !is4D && (
          <div className="hidden lg:flex items-center gap-0.5 border-l border-studio-border pl-2">
            <IconButton
              label="Undo (Ctrl/Cmd+Z)"
              size="sm"
              disabled={historyLen === 0}
              onClick={onUndo}
            >
              <IconUndo size={17} />
            </IconButton>
            <IconButton
              label="Redo (Ctrl/Cmd+Shift+Z)"
              size="sm"
              disabled={futureLen === 0}
              onClick={onRedo}
            >
              <IconRedo size={17} />
            </IconButton>
          </div>
        )}

        <IconButton
          label="Project Library"
          size="sm"
          onClick={() => setActiveDialog("library")}
        >
          <IconLibrary size={17} />
        </IconButton>

        {!isHome && (
          <Button
            variant="primary"
            size="sm"
            onClick={onSaveProject}
            title="Save project (Ctrl/Cmd+S)"
          >
            <IconSave size={16} strokeWidth={1.9} />
            <span className="hidden sm:inline">Save</span>
          </Button>
        )}
      </div>
    </header>
  );
}
