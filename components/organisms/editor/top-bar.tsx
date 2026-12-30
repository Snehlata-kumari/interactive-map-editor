"use client";

import { BookOpen, Building2, Eye, Gauge, Moon, Sun, ChevronDown, ChevronRight, CircleHelp, Compass, ExternalLink, FileSpreadsheet,
  Plug, Table2, FolderOpen, ImageUp, Import, Keyboard, ListChecks, MapPinned, PanelLeft, PanelRight, Redo2, Search, Undo2 } from "lucide-react";
import { type ComponentProps, useRef } from "react";
import { Logo } from "@/components/atoms/logo";
import { Spinner } from "@/components/atoms/spinner";
import { BUTTON, GHOST, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Menu, MENU_ITEM } from "@/components/molecules/menu";
import { Tip } from "@/components/molecules/tooltip";
import { useModKey } from "@/lib/use-mod-key";
import { useTheme } from "@/lib/use-theme";
import { FileMenu } from "./tool-panels";
import { AccountItems } from "@/components/organisms/account/account-items";

interface Props {
  projectTitle: string;
  /** Start scene → … → the open one. */
  crumbs: { id: string; title: string }[];
  onCrumb: (id: string) => void;
  /** A scene is open (enables the scene-level actions). */
  hasScene: boolean;
  dirty: boolean;
  saving: boolean;
  /** "files" writes data/project.json, "browser" keeps it in this browser — only changes a tooltip. */
  storage: "files" | "browser" | "server";
  leftOpen: boolean;
  onToggleLeft: () => void;
  rightOpen: boolean;
  onToggleRight: () => void;
  /** An SVG file picked for "Align SVG". */
  onAlignSvg: (file: File) => Promise<unknown>;
  onFacilities: () => void;
  onAreaSheet: () => void;
  /** Contract projects only. */
  onUnitSheet?: () => void;
  onLandmarkSheet: () => void;
  onConnectApi?: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Everything the File menu does, as the menu's own props. */
  jsonMenu: ComponentProps<typeof FileMenu>;
  onPreview: () => void;
  /** Opens the project on the POC site; `live`: it is there, and saves update it. */
  poc?: { live: boolean; busy: boolean; onOpen: () => void };
  onSave: () => void;
  onSearch: () => void;
  onProgress: () => void;
  onShortcuts: () => void;
  onProjects: () => void;
  /** A shared project: its "who has access" page. */
  shareHref?: string;
  /** A server project: its publishing page. */
  publishHref?: string;
  onGuide: () => void;
  onNextSteps: () => void;
}

