"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card, CardDescription, CardTitle } from "@/components/atoms/card";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";
import type { UnitSheetPlan } from "@/lib/unit-data";
import { answer } from "@/lib/team-client";

type Plan = UnitSheetPlan & { applied: boolean };
const count = (n: number) => `${n} unit${n === 1 ? "" : "s"}`;
const some = (list: string[]) => list.slice(0, 5).join(", ") + (list.length > 5 ? ` and ${list.length - 5} more` : "");

/** Many units at once: from a spreadsheet (shown first, then applied) or the client's API. */
export function UnitSourcesCard({ url, api, onChange }: { url: string; api: string | null; onChange: () => Promise<void> }) {
  const [sheet, setSheet] = useState<{ file: File; plan: Plan }>();
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string }>();
  const [isBusy, setIsBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const run = async (work: () => Promise<void>) => {
    setMessage(undefined);
    setIsBusy(true);
    try {
      await work();
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      setIsBusy(false);
    }
  };

  const send = (file: File, apply: boolean) =>
    run(async () => {
      const body = new FormData();
      body.set("file", file);
      if (apply) body.set("apply", "1");
      const plan = await answer<Plan>(await fetch(`${url}/import`, { method: "POST", body }), "Reading the sheet");
      setSheet(apply ? undefined : { file, plan });
      if (!apply) return;
      setMessage({ tone: "info", text: `${count(plan.changes.length)} changed.` });
      await onChange();
    });

  const sync = () =>
    run(async () => {
      const done = await answer<{ updated: number; problems: string[] }>(await fetch(`${url}/sync`, { method: "POST" }), "Reading the API");
      setMessage({ tone: "info", text: [`${count(done.updated)} updated from the API.`, ...done.problems].join(" ") });
      await onChange();
    });

  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <CardTitle>Change many at once</CardTitle>
        <CardDescription>A spreadsheet (.xlsx or .csv) with a Unit column and Status, Price or Area. Empty cells change nothing.</CardDescription>
        {api && <CardDescription>This project reads a client&apos;s API. Where your application reads it too, what it gets there shows over what you set here.</CardDescription>}
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          accept=".xlsx,.csv"
          aria-label="Spreadsheet of units"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void send(file, false);
          }}
        />
        <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => input.current?.click()}>
          Choose a spreadsheet
        </Button>
        {api && (
          <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => void sync()}>
            Update from the client&apos;s API
          </Button>
        )}
        {isBusy && <Spinner className="size-3.5 text-muted-foreground" />}
      </div>
      {sheet && (
        <div className="space-y-1 border-t border-border pt-3">
          <p className="font-medium">
            {sheet.file.name}: {count(sheet.plan.changes.length)} will change
          </p>
          {!!sheet.plan.unknown.length && <p className="text-muted-foreground">Not found in the project: {some(sheet.plan.unknown)}</p>}
          {!!sheet.plan.problems.length && <p className="text-muted-foreground">{some(sheet.plan.problems)}</p>}
          {!!sheet.plan.ignored.length && <p className="text-muted-foreground">Columns not read: {some(sheet.plan.ignored)}</p>}
          <div className="flex gap-2 pt-1">
            <Button type="button" size="sm" disabled={isBusy || !sheet.plan.changes.length} onClick={() => void send(sheet.file, true)}>
              Apply
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={isBusy} onClick={() => setSheet(undefined)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
