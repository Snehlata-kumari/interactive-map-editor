"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { childLevels, entityId, formAssets, lower, plural, resourceFor, setEntityUse, slotsOf, type Draft, type DraftEntity, type DraftFile, type FieldInput as Value } from "@/lib/draft";
import { isViewUse, type ContractTemplate } from "@/lib/templates/manifest";
import { BUTTON, LABEL } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";
import { Badge } from "@/components/atoms/badge";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { FieldInput } from "./field-input";
import { FileSlot } from "./file-slot";
import { FORM_INPUT } from "./form-ui";
import { OptionalViews } from "./optional-views";

type Level = ContractTemplate["levels"][number];

interface Props {
  template: ContractTemplate;
  draft: Draft;
  /** Problems by path (lib/draft.ts checkDraft). */
  problems: Map<string, string>;
  onEntities: (entities: DraftEntity[], files?: DraftFile[]) => void;
  onAddFile: (f: DraftFile) => void;
  onRemoveFile: (f: DraftFile) => void;
  /** Saves the draft before an upload (the server checks the item exists). */
  beforeUpload: () => Promise<void>;
}

/**
 * The project's hierarchy as the template defines it (phases, buildings,
 * floors, units…): entities nested by level, each with a name, its level's
 * data and its files. Optional levels can be skipped (a building straight
 * under the project when Location is optional). Ids are made once from the
 * first name and never change.
 */
export function HierarchyEditor(props: Props) {
  const { template, draft } = props;
  const roots = draft.entities.filter((e) => !e.parent);
  return (
    <div className="space-y-2">
      {roots.map((e) => (
        <EntityCard key={e.id} entity={e} {...props} />
      ))}
      <AddButtons levels={childLevels(template, undefined)} parent={undefined} {...props} />
    </div>
  );
}

function AddButtons({ levels, parent, draft, onEntities }: Props & { levels: Level[]; parent: DraftEntity | undefined }) {
  const [count, setCount] = useState(1);
  if (!levels.length) return null;
  const add = (level: Level) => {
    const taken = draft.entities.map((e) => e.id);
    const siblings = draft.entities.filter((e) => e.type === level.type && e.parent === parent?.id).length;
    const added: DraftEntity[] = [];
    for (let i = 1; i <= count; i++) {
      const label = `${level.label} ${siblings + i}`;
      const id = entityId(level.type, label, [...taken, ...added.map((a) => a.id)], parent?.id);
      added.push({ id, type: level.type, label, parent: parent?.id });
    }
    onEntities([...draft.entities, ...added]);
  };
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="text-[12px] text-ink-48" title="Type a number to add several at once">Add</span>
      <input
        type="number"
        min={1}
        max={200}
        value={count}
        aria-label="How many to add at once" title="How many to add at once"
        className={`${FORM_INPUT} !h-7 !w-16 shrink-0`}
        onChange={(e) => setCount(Math.max(1, Math.min(200, Math.round(Number(e.target.value)) || 1)))}
      />
      {levels.map((l) => (
        <button key={l.type} type="button" className={BUTTON} aria-label={`Add ${count > 1 ? `${count} ${plural(l.label, count)}` : lower(l.label)}`} onClick={() => add(l)}>
          <Plus className="size-3.5" aria-hidden />
          {lower(l.label)}
          {l.optional && <span className="text-ink-48"> (optional)</span>}
        </button>
      ))}
    </span>
  );
}

