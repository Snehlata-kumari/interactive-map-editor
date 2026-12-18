"use client";

import { useState } from "react";
import { fieldPatch, fieldProblem, fieldValue, guessLevel, levelOf, outlineLevels, slotChoice, slotPatch, templateOf } from "@/lib/template-data";
import { useTemplates } from "@/lib/use-templates";
import type { Project, Scene, Shape } from "@/lib/types";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { HINT, ROW } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";

type FieldSpec = ContractTemplate["fields"][string][number];
type SlotSpec = ContractTemplate["slots"][string][number];

interface Props {
  project: Project;
  scene: Scene;
  shape: Shape;
  onChange: (patch: Partial<Shape>) => void;
}

/**
 * Inspector, for one outline of a project in the POC site's format: its data
 * and shared media, as its template's level asks for them (fields and slots
 * from templates/<id>/template.json). Remount (`key`) per outline.
 */
export function UnitData({ project, scene, shape, onChange }: Props) {
  const templates = useTemplates();
  const template = templateOf(project, templates ?? []);
  const derived = template && (levelOf(project, scene, shape, template) ?? guessLevel(shape, template));
  const [chosen, setChosen] = useState<string>();
  if (!project.contract || shape.kind !== "polygon") return null;
  if (!template)
    return (
      <Section title="Unit data">
        <p className={HINT}>{templates ? "Pick the project’s template (Project → Template) to edit this outline’s data." : "Loading templates…"}</p>
      </Section>
    );
  const levels = outlineLevels(template);
  const level = template.levels.find((l) => l.type === (chosen ?? derived)) ?? levels[0];
  if (!level) return null;
  const fields = template.fields[level.type] ?? [];
  const slots = template.slots[level.type] ?? [];
  const entities = Object.entries(project.contract.entities ?? {}).filter(([, e]) => e.type === level.type);
  return (
    <Section title={`${level.label} data`}>
      {levels.length > 1 && (
        <label className={ROW}>
          <LabelTip label="Is a" help="What kind of thing this outline is. It decides which details are asked for." />
          <Select value={level.type} onChange={setChosen} options={levels.map((l) => ({ value: l.type, label: l.label }))} aria-label="Level" />
        </label>
      )}
      {entities.length > 0 && (
        <label className={ROW}>
          <LabelTip label="Entity" help="The named item this outline stands for. Its own details and media are used for it." />
          <Select
            value={shape.data?.entity ?? ""}
            onChange={(id) => onChange({ data: { ...shape.data, entity: id || undefined } })}
            options={[{ value: "", label: "— none —" }, ...entities.map(([id, e]) => ({ value: id, label: e.label }))]}
          />
        </label>
      )}
      {fields.map((f) => (
        <FieldRow key={f.id} project={project} scene={scene} shape={shape} field={f} onChange={onChange} />
      ))}
      {fields.length === 0 && <p className={HINT}>The template asks for no data at this level.</p>}
      {slots.length > 0 && !Object.keys(project.contract.resources ?? {}).length && (
        <p className={HINT}>
          Media ({slots.map((s) => s.label).join(", ")}): this project keeps each unit’s own list in the file, no shared media yet (npm run contract:normalize in the POC repo).
        </p>
      )}
      {slots.length > 0 && Object.keys(project.contract.resources ?? {}).length > 0 && (
        <div className="space-y-2 pt-1">
          <LabelTip label="Shared media" help="Pictures, plans and tours kept once for the whole project. Inherit uses the one set higher up; or pick another." />
          {slots.map((s) => (
            <SlotRow key={s.id} project={project} scene={scene} shape={shape} slot={s} onChange={onChange} />
          ))}
        </div>
      )}
    </Section>
  );
}

/** The template's own help for a field, else a plain line from its kind. */
function fieldHelp(field: FieldSpec): string {
  if (field.help) return field.help;
  const required = field.required ? " Required." : "";
  if (field.kind === "category") return `Pick one option for “${field.label}”. It can set this outline’s colour on the map. Leave empty to inherit.${required}`;
  const range = field.min !== undefined && field.max !== undefined ? ` between ${field.min} and ${field.max}` : field.min !== undefined ? ` from ${field.min}` : field.max !== undefined ? ` up to ${field.max}` : "";
  return `A number${field.unit ? ` in ${field.unit}` : ""}${range}, shown on the details card. Leave empty to inherit.${required}`;
}

