"use client";

import type { Category, Project, Scene, Shape } from "@/lib/types";
import { useModKey } from "@/lib/use-mod-key";
import { Modal } from "@/components/organisms/common/modal";
import { AreaSheetDialog } from "@/components/organisms/editor/area-sheet-dialog";
import { ConnectApiDialog } from "@/components/organisms/editor/connect-api-dialog";
import { LandmarkSheetDialog } from "@/components/organisms/editor/landmark-sheet-dialog";
import { SceneFacilities } from "@/components/organisms/editor/scene-facilities";
import { UnitSheetDialog } from "@/components/organisms/editor/unit-sheet-dialog";

export type ImportKind = "areas" | "units" | "landmarks" | "api" | "facilities";

interface Props {
  open: ImportKind | null;
  onClose: () => void;
  project: Project;
  scene?: Scene;
  sceneId: string;
  onScene: (id: string) => void;
  /** The project with the imported data: one undo step. */
  onApply: (next: Project) => void;
  onFacilities: (shapes: Shape[], categories: Category[], summary: string) => void;
  say: (message: string) => void;
}

/** The Import menu's dialogs. */
export function ImportDialogs({ open, onClose, project, scene, sceneId, onScene, onApply, onFacilities, say }: Props) {
  const mod = useModKey();
  return (
    <>
      {open === "areas" && (
        <Modal onClose={() => onClose()}>
          <AreaSheetDialog
            project={project}
            onClose={() => onClose()}
            onApply={(next, renamed) => {
              onApply(next);
              if (renamed[sceneId]) onScene(renamed[sceneId]);
              onClose();
              say(`Area details filled in from the spreadsheet — Save to keep them. ${mod} Z undoes.`);
            }}
          />
        </Modal>
      )}
      {open === "units" && (
        <Modal onClose={() => onClose()}>
          <UnitSheetDialog
            project={project}
            onClose={() => onClose()}
            onApply={(next, message) => {
              onApply(next);
              onClose();
              say(`${message} — Save to keep it. ${mod} Z undoes.`);
            }}
          />
        </Modal>
      )}
      {open === "landmarks" && scene && (
        <Modal onClose={() => onClose()}>
          <LandmarkSheetDialog
            project={project}
            scene={scene}
            onClose={() => onClose()}
            onApply={(next, message) => {
              onApply(next);
              onClose();
              say(`${message} — Save to keep it. ${mod} Z undoes.`);
            }}
          />
        </Modal>
      )}
      {open === "api" && (
        <Modal onClose={() => onClose()}>
          <ConnectApiDialog
            project={project}
            onClose={() => onClose()}
            onApply={(next, message) => {
              onApply(next);
              onClose();
              say(`${message} — Save to keep it. ${mod} Z undoes.`);
            }}
          />
        </Modal>
      )}
      {open === "facilities" && scene && (
        <Modal onClose={() => onClose()}>
          <SceneFacilities scene={scene} onClose={() => onClose()} onAdd={onFacilities} />
        </Modal>
      )}
    </>
  );
}
