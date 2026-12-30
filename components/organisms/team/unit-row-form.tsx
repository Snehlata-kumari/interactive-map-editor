"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { Spinner } from "@/components/atoms/spinner";
import { Select } from "@/components/molecules/select";
import { UNIT_EDIT } from "@/lib/form-schemas";
import type { UnitRow } from "@/lib/server/unit-project";
import { answer } from "@/lib/team-client";

const SOURCES = { manual: "typed", sheet: "from a sheet", api: "from the API" };
const number = (text: string) => (text.trim() ? Number(text.replaceAll(",", "")) : null);
const shown = (n: number | null | undefined) => (n == null ? "" : String(n));

/** One unit: empty fields show what is published; saving an emptied one goes back to it. */
export function UnitRowForm({ url, unit, statuses, canEdit, onSaved }: { url: string; unit: UnitRow; statuses: string[]; canEdit: boolean; onSaved: () => Promise<void> }) {
  const { set, published } = unit;
  const form = useForm({ mode: "onTouched", resolver: yupResolver(UNIT_EDIT), defaultValues: { status: set?.status ?? "", price: shown(set?.price), area: shown(set?.area) } });
  const [error, setError] = useState<string>();
  const { errors, isDirty, isSubmitting } = form.formState;
  const problem = error ?? errors.price?.message ?? errors.area?.message;

  const handleSave = form.handleSubmit(async ({ status, price, area }) => {
    setError(undefined);
    try {
      const body = { units: [{ id: unit.id, status: status || null, price: number(price ?? ""), area: number(area ?? "") }] };
      await answer(await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), "Saving");
      await onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <li className="py-2.5">
      <form onSubmit={handleSave} noValidate className="flex flex-wrap items-center gap-2">
        <span className="min-w-24 flex-1">
          <span className="block truncate font-medium">{unit.label}</span>
          <span className="block truncate text-muted-foreground">
            {unit.scene}
            {set && ` · ${SOURCES[set.source]}${set.by ? ` by ${set.by}` : ""}`}
          </span>
        </span>
        <div className="w-32">
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <Select
                value={field.value ?? ""}
                onChange={field.onChange}
                disabled={!canEdit}
                aria-label={`Status of ${unit.label}`}
                className="w-full!"
                options={[{ value: "", label: published.status ?? "No status" }, ...statuses.map((s) => ({ value: s, label: `Set: ${s}` }))]}
              />
            )}
          />
        </div>
        <Input {...form.register("price")} disabled={!canEdit} inputMode="decimal" aria-label={`Price of ${unit.label}`} aria-invalid={!!errors.price || undefined} placeholder={shown(published.price) || "Price"} className="w-28" />
        <Input {...form.register("area")} disabled={!canEdit} inputMode="decimal" aria-label={`Area of ${unit.label}`} aria-invalid={!!errors.area || undefined} placeholder={shown(published.area) || "Area"} className="w-20" />
        {canEdit && (
          <Button type="submit" variant="outline" size="sm" disabled={!isDirty || isSubmitting}>
            {isSubmitting && <Spinner className="size-3.5" />}
            Save
          </Button>
        )}
        {problem && (
          <p role="alert" className="basis-full text-danger">
            {problem}
          </p>
        )}
      </form>
    </li>
  );
}