function FieldRow({ project, scene, shape, field, onChange }: Omit<Props, "shape"> & { shape: Shape; field: FieldSpec }) {
  const { own, inherited } = fieldValue(project, scene, shape, field);
  const [rejected, setRejected] = useState("");
  const problem = fieldProblem(field, own ?? inherited?.value);
  const label = `${field.label}${field.required ? " *" : ""}`;
  const help = fieldHelp(field);
  const set = (v: string | number | undefined) => onChange(fieldPatch(project, scene, shape, field, v));
  const note = (problem || inherited) && (
    <span className={`block pl-[72px] text-[12px] leading-snug ${problem ? "text-danger" : "text-ink-48"}`}>
      {problem ?? `From ${inherited!.from}`}
    </span>
  );
  if (field.kind === "category") {
    const options = project.contract?.categories?.[field.id]?.options ?? [];
    return (
      <div>
        <label className={ROW}>
          <LabelTip label={label} help={help} truncate />
          <Select
            value={own === undefined ? "" : String(own)}
            onChange={(v) => set(v || undefined)}
            options={[{ value: "", label: inherited ? `${options.find((o) => o.value === inherited.value)?.label ?? inherited.value} (inherited)` : "— none —" }, ...options.map((o) => ({ value: o.value, label: o.label }))]}
          />
        </label>
        {note}
      </div>
    );
  }
  return (
    <div>
      <Field
        key={`${shape.id}/${field.id}`}
        label={label}
        help={help}
        value={own === undefined ? "" : String(own)}
        placeholder={inherited ? `${inherited.value} (inherited)` : field.unit}
        onCommit={(v) => {
          const n = Number(v.replace(",", "."));
          const bad = v.trim() !== "" && !Number.isFinite(n);
          setRejected(bad ? `“${v}” isn't a number — not saved` : "");
          if (!bad) set(v.trim() === "" ? undefined : n);
        }}
      />
      {rejected ? (
        <span role="alert" className="block pl-[72px] text-[12px] leading-snug text-danger">
          {rejected}
        </span>
      ) : (
        note
      )}
    </div>
  );
}

function SlotRow({ project, scene, shape, slot, onChange }: Omit<Props, "shape"> & { shape: Shape; slot: SlotSpec }) {
  const resources = project.contract?.resources ?? {};
  const own = shape.data?.use?.[slot.id];
  const choice = slotChoice(project, scene, shape, slot);
  const name = (id: string | undefined) => (id ? (resources[id]?.label ?? id) : undefined);
  const fitting = Object.entries(resources).filter(([, r]) => r.kind === slot.kind);
  const from = choice.from === "project" ? "project default" : choice.from && choice.from !== "here" ? `from ${choice.from}` : "";
  const inherit = choice.conflict
    ? "Inherit — rules tie"
    : choice.resource && choice.from !== "here"
      ? `Inherit: ${name(choice.resource)} (${from})`
      : "Inherit — nothing";
  return (
    <div>
      <label className={ROW}>
        <LabelTip truncate label={`${slot.label}${slot.required ? " *" : ""}`} help={`Which shared ${slot.kind} the viewer shows under “${slot.label}”. Inherit takes the one set higher up.${slot.required ? " Required." : ""}`} />
        {Array.isArray(own) ? (
          <span className="text-xs text-ink-48">Picked by rules (in the file): {name(choice.resource) ?? "nothing"}</span>
        ) : (
          <Select
            value={typeof own === "string" ? own : ""}
            onChange={(id) => onChange(slotPatch(shape, slot.id, id || undefined))}
            options={[{ value: "", label: inherit }, ...fitting.map(([id, r]) => ({ value: id, label: r.label }))]}
          />
        )}
      </label>
      {choice.conflict && <span className="block pl-[72px] text-[12px] text-danger">Tie between {choice.conflict.map(name).join(", ")}</span>}
      {!choice.resource && !choice.conflict && slot.required && <span className="block pl-[72px] text-[12px] text-danger">Required: nothing assigns it</span>}
      {!fitting.length && <span className={`block pl-[72px] ${HINT}`}>No shared {slot.kind} in the project</span>}
    </div>
  );
}
