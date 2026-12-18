"use client";

import { FolderOpen } from "lucide-react";
import type { ComponentProps } from "react";
import { BUTTON } from "@/components/atoms/styles";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import { ProjectSwitcher } from "./project-switcher";

/** Create a project or open another, from the top bar. */
export function ProjectsDialog({ onClose, ...props }: ComponentProps<typeof ProjectSwitcher> & { onClose: () => void }) {
  return (
    <DialogShell
      titleId="projects-title"
      icon={FolderOpen}
      title="Projects"
      subtitle={`“${props.title}” is open now.`}
      onClose={onClose}
      footer={
        <button type="button" className={BUTTON} onClick={onClose}>
          Close
        </button>
      }
    >
      <ProjectSwitcher {...props} />
    </DialogShell>
  );
}
