"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { lower, plural, slug, resourceAsset, resourceFor, rulesFor, slotsOf, type Draft, type DraftFile, type DraftResource } from "@/lib/draft";
import type { ContractResourceRule } from "@/contract/schema.ts";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { BUTTON, HINT, LABEL, LINK_MUTED } from "@/components/atoms/styles";
import { Badge } from "@/components/atoms/badge";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { Select } from "@/components/molecules/select";
import { FileSlot } from "./file-slot";
import { FORM_INPUT } from "./form-ui";

type Kind = NonNullable<ContractTemplate["resources"]>[number];
type Slot = ReturnType<typeof slotsOf>[number];

interface Props {
  template: ContractTemplate;
  draft: Draft;
  problems: Map<string, string>;
  update: (change: (d: Draft) => Draft) => void;
  onAddFile: (f: DraftFile) => void;
  onRemoveFile: (f: DraftFile) => void;
  beforeUpload: () => Promise<void>;
}

/**
 * Shared media: plans, photo sets, tours made once and given to many units,
 * by rules on their data ("Residence type is 2 Bedroom") or to everything
 * in what it belongs to. A unit (or a building, for all its units) can still
 * pick another one in its own card. Stored as the contract's `resources` /
 * `use`, so what the form shows is what the viewer will resolve.
 */
export function SharedMedia(props: Props) {
  const { template } = props;
  return (
    <div className="space-y-5">
      {(template.resources ?? []).map((k) => (
        <KindBlock key={k.kind} kind={k} {...props} />
      ))}
    </div>
  );
}

function KindBlock({ kind, ...props }: Props & { kind: Kind }) {
  const { template, draft, update } = props;
  const list = (draft.resources ?? []).filter((r) => r.kind === kind.kind);
  const slots = slotsOf(template).filter((s) => s.kind === kind.kind);
  const add = () =>
    update((d) => {
      const label = `${kind.label} ${list.length + 1}`;
      const taken = [...(d.resources ?? []).map((r) => r.id), ...d.entities.map((e) => e.id)];
      let id = slug(label);
      for (let n = 2; taken.includes(id); n++) id = `${slug(label)}-${n}`;
      const r: DraftResource = { id, kind: kind.kind, label, scope: kind.scopes.includes("project") ? "project" : (d.entities.find((e) => kind.scopes.includes(e.type))?.id ?? "project") };
      return { ...d, resources: [...(d.resources ?? []), r] };
    });
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-xs font-semibold text-ink">{kind.label}</h3>
        {slots.map((s) => (
          <Coverage key={s.id} slot={s} named={slots.length > 1} {...props} />
        ))}
      </div>
      {list.map((r) => (
        <ResourceCard key={r.id} resource={r} kind={kind} slots={slots} {...props} />
      ))}
      <button type="button" className={BUTTON} onClick={add}>
        <Plus className="size-3.5" aria-hidden />
        Add {lower(kind.label)}
      </button>
    </section>
  );
}

/** "Unit plan: 12 of 40 residences" (required slots in red until all have one). */
function Coverage({ slot, named, template, draft }: Props & { slot: Slot; named: boolean }) {
  const units = draft.entities.filter((e) => e.type === slot.level);
  if (!units.length) return null;
  const have = units.filter((e) => resourceFor(draft, e.id, slot.id).resource).length;
  const level = plural(template.levels.find((l) => l.type === slot.level)?.label ?? slot.level, units.length);
  return (
    <span className={`text-[12px] ${slot.required && have < units.length ? "text-danger" : "text-ink-48"}`}>
      {named && `${slot.label}: `}
      {have} of {units.length} {level} have one
    </span>
  );
}

