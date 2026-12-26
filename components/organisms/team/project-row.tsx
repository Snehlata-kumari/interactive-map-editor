"use client";

import Link from "next/link";
import { Button } from "@/components/atoms/button";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import type { ProjectSummary } from "@/lib/server/team-projects";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const DELETE_BUTTON = "h-7 cursor-pointer rounded-md px-2 font-medium text-muted-foreground hover:text-destructive";

export function ProjectRow({ project: p, onSend }: { project: ProjectSummary; onSend: (url: string, init: RequestInit) => Promise<void> }) {
  const url = `/api/team/projects/${p.id}`;
  const canManage = p.access === "owner" || p.access === "admin";
  return (
    <li className="flex flex-wrap items-center gap-2 py-2.5">
      <span className="min-w-0 flex-1">
        {p.deletedAt ? (
          <span className="block truncate font-medium">{p.title}</span>
        ) : (
          <Link href={p.access === "viewer" ? `/projects/${p.id}` : `/editor/p/${p.id}`} className="block truncate font-medium hover:underline">
            {p.title}
          </Link>
        )}
        <span className="block text-muted-foreground">
          {p.scenes} scene{p.scenes === 1 ? "" : "s"} · {p.deletedAt ? `deleted ${day(p.deletedAt)}` : `edited ${day(p.updatedAt)}`}
          {p.access !== "owner" && ` · ${p.owner}`}
          {(p.access === "editor" || p.access === "viewer") && ` · you can ${p.access === "editor" ? "edit" : "view"}`}
        </span>
      </span>
      {p.deletedAt ? (
        <>
          <Button type="button" variant="outline" size="sm" onClick={() => void onSend(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restore: true }) })}>
            Restore
          </Button>
          <ConfirmButton label={`Delete ${p.title} for good`} confirmText="Delete for good?" className={DELETE_BUTTON} onConfirm={() => void onSend(`${url}?forever=1`, { method: "DELETE" })}>
            Delete for good
          </ConfirmButton>
        </>
      ) : (
        <>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/projects/${p.id}`}>View</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${p.id}/share`}>{canManage ? "Share" : "People"}</Link>
          </Button>
          {canManage && (
            <ConfirmButton label={`Delete ${p.title}`} confirmText="Delete?" className={DELETE_BUTTON} onConfirm={() => void onSend(url, { method: "DELETE" })}>
              Delete
            </ConfirmButton>
          )}
        </>
      )}
    </li>
  );
}