/** Icon-only toggle for a side panel. */
function PanelToggle({ open, onClick, label, hide, show, keys, align, children }: { open: boolean; onClick: () => void; label: string; hide: string; show: string; keys: string; align?: "end"; children: React.ReactNode }) {
  return (
    <Tip label={open ? hide : show} keys={keys} align={align}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={open}
        className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg ${open ? "bg-selected text-action" : "text-ink-48"} hover:bg-hover`}
      >
        {children}
      </button>
    </Tip>
  );
}

const Divider = () => <div className="mx-1.5 max-sm:hidden h-4 w-px bg-hairline-strong" aria-hidden />;

/** The editor's top bar: brand, panel toggles, project / scene name and save state, then the actions. */
export function TopBar(p: Props) {
  const svgInput = useRef<HTMLInputElement>(null);
  const mod = useModKey();
  const theme = useTheme();
  return (
    <header className="z-30 flex h-12 min-w-0 shrink-0 items-center gap-1 border-b border-hairline bg-surface px-3 max-sm:px-2">
      <div className="mr-1 flex shrink-0 items-center gap-2 pr-2 max-sm:hidden">
        <Logo />
        <span className="hidden text-xs font-semibold 2xl:inline">Map Editor</span>
      </div>
      <Divider />
      <PanelToggle open={p.leftOpen} onClick={p.onToggleLeft} label="Toggle project panel" hide="Hide project panel" show="Show project panel" keys="[">
        <PanelLeft className="size-4" aria-hidden />
      </PanelToggle>
      <Divider />
      <Tip label="Open another project" align="start">
        <button type="button" onClick={p.onProjects} aria-label="Projects" className={`${GHOST} max-w-40 xl:max-w-60`}>
          <FolderOpen className="size-4 shrink-0" aria-hidden />
          <span className="hidden truncate font-semibold lg:inline">
            {p.projectTitle}
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-48" aria-hidden />
        </button>
      </Tip>
      {p.crumbs.length > 0 && (
        <nav aria-label="Scene path" className="hidden min-w-0 items-center overflow-hidden lg:flex">
          {p.crumbs.map((c, i) => (
            // Narrower than 2xl only the parent and the open scene fit.
            <span key={c.id} className={`min-w-0 items-center ${i < p.crumbs.length - 2 ? "hidden 2xl:flex" : "flex"}`}>
              <ChevronRight className="size-3.5 shrink-0 text-ink-48" aria-hidden />
              <button type="button" onClick={() => p.onCrumb(c.id)} aria-current={i === p.crumbs.length - 1 ? "page" : undefined} className={`${GHOST} min-w-0 !px-1.5 ${i === p.crumbs.length - 1 ? "" : "!text-ink-48"}`}>
                <span className="truncate">{c.title}</span>
              </button>
            </span>
          ))}
        </nav>
      )}
      <span
        role="status"
        title={p.dirty ? "Unsaved changes" : "Saved"}
        className={`ml-2 max-sm:ml-0 max-[359px]:hidden flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${p.dirty ? "bg-warning/10 text-warning" : "bg-success/10 text-success"}`}
      >
        <span className={`size-1.5 rounded-full ${p.dirty ? "bg-warning" : "bg-success"}`} aria-hidden />
        <span className="max-[419px]:sr-only">{p.dirty ? "Unsaved" : "Saved"}</span>
      </span>
      <div className="flex-1" />

      <Tip label="Search scenes, shapes and actions" keys={`${mod} K`}>
        <button type="button" onClick={p.onSearch} aria-label="Search" className={`${BUTTON} mr-2 max-sm:mr-0 shrink-0 text-ink-48 2xl:w-44 2xl:justify-start`}>
          <Search className="size-3.5" aria-hidden />
          <span className="hidden 2xl:inline">Search…</span>
          <kbd className="ml-auto hidden text-xs 2xl:inline">{mod} K</kbd>
        </button>
      </Tip>

      <Menu
        label="Import"
        triggerClass={`${GHOST} shrink-0 max-md:!hidden`}
        trigger={
          <>
            <Import className="size-4" aria-hidden />
            <span className="hidden xl:inline">Import</span>
          </>
        }
      >
        <button type="button" className={MENU_ITEM} disabled={!p.hasScene} onClick={() => svgInput.current?.click()}>
          <ImageUp className="size-4 shrink-0 text-ink-48" aria-hidden />
          <span>
            <span className="block font-medium">Areas from an SVG…</span>
            <span className="block text-ink-48">Line a designer&apos;s SVG up over this image</span>
          </span>
        </button>
        <button type="button" className={MENU_ITEM} onClick={p.onAreaSheet}>
          <FileSpreadsheet className="size-4 shrink-0 text-ink-48" aria-hidden />
          <span>
            <span className="block font-medium">Area details from a spreadsheet…</span>
            <span className="block text-ink-48">Names, details, colours and links for the areas you outlined</span>
          </span>
        </button>
        {p.onUnitSheet && (
          <button type="button" className={MENU_ITEM} onClick={p.onUnitSheet}>
            <Table2 className="size-4 shrink-0 text-ink-48" aria-hidden />
            <span>
              <span className="block font-medium">Unit data and files…</span>
              <span className="block text-ink-48">The client&apos;s Excel sheet, images and PDFs onto the units</span>
            </span>
          </button>
        )}
        <button type="button" className={MENU_ITEM} disabled={!p.hasScene} onClick={p.onLandmarkSheet}>
          <MapPinned className="size-4 shrink-0 text-ink-48" aria-hidden />
          <span>
            <span className="block font-medium">Landmarks and colours…</span>
            <span className="block text-ink-48">Places nearby with their routes, and filter and pin colours, from a spreadsheet</span>
          </span>
        </button>
        {p.onConnectApi && (
          <button type="button" className={MENU_ITEM} onClick={p.onConnectApi}>
            <Plug className="size-4 shrink-0 text-ink-48" aria-hidden />
            <span>
              <span className="block font-medium">Connect API…</span>
              <span className="block text-ink-48">Live statuses and prices from the client&apos;s own system</span>
            </span>
          </button>
        )}
        <button type="button" className={MENU_ITEM} disabled={!p.hasScene} onClick={p.onFacilities}>
          <Building2 className="size-4 shrink-0 text-ink-48" aria-hidden />
          <span>
            <span className="block font-medium">Facilities from GIS files…</span>
            <span className="block text-ink-48">A spreadsheet and a GeoPDF map</span>
          </span>
        </button>
      </Menu>
      <input
        ref={svgInput}
        type="file"
        accept=".svg,image/svg+xml"
        hidden
        onChange={(e) => e.target.files?.[0] && p.onAlignSvg(e.target.files[0]).finally(() => (e.target.value = ""))}
      />

      <Divider />

      <div className="flex shrink-0 items-center gap-1">
        <Tip label="Undo" keys={`${mod} Z`}>
          <button type="button" className={`${GHOST} !w-7 !px-0 max-sm:!hidden`} onClick={p.onUndo} disabled={!p.canUndo} aria-label="Undo">
            <Undo2 className="size-4" aria-hidden />
          </button>
        </Tip>
        <Tip label="Redo" keys={`${mod} ⇧ Z`}>
          <button type="button" className={`${GHOST} !w-7 !px-0 max-sm:!hidden`} onClick={p.onRedo} disabled={!p.canRedo} aria-label="Redo">
            <Redo2 className="size-4" aria-hidden />
          </button>
        </Tip>
        <Menu label="Help" triggerClass={`${GHOST} shrink-0 max-md:!hidden`} width="w-56" trigger={<><CircleHelp className="size-4" aria-hidden /><span className="hidden 2xl:inline">Help</span></>}>
          <button type="button" className={MENU_ITEM} onClick={p.onGuide}>
            <Compass className="size-4 shrink-0 text-ink-48" aria-hidden /> How it works
          </button>
          <button type="button" className={MENU_ITEM} onClick={p.onProgress}>
            <Gauge className="size-4 shrink-0 text-ink-48" aria-hidden /> Progress: what is left to do
          </button>
          <button type="button" className={MENU_ITEM} onClick={p.onNextSteps}>
            <ListChecks className="size-4 shrink-0 text-ink-48" aria-hidden /> What next? checklist
          </button>
          <button type="button" className={MENU_ITEM} onClick={p.onShortcuts}>
            <Keyboard className="size-4 shrink-0 text-ink-48" aria-hidden /> Keyboard shortcuts <span className="ml-auto text-ink-48">?</span>
          </button>
          <button type="button" className={MENU_ITEM} onClick={theme.toggle}>
            {theme.dark ? <Sun className="size-4 shrink-0 text-ink-48" aria-hidden /> : <Moon className="size-4 shrink-0 text-ink-48" aria-hidden />}
            {theme.dark ? "Light theme" : "Dark theme"}
          </button>
          <a className={MENU_ITEM} href="/documentation" target="_blank" rel="noreferrer">
            <BookOpen className="size-4 shrink-0 text-ink-48" aria-hidden /> Documentation
          </a>
          <AccountItems />
        </Menu>
        <FileMenu {...p.jsonMenu} />
        {p.poc ? (
          <Menu
            label="Preview"
            width="w-72"
            triggerClass={`${BUTTON} max-md:!hidden`}
            trigger={
              <>
                {p.poc.busy ? <Spinner className="size-3.5" /> : p.poc.live && <span className="size-2 rounded-full bg-success" aria-hidden />}
                {p.poc.busy ? "Sending…" : "Preview"}
              </>
            }
          >
            {p.hasScene && (
              <button type="button" className={MENU_ITEM} onClick={p.onPreview}>
                <Eye className="size-4 shrink-0 text-ink-48" aria-hidden />
                <span>
                  <span className="block font-medium">{p.dirty ? "Save and open the viewer" : "Open the viewer"}</span>
                  <span className="block text-ink-48">How visitors see it here</span>
                </span>
              </button>
            )}
            <button type="button" className={MENU_ITEM} onClick={p.poc.onOpen} disabled={p.poc.busy}>
              <ExternalLink className="size-4 shrink-0 text-ink-48" aria-hidden />
              <span>
                <span className="block font-medium">View on POC</span>
                <span className="block text-ink-48">{p.poc.live ? "Every save updates its page there" : "Save, and see it on the POC site"}</span>
              </span>
            </button>
          </Menu>
        ) : (
          p.hasScene && (
            <Tip label={p.dirty ? "Saves, then opens the viewer" : "Open the viewer"}>
              <button type="button" onClick={p.onPreview} aria-label={p.dirty ? "Save & preview" : "Preview"} className={`${BUTTON} max-md:!hidden`}>
                <span className="hidden xl:inline">{p.dirty ? "Save & preview" : "Preview"}</span>
                <ExternalLink className="size-3.5" aria-hidden />
              </button>
            </Tip>
          )
        )}
        {p.publishHref && (
          <Tip label={p.dirty ? "Save first: only saved work is published" : "Publish what you last saved"} align="end">
            {/* A new tab, like Share. */}
            <a href={p.publishHref} target="_blank" rel="noreferrer" className={`${BUTTON} max-md:!hidden`}>
              Publish
            </a>
          </Tip>
        )}
        {p.shareHref && (
          <Tip label="Who has access" align="end">
            {/* A new tab: leaving the editor would lose unsaved work. */}
            <a href={p.shareHref} target="_blank" rel="noreferrer" className={`${BUTTON} max-md:!hidden`}>
              Share
            </a>
          </Tip>
        )}
        <Tip label={p.storage === "browser" ? "Save in this browser" : "Save the project"} keys={`${mod} S`} align="end">
          <button type="button" className={PRIMARY_BUTTON} onClick={p.onSave} disabled={!p.dirty || p.saving} aria-busy={p.saving}>
            {p.saving ? (
              <>
                <Spinner className="size-3.5" />
                Saving…
              </>
            ) : (
              "Save"
            )}
          </button>
        </Tip>
        <PanelToggle open={p.rightOpen} onClick={p.onToggleRight} label="Toggle inspector" hide="Hide inspector" show="Show inspector" keys="]" align="end">
          <PanelRight className="size-4" aria-hidden />
        </PanelToggle>
      </div>
    </header>
  );
}