function ResourceCard({ resource: r, kind, slots, template, draft, problems, update, onAddFile, onRemoveFile, beforeUpload }: Props & { resource: DraftResource; kind: Kind; slots: Slot[] }) {
  const asset = resourceAsset(template, r.kind);
  const set = (patch: Partial<DraftResource>) => update((d) => ({ ...d, resources: (d.resources ?? []).map((x) => (x.id === r.id ? { ...x, ...patch } : x)) }));
  const remove = () =>
    update((d) => {
      // Drop it, its files and every rule or choice naming it.
      const use = Object.fromEntries(
        Object.entries(d.use ?? {}).flatMap(([slot, c]) => {
          const rules = (typeof c === "string" ? [{ resource: c }] : c).filter((x) => x.resource !== r.id);
          return rules.length ? [[slot, rules]] : [];
        }),
      );
      const entities = d.entities.map((e) => {
        if (!e.use || !Object.values(e.use).includes(r.id)) return e;
        const own = Object.fromEntries(Object.entries(e.use).filter(([, v]) => v !== r.id));
        return { ...e, use: Object.keys(own).length ? own : undefined };
      });
      return { ...d, entities, use: Object.keys(use).length ? use : undefined, resources: (d.resources ?? []).filter((x) => x.id !== r.id), files: d.files.filter((f) => f.resource !== r.id) };
    });
  const scopes = [
    ...(kind.scopes.includes("project") ? [{ value: "project", label: "The whole project" }] : []),
    ...draft.entities.filter((e) => kind.scopes.includes(e.type)).map((e) => ({ value: e.id, label: `${template.levels.find((l) => l.type === e.type)?.label ?? e.type}: ${e.label}` })),
  ];
  const problem = problems.get(`resources.${r.id}`);
  return (
    <div data-path={`resources.${r.id}`} className="space-y-3 rounded-lg border border-hairline bg-surface p-3">
      <div className="flex items-center gap-2">
        <Badge>{kind.label}</Badge>
        <input aria-label="Name" placeholder={`e.g. ${kind.label} A`} className={`${FORM_INPUT} max-w-64`} value={r.label} onChange={(e) => set({ label: e.target.value })} />
        <span className="flex-1" />
        <span className="text-[12px] text-ink-48" title="Stable id">
          {r.id}
        </span>
        <ConfirmButton label={`Remove ${r.label}`} confirmText={`Delete ${lower(kind.label)} and its files?`} onConfirm={remove}>
          <Trash2 className="size-3.5" aria-hidden />
        </ConfirmButton>
      </div>
      {problem && <p className="text-[12px] text-danger">{problem.replace(/^.*?: /, "")}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <span className={LABEL}>Belongs to</span>
          <Select value={r.scope} onChange={(v) => set({ scope: v })} options={scopes} aria-label="Belongs to" />
          <span className={`block ${HINT}`}>Only what is inside it can use it.</span>
        </div>
        {slots.map((s) => (
          <Rules key={s.id} slot={s} resource={r} template={template} draft={draft} update={update} />
        ))}
      </div>
      {asset && <FileSlot draftId={draft.id} asset={{ ...asset, multiple: true }} resource={r.id} label="Files" files={draft.files} onAdd={onAddFile} onRemove={onRemoveFile} beforeUpload={beforeUpload} />}
    </div>
  );
}

/** Who gets this resource in one slot: project rules naming it ("all", or "<choice> is <option>"). */
function Rules({ slot, resource, template, draft, update }: { slot: Slot; resource: DraftResource; template: ContractTemplate; draft: Draft; update: Props["update"] }) {
  const [adding, setAdding] = useState(false);
  const mine = rulesFor(draft, slot.id).filter((x) => x.resource === resource.id);
  // Choices a rule can test: the category fields of the slot's level and the levels above.
  const upTo = template.levels.findIndex((l) => l.type === slot.level);
  const fields = template.levels.slice(0, upTo + 1).flatMap((l) => (template.fields[l.type] ?? []).filter((f) => f.kind === "category" && f.options?.length));
  const level = template.levels[upTo]?.label.toLowerCase() ?? slot.level;
  const setRules = (change: (rules: ContractResourceRule[]) => ContractResourceRule[]) =>
    update((d) => {
      const rules = change(rulesFor(d, slot.id));
      const use = { ...d.use };
      if (rules.length) use[slot.id] = rules;
      else delete use[slot.id];
      return { ...d, use: Object.keys(use).length ? use : undefined };
    });
  const describe = (rule: ContractResourceRule) => {
    const when = Object.entries(rule.when ?? {});
    if (!when.length) return `Every ${level}`;
    return when
      .map(([k, v]) => {
        const f = fields.find((x) => x.id === k);
        return `${f?.label ?? k} is ${f?.options?.find((o) => o.value === v)?.label ?? v}`;
      })
      .join(" and ");
  };
  const same = (a: ContractResourceRule, b: ContractResourceRule) => a.resource === b.resource && JSON.stringify(a.when ?? {}) === JSON.stringify(b.when ?? {});
  const options = [{ value: "*", label: `Every ${level}` }, ...fields.flatMap((f) => (f.options ?? []).map((o) => ({ value: `${f.id}=${o.value}`, label: `${f.label} is ${o.label}` })))];
  return (
    <div className="space-y-1">
      <span className={LABEL}>
        Given as {slot.label.toLowerCase()} to
      </span>
      {mine.length === 0 && !adding && <span className={`block ${HINT}`}>Nothing yet (or chosen in each {level}&apos;s card).</span>}
      <span className="flex flex-wrap gap-1">
        {mine.map((rule, i) => (
          <span key={i} className="inline-flex items-center gap-1 rounded bg-parchment px-1.5 py-0.5 text-[12px] text-ink-80">
            {describe(rule)}
            <button type="button" aria-label={`Stop giving it to: ${describe(rule)}`} className="text-ink-48 hover:text-danger" onClick={() => setRules((rules) => rules.filter((x) => !same(x, rule)))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </span>
      {adding ? (
        <Select
          value=""
          placeholder="Choose who…"
          options={options}
          aria-label={`Give ${resource.label} to`}
          onChange={(v) => {
            setAdding(false);
            const rule: ContractResourceRule = v === "*" ? { resource: resource.id } : { when: { [v.split("=")[0]]: v.slice(v.indexOf("=") + 1) }, resource: resource.id };
            setRules((rules) => (rules.some((x) => same(x, rule)) ? rules : [...rules, rule]));
          }}
        />
      ) : (
        <button type="button" className={`${LINK_MUTED} inline-flex items-center gap-1`} onClick={() => setAdding(true)}>
          <Plus className="size-3" /> Give it to…
        </button>
      )}
    </div>
  );
}
