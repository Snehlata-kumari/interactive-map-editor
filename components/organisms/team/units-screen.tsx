"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardTitle } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { MapLoader } from "@/components/atoms/map-loader";
import { Notice } from "@/components/molecules/notice";
import type { UnitsState } from "@/lib/server/unit-project";
import { answer } from "@/lib/team-client";
import { UnitRowForm } from "./unit-row-form";
import { UnitSourcesCard } from "./unit-sources-card";

/** A project can have thousands of units: the list shows this many, and search narrows it. */
const SHOWN = 100;

export function UnitsScreen({ id, canEdit, search }: { id: string; canEdit: boolean; search: string }) {
  const url = `/api/team/projects/${id}/units`;
  const [state, setState] = useState<UnitsState>();
  const [error, setError] = useState<string>();
  const [query, setQuery] = useState(search);

  const load = useCallback(async () => {
    try {
      setState(await answer<UnitsState>(await fetch(url), "Loading"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [url]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetched once on opening
    void load();
  }, [load]);

  const handleSearch = (value: string) => {
    setQuery(value);
    window.history.replaceState(null, "", value ? `?q=${encodeURIComponent(value)}` : window.location.pathname);
  };

  if (!state) return error ? <Notice tone="error">{error}</Notice> : <MapLoader label="Loading units…" />;
  const wanted = query.trim().toLowerCase();
  const found = state.units.filter((u) => !wanted || `${u.id} ${u.label} ${u.scene} ${u.set?.status ?? u.published.status ?? ""}`.toLowerCase().includes(wanted));
  return (
    <div className="space-y-4 text-ink">
      {canEdit && <UnitSourcesCard url={url} api={state.api} onChange={load} />}
      <Card className="py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <CardTitle>Units</CardTitle>
          <Input type="search" aria-label="Search units" placeholder="Search by name, scene or status" value={query} onChange={(e) => handleSearch(e.target.value)} className="w-64" />
        </div>
        {!state.units.length && <p className="py-3 text-muted-foreground">No units yet. Draw areas in the editor and save.</p>}
        {!!state.units.length && !found.length && <p className="py-3 text-muted-foreground">No unit matches “{query}”.</p>}
        <ul className="divide-y divide-border">
          {found.slice(0, SHOWN).map((u) => (
            // A new key when the stored values change, so the fields show them.
            <UnitRowForm key={`${u.id}:${u.set?.updatedAt ?? ""}`} url={url} unit={u} statuses={state.statuses} canEdit={canEdit} onSaved={load} />
          ))}
        </ul>
        {found.length > SHOWN && (
          <p className="pt-2 text-muted-foreground">
            Showing {SHOWN} of {found.length}. Search to find the rest.
          </p>
        )}
      </Card>
    </div>
  );
}
