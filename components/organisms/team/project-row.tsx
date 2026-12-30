"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Map as MapIcon } from "lucide-react";
import { Spinner } from "@/components/atoms/spinner";
import { Button } from "@/components/atoms/button";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { Menu, MENU_ITEM } from "@/components/molecules/menu";
import type { ProjectSummary } from "@/lib/server/team-projects";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const DELETE_BUTTON = "h-7 cursor-pointer rounded-md px-2 font-medium text-muted-foreground hover:text-destructive";

export function ProjectRow({ project: p, onSend }: { project: ProjectSummary; onSend: (url: string, init: RequestInit) => Promise<void> }) {
  const url = `/api/team/projects/${p.id}`;
  const canManage = p.access === "owner" || p.access === "admin";
  const [isBusy, setIsBusy] = useState(false);
  const send = async (to: string, init: RequestInit) => {
    setIsBusy(true);
    await onSend(to, init);
    setIsBusy(false);
  };
  return (
    <li className="flex flex-wrap items-center gap-2 py-2.5">
      <span className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
        {p.cover && !p.deletedAt ? (
          // Private to the project's people: the browser fetches it, not the image optimiser.
          <Image src={p.cover} alt="" width={56} height={40} unoptimized className="size-full object-cover" />
        ) : (
          <MapIcon className="size-4" aria-hidden />
        )}
      </span>
      <span className="min-w-40 flex-1">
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
      {isBusy && <Spinner className="size-3.5 text-muted-foreground" />}
      {p.deletedAt ? (
        <>
          <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => void send(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restore: true }) })}>
            Restore
          </Button>
          <ConfirmButton label={`Delete ${p.title} for good`} confirmText="Delete for good?" className={DELETE_BUTTON} disabled={isBusy} onConfirm={() => void send(`${url}?forever=1`, { method: "DELETE" })}>
            Delete for good
          </ConfirmButton>
        </>
      ) : (
        <>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/projects/${p.id}`}>View</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/projects/${p.id}/units`}>Units</Link>
          </Button>
          {p.access !== "viewer" && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/projects/${p.id}/publish`}>Publish</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${p.id}/share`}>{canManage ? "Share" : "People"}</Link>
          </Button>
          <Menu label={`More for ${p.title}`} trigger="More" width="w-40" triggerClass="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 font-medium text-muted-foreground hover:bg-hover hover:text-ink">
            <button type="button" className={MENU_ITEM} disabled={isBusy} onClick={() => void send(`${url}/duplicate`, { method: "POST" })}>
              Duplicate
            </button>
            <Link href={`/projects/activity?project=${p.id}`} className={MENU_ITEM}>
              Activity
            </Link>
            {canManage && (
              // Its first click only arms it: the menu must stay open for the second.
              <div onClick={(e) => e.stopPropagation()}>
                <ConfirmButton
                  label={`Delete ${p.title}`}
                  confirmText="Delete?"
                  className={`${MENU_ITEM} hover:text-destructive`}
                  armedClassName={`${MENU_ITEM} font-medium text-destructive ring-1 ring-destructive ring-inset`}
                  disabled={isBusy}
                  onConfirm={() => void send(url, { method: "DELETE" })}
                >
                  Delete
                </ConfirmButton>
              </div>
            )}
          </Menu>
        </>
      )}
    </li>
  );
}