function EntityCard(props: Props & { entity: DraftEntity }) {
  const { entity: e, template, draft, problems, onEntities, onAddFile, onRemoveFile, beforeUpload } = props;
  const level = template.levels.find((l) => l.type === e.type);
  const children = draft.entities.filter((c) => c.parent === e.id);
  const fields = template.fields[e.type] ?? [];
  const assets = formAssets(template).filter((a) => a.level === e.type);
  const set = (patch: Partial<DraftEntity>) => onEntities(draft.entities.map((x) => (x.id === e.id ? { ...x, ...patch } : x)));
  const setField = (f: (typeof fields)[number], v: Value | undefined) => {
    const key = f.kind === "category" ? "categories" : "values";
    const next: Record<string, string | number> = { ...e[key] };
    if (v === undefined || typeof v === "boolean" || Array.isArray(v)) delete next[f.id];
    else next[f.id] = v;
    set({ [key]: Object.keys(next).length ? next : undefined });
  };
  /** This item and everything under it: what deleting it takes away. */
  const gone = new Set<string>([e.id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const x of draft.entities)
      if (x.parent && gone.has(x.parent) && !gone.has(x.id)) {
        gone.add(x.id);
        grew = true;
      }
  }
  const remove = () =>
    onEntities(
      draft.entities.filter((x) => !gone.has(x.id)),
      draft.files.filter((f) => !f.entity || !gone.has(f.entity)),
    );
  const issues = [...problems].filter(([p]) => p === `entities.${e.id}` || p.startsWith(`entities.${e.id}.`) || p.endsWith(`.${e.id}`)).length;
  return (
    <details open={children.length < 30} data-path={`entities.${e.id}`} className="rounded-lg border border-hairline bg-surface">
      <summary className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-parchment">
        <Badge>{level?.label ?? e.type}</Badge>
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{e.label || "(no name)"}</span>
        {issues > 0 && <span className="text-[12px] text-danger">{issues} to fix</span>}
        {children.length > 0 && <span className="text-[12px] text-ink-48">{children.length} inside</span>}
        <span className="text-[12px] text-ink-48" title="Stable id: what outlines, data and links use">{e.id}</span>
        <ConfirmButton
          label={`Remove ${e.label}${children.length ? " and everything in it" : ""}`}
          confirmText={`Delete ${lower(level?.label ?? e.type)}${gone.size > 1 ? ` and ${gone.size - 1} inside` : ""}?`}
          onConfirm={remove}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </ConfirmButton>
      </summary>
      <div className="space-y-3 border-t border-hairline px-3 py-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FieldInput
            key={`${e.id}/name`}
            field={{ id: "label", kind: "text", label: "Name", required: true, default: `e.g. ${level?.label ?? "Item"} 1` }}
            value={e.label}
            problem={problems.get(`entities.${e.id}`)}
            onChange={(v) => set({ label: typeof v === "string" ? v : "" })}
          />
          {fields.map((f) => (
            <div key={`${e.id}/${f.id}`} data-path={`entities.${e.id}.${f.id}`}>
              <FieldInput
                field={f}
                value={f.kind === "category" ? e.categories?.[f.id] : e.values?.[f.id]}
                problem={problems.get(`entities.${e.id}.${f.id}`)?.replace(/^.*: /, "")}
                onChange={(v) => setField(f, v)}
              />
            </div>
          ))}
        </div>
        {assets.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {assets.filter((a) => !isViewUse(a.use)).map((a) => (
              <FileSlot key={a.id} draftId={draft.id} asset={a} entity={e.id} files={draft.files} onAdd={onAddFile} onRemove={onRemoveFile} beforeUpload={beforeUpload} />
            ))}
          </div>
        )}
        <OptionalViews assets={assets} draftId={draft.id} entity={e.id} files={draft.files} onAdd={onAddFile} onRemove={onRemoveFile} beforeUpload={beforeUpload} />
        <OwnMedia {...props} />
        {(children.length > 0 || childLevels(template, e.type).length > 0) && (
          <div className="space-y-2 border-l-2 border-hairline pl-3">
            {children.map((c) => (
              <EntityCard key={c.id} {...props} entity={c} />
            ))}
            <AddButtons {...props} levels={childLevels(template, e.type)} parent={e} />
          </div>
        )}
      </div>
    </details>
  );
}

/**
 * This item's own choice of shared media, per slot of its level or a level
 * below (a building's choice goes to all its units): "As the rules say" keeps
 * what the project's rules give it.
 */
function OwnMedia({ entity: e, template, draft, problems, onEntities }: Props & { entity: DraftEntity }) {
  const index = template.levels.findIndex((l) => l.type === e.type);
  const slots = slotsOf(template).filter((s) => template.levels.findIndex((l) => l.type === s.level) >= index);
  if (!slots.length || !draft.resources?.length) return null;
  const ancestors = new Set<string>();
  for (let at: DraftEntity | undefined = e; at; at = draft.entities.find((x) => x.id === at!.parent)) ancestors.add(at.id);
  const own = e.use;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {slots.map((s) => {
        const choices = draft.resources!.filter((r) => r.kind === s.kind && (r.scope === "project" || ancestors.has(r.scope)));
        if (!choices.length) return null;
        const chosen = typeof own?.[s.id] === "string" ? (own[s.id] as string) : "";
        // What it gets without its own choice: from a parent or the project's rules.
        const inherited = resourceFor({ ...draft, entities: draft.entities.map((x) => (x.id === e.id ? setEntityUse(x, s.id, undefined) : x)) }, e.id, s.id);
        const from = inherited.resource ? draft.resources!.find((r) => r.id === inherited.resource)?.label : inherited.conflict ? "two rules match" : "none";
        const level = plural(template.levels.find((l) => l.type === s.level)?.label ?? s.level, 2);
        const problem = problems.get(`use.${s.id}.${e.id}`);
        return (
          <div key={s.id} data-path={`use.${s.id}.${e.id}`} className="space-y-1">
            <span className={LABEL}>
              {s.label}
              {s.level !== e.type && ` (for all its ${level})`}
            </span>
            <Select
              value={chosen}
              onChange={(v) => onEntities(draft.entities.map((x) => (x.id === e.id ? setEntityUse(x, s.id, v || undefined) : x)))}
              options={[{ value: "", label: `As the rules say (${from})` }, ...choices.map((r) => ({ value: r.id, label: r.label }))]}
              aria-label={`${e.label}: ${s.label}`}
            />
            {problem && <span className="block text-[12px] text-danger">{problem.replace(/^.*?: /, "")}</span>}
          </div>
        );
      })}
    </div>
  );
}
