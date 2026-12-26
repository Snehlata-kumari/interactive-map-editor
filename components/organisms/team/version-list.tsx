"use client";

import { Card, CardTitle } from "@/components/atoms/card";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import type { Version } from "@/lib/server/team-publish";

const RESTORE_BUTTON = "h-7 cursor-pointer rounded-md px-2 font-medium text-muted-foreground hover:text-ink disabled:cursor-default disabled:opacity-50";

/** What was published, newest first; an earlier one can be put back. */
export function VersionList({ versions, canEdit, isBusy, onRestore }: { versions: Version[]; canEdit: boolean; isBusy: boolean; onRestore: (number: number) => void }) {
  if (!versions.length) return null;
  return (
    <Card className="py-3">
      <CardTitle className="border-b border-border pb-2">Versions</CardTitle>
      <ul className="divide-y divide-border">
        {versions.map((v) => (
          <li key={v.number} className="flex items-center gap-2 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                Version {v.number}
                {v.note && ` · ${v.note}`}
              </span>
              <span className="block text-muted-foreground">
                {new Date(v.publishedAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                {v.by && ` · ${v.by}`}
              </span>
            </span>
            {v.isLive ? (
              <span className="flex items-center gap-1.5 font-medium">
                <span className="size-2 rounded-full bg-success" aria-hidden /> Published
              </span>
            ) : (
              canEdit && (
                <ConfirmButton label={`Publish version ${v.number} again`} confirmText="Show this one?" className={RESTORE_BUTTON} disabled={isBusy} onConfirm={() => onRestore(v.number)}>
                  Restore
                </ConfirmButton>
              )
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
