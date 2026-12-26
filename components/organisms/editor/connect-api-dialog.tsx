"use client";

import { editorStorage } from "@/lib/browser-store";
import { Checkbox } from "@/components/atoms/checkbox";
import { FileJson, Plug } from "lucide-react";
import { useMemo, useState } from "react";
import type { ContractDataField, ContractUnitsSource } from "@/contract/schema.ts";
import { at, reportProblems } from "@/contract/units.ts";
import { BUTTON, DANGER_BUTTON, HINT, INPUT, LABEL, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { BusyNote } from "@/components/molecules/busy-note";
import { FilePicker } from "@/components/molecules/file-picker";
import { Notice } from "@/components/molecules/notice";
import { Select, type SelectOption } from "@/components/molecules/select";
import { Step } from "@/components/molecules/step";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import type { Project } from "@/lib/types";
import { apiFields, connect, findLists, guessPaging, type LinkBy, matchChoices, optionFor, type Paging, previewUnits, suggestFields, tokenVariable, urlProblem, withMap } from "@/lib/units-setup";

interface Props {
  project: Project;
  onApply: (project: Project, message: string) => void;
  onClose: () => void;
}

/** What was read: one answer to look at, and the whole list. */
interface Answer {
  json: unknown;
  items: unknown[];
  /** The sample's file name; absent = read from the address. */
  sample?: string;
  /** Units the API says it has. */
  total?: number;
}

type Auth = NonNullable<ContractUnitsSource["auth"]>;
type Fields = Record<string, ContractDataField>;

/** `npm run dev`, or a shared project (someone is signed in; allowed hosts only). */
const canRead = () => process.env.NODE_ENV === "development" || editorStorage() === "server";
/** Units shown as an example. */
const EXAMPLES = 5;
const n = (v: number) => v.toLocaleString("en");
const listAt = (json: unknown, path: string) => {
  const items = at(json, path);
  return Array.isArray(items) ? (items as unknown[]) : undefined;
};

/**
 * "Connect API": a client's units API described as data (`dataSource.units`),
 * tried out before anything changes. Every API is different: the guesses come
 * from its own answer (lib/units-setup.ts), the person confirms them, and the
 * result is read by the code the site uses. One undo step.
 */
export function ConnectApiDialog({ project, onApply, onClose }: Props) {
  const was = project.contract?.dataSource?.units;
  const [url, setUrl] = useState(was?.url ?? "");
  const [auth, setAuth] = useState<Auth>(was?.auth ?? "bearer");
  const [header, setHeader] = useState(was?.header ?? "X-API-Key");
  const [answer, setAnswer] = useState<Answer>();
  const [list, setList] = useState(was?.list ?? "");
  const [paging, setPaging] = useState<Paging | undefined>(was?.paging);
  /** The list or paging changed since the units were read. */
  const [stale, setStale] = useState(false);
  const [match, setMatch] = useState<{ path: string; link: LinkBy }>();
  const [fields, setFields] = useState<Fields>({});
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  const contract = project.contract;
  const definitions = useMemo(() => ({ name: "", rootScene: "", scenes: [], categories: contract?.categories, values: contract?.values }), [contract?.categories, contract?.values]);
  const address = url.trim();
  const wrongUrl = address ? urlProblem(address) : undefined;

  const items = useMemo(() => answer?.items ?? [], [answer]);
  const found = useMemo(() => apiFields(items), [items]);
  const choices = useMemo(() => matchChoices(project, items, found), [project, items, found]);
  const lists = useMemo(() => (answer ? findLists(answer.json) : []), [answer]);

  const ask = async (body: object) => {
    const res = await fetch("/api/units-preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: address, auth, header, ...body }) });
    const data = (await res.json()) as { json?: unknown; items?: unknown[]; error?: string };
    if (!res.ok) throw new Error(data.error ?? `Couldn't read it (${res.status})`);
    return data;
  };

  /** Fills every step from what came; the project's own settings first, where they still fit. */
  const show = (next: Answer) => {
    const sent = apiFields(next.items);
    const options = matchChoices(project, next.items, sent);
    const own = was && options.find((o) => o.path === was.matchBy && o.link === (was.link ?? "unitRef"));
    const best = own ?? options[0];
    const kept = Object.fromEntries(Object.entries(was?.fields ?? {}).filter(([, f]) => sent.some((x) => x.path === f.from)));
    let filled: Fields = Object.keys(kept).length ? kept : suggestFields(definitions, sent);
    if (!Object.keys(kept).length) {
      filled = Object.fromEntries(Object.entries(filled).map(([id, f]) => [id, withMap(definitions, id, f, sent)]));
      // A price is shown for units on sale only, until someone says otherwise.
      const status = statusOf(filled);
      if (status && contract?.categories?.[status].options.some((o) => o.value === "available"))
        for (const id of Object.keys(filled)) if (contract?.values?.[id]?.prefix) filled[id] = { ...filled[id], showWhen: { [status]: ["available"] } };
    }
    setAnswer(next);
    setMatch(best && { path: best.path, link: best.link });
    setFields(filled);
    setStale(false);
  };

  const run = async (what: string, work: () => Promise<void>) => {
    setBusy(what);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const read = () =>
    run("Reading the API…", async () => {
      setAnswer(undefined);
      const { json } = await ask({});
      const ownList = was && listAt(json, was.list ?? "") ? (was.list ?? "") : undefined;
      const at0 = ownList ?? findLists(json)[0]?.path;
      if (at0 === undefined) throw new Error("The API answered, but there is no list of units in it.");
      const guess = guessPaging(json, address, listAt(json, at0)!.length);
      const pages = ownList !== undefined && was?.paging ? was.paging : guess.paging;
      setList(at0);
      setPaging(pages);
      const all = await ask({ all: true, list: at0 || undefined, paging: pages });
      show({ json, items: all.items ?? [], total: guess.total });
    });

  const readAgain = () =>
    run("Reading the units…", async () => {
      if (!answer) return;
      const next = answer.sample !== undefined ? (listAt(answer.json, list) ?? []) : ((await ask({ all: true, list: list || undefined, paging })).items ?? []);
      show({ ...answer, items: next });
    });

  const readSample = (file: File) =>
    run("Reading the sample…", async () => {
      setAnswer(undefined);
      let json: unknown;
      try {
        json = JSON.parse(await file.text());
      } catch {
        throw new Error(`“${file.name}” isn't valid JSON.`);
      }
      const at0 = was && listAt(json, was.list ?? "") ? (was.list ?? "") : findLists(json)[0]?.path;
      if (at0 === undefined) throw new Error(`There is no list of units in “${file.name}”.`);
      const sent = listAt(json, at0)!;
      const guess = guessPaging(json, address || undefined, sent.length);
      setList(at0);
      setPaging(was?.paging ?? guess.paging);
      show({ json, items: sent, sample: file.name });
    });

  const connected = useMemo(() => {
    if (!match) return undefined;
    const source: ContractUnitsSource = {
      ...(url.trim() && { url: url.trim() }),
      ...(auth !== "none" && { auth }),
      ...(auth === "api-key" && header !== "X-API-Key" && { header }),
      ...(list && { list }),
      ...(paging && { paging }),
      matchBy: match.path,
      fields,
    };
    return connect(project, source, match.link, items);
  }, [project, url, auth, header, list, paging, match, fields, items]);
  const preview = useMemo(() => (connected && items.length ? previewUnits(connected, items) : undefined), [connected, items]);
  const matched = preview?.report.matched ?? 0;
  const problems = preview ? [...preview.problems.map((i) => `${i.path.replace(/^dataSource\.units\.?/, "")}: ${i.message}`), ...reportProblems(preview.report)] : [];
  const missingUnits = answer?.total !== undefined && answer.total > items.length ? answer.total - items.length : 0;
  const ready = !!connected && matched > 0 && !preview?.problems.length && !stale && !wrongUrl && !busy;

  const setField = (id: string, from: string) =>
    setFields((all) => {
      const next = { ...all };
      if (!from) {
        delete next[id];
        // Nothing can wait for a filter the API no longer fills.
        for (const [k, f] of Object.entries(next)) if (f.showWhen?.[id]) next[k] = withShowWhen(f, id, []);
      } else next[id] = withMap(definitions, id, { from, ...(all[id]?.showWhen && { showWhen: all[id].showWhen }) }, found);
      return next;
    });
  const setMap = (id: string, value: string, to: string) =>
    setFields((all) => {
      const map = { ...all[id].map };
      if (to) map[value] = to;
      else delete map[value];
      const next: ContractDataField = { ...all[id], map };
      if (!Object.keys(map).length) delete next.map;
      return { ...all, [id]: next };
    });

  const statusCategory = statusOf(fields);
  const fieldOptions = (id: string, number: boolean): SelectOption[] => [
    { value: "", label: "Not from the API" },
    ...found.filter((f) => f.path === fields[id]?.from || (number ? f.numeric : f.filled > 0 && f.values.length <= 60)).map((f) => ({ value: f.path, label: `${f.path} · ${f.values.slice(0, 3).join(", ").slice(0, 40)}` })),
  ];

  return (
    <DialogShell
      titleId="connect-api-title"
      icon={Plug}
      size="lg"
      title="Connect API"
      subtitle="Statuses, prices and other unit data come live from the client's system. The API always wins over what is saved here."
      onClose={onClose}
      busy={!!busy}
      footer={
        <>
          {busy ? <BusyNote>{busy}</BusyNote> : <span className="text-xs text-ink-48">Tokens stay on the server, never in the project.</span>}
          {was && (
            <button type="button" className={DANGER_BUTTON} disabled={!!busy} onClick={() => onApply({ ...project, contract: { ...contract, dataSource: undefined } }, "API disconnected: the saved data shows")}>
              Disconnect
            </button>
          )}
          <button type="button" className={BUTTON} onClick={onClose} disabled={!!busy}>
            Cancel
          </button>
          <button type="button" className={PRIMARY_BUTTON} disabled={!ready} onClick={() => connected && onApply(connected, `API connected to ${n(matched)} units`)}>
            {was ? "Update" : "Connect"}
          </button>
        </>
      }
    >
      <Step n={1} title="The API" hint="the address that answers with the units">
        <label className="block space-y-1">
          <span className={LABEL}>Address</span>
          <input className={INPUT} type="url" value={url} spellCheck={false} placeholder="https://api.example.com/v1/projects/p1/units" disabled={!!busy} onChange={(e) => setUrl(e.target.value)} />
        </label>
        {wrongUrl && <p className={`${HINT} text-danger`}>{wrongUrl}</p>}
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-52 space-y-1">
            <span className={LABEL}>Sign-in</span>
            <Select
              aria-label="Sign-in"
              value={auth}
              disabled={!!busy}
              options={[
                { value: "bearer", label: "Bearer token" },
                { value: "api-key", label: "API key in a header" },
                { value: "none", label: "None" },
              ]}
              onChange={(v) => setAuth(v as Auth)}
            />
          </div>
          {auth === "api-key" && (
            <label className="w-40 space-y-1">
              <span className={LABEL}>Header</span>
              <input className={INPUT} value={header} disabled={!!busy} onChange={(e) => setHeader(e.target.value.replace(/[^A-Za-z0-9-]/g, ""))} />
            </label>
          )}
          {canRead() && (
            <button type="button" className={PRIMARY_BUTTON} disabled={!address || !!wrongUrl || !!busy} onClick={read}>
              Read the API
            </button>
          )}
        </div>
        {auth !== "none" && address && !wrongUrl && canRead() && (
          <p className={HINT}>
            The token is read from <code>{tokenVariable(address)}</code> in <code>.env.local</code> (on a deployed site, its settings).
          </p>
        )}
        <FilePicker
          icon={FileJson}
          label="Or a sample answer"
          hint="A .json file the client sent, when you have no access yet"
          accept=".json,application/json"
          disabled={!!busy}
          value={answer?.sample}
          detail={answer?.sample ? `${n(items.length)} units` : null}
          onFiles={(f) => f[0] && readSample(f[0])}
        />
      </Step>

      {error && <Notice tone="error">{error}</Notice>}

      {answer && (
        <>
          <Step n={2} title="The list" hint={`${n(items.length)} units read`}>
            {lists.length > 1 && (
              <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                <span className={LABEL}>Where it is</span>
                <Select
                  aria-label="Where the list is"
                  value={list}
                  options={lists.map((l) => ({ value: l.path, label: `${l.path || "The answer itself"} (${n(l.size)})` }))}
                  onChange={(v) => {
                    setList(v);
                    setStale(true);
                  }}
                />
              </div>
            )}
            <PagingFields
              value={paging}
              onChange={(p) => {
                setPaging(p);
                setStale(true);
              }}
            />
            {stale && (
              <button type="button" className={BUTTON} disabled={!!busy} onClick={readAgain}>
                Read the units again
              </button>
            )}
            {missingUnits > 0 && !stale && (
              <Notice tone="warn">
                The API says it has {n(answer.total!)} units, but {n(items.length)} came. Set how it splits its list.
              </Notice>
            )}
          </Step>

          <Step n={3} title="Which field names the unit" hint="so each unit finds its area">
            {choices.length ? (
              <>
                <Select
                  aria-label="Field that names the unit"
                  value={match ? `${match.link}:${match.path}` : ""}
                  options={choices.slice(0, 12).map((c) => ({
                    value: `${c.link}:${c.path}`,
                    label: `${c.path} = ${{ unitRef: "Unit ID", id: "area ID", label: "name on the map" }[c.link]} (${n(c.matched)} of ${n(c.of)})`,
                  }))}
                  onChange={(v) => setMatch({ link: v.slice(0, v.indexOf(":")) as LinkBy, path: v.slice(v.indexOf(":") + 1) })}
                />
                {match?.link === "label" && <p className={HINT}>Each unit found keeps this as its Unit ID, so renaming it on the map later is safe.</p>}
              </>
            ) : (
              <Notice tone="error">No field of the API has the IDs or names of this project&apos;s units. Give the areas the client&apos;s IDs first (Import → Unit data and files…, or the outline&apos;s ID).</Notice>
            )}
          </Step>

          {match && (
            <Step n={4} title="What it fills" hint="a first guess: check it">
              <ul className="divide-y divide-hairline rounded-lg border border-hairline">
                {[...Object.entries(contract?.categories ?? {}).map(([id, c]) => [id, c.label, false] as const), ...Object.entries(contract?.values ?? {}).map(([id, v]) => [id, v.label, true] as const)].map(([id, label, number]) => {
                  const options = contract?.categories?.[id]?.options ?? [];
                  const field = fields[id];
                  const values = !number && field ? (found.find((f) => f.path === field.from)?.values ?? []) : [];
                  const own = values.filter((v) => !optionFor(options, v));
                  const money = number && field && contract?.values?.[id]?.prefix && statusCategory;
                  return (
                    <li key={id} className="space-y-2 px-3 py-2">
                      <div className="grid grid-cols-[1fr_270px] items-center gap-3">
                        <span className="min-w-0 truncate text-xs font-medium text-ink">
                          {label} <span className="font-normal text-ink-48">· {number ? "number" : "filter"}</span>
                        </span>
                        <Select aria-label={`API field for ${label}`} value={field?.from ?? ""} options={fieldOptions(id, number)} onChange={(v) => setField(id, v)} />
                      </div>
                      {own.length > 0 && (
                        <div className="space-y-1 rounded-md bg-parchment p-2">
                          <span className={LABEL}>The API&apos;s words for it</span>
                          {own.slice(0, 40).map((v) => (
                            <div key={v} className="grid grid-cols-[1fr_250px] items-center gap-3">
                              <span className="truncate text-xs text-ink">{v}</span>
                              <Select
                                aria-label={`${label}: ${v} means`}
                                value={field.map?.[v] ?? ""}
                                options={[{ value: "", label: "Shown as sent" }, ...options.map((o) => ({ value: o.value, label: o.label }))]}
                                onChange={(to) => setMap(id, v, to)}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      {money && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-80">
                          <span className={LABEL}>Visitors see it when {contract?.categories?.[statusCategory].label.toLowerCase()} is</span>
                          {contract?.categories?.[statusCategory].options.map((o) => {
                            const shown = field.showWhen?.[statusCategory];
                            const all = contract.categories![statusCategory].options.map((x) => x.value);
                            return (
                              <label key={o.value} className="flex cursor-pointer items-center gap-1">
                                <Checkbox
                                  checked={!shown || shown.includes(o.value)}
                                  onCheckedChange={(isOn) => {
                                    const next = all.filter((x) => (x === o.value ? isOn === true : !shown || shown.includes(x)));
                                    // At least one: never seen at all is "Not from the API".
                                    if (next.length) setFields((f) => ({ ...f, [id]: withShowWhen(f[id], statusCategory, next.length === all.length ? [] : next) }));
                                  }}
                                />
                                {o.label}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Step>
          )}

          {preview && match && (
            <section className="space-y-2 rounded-xl border border-hairline bg-parchment/60 p-4 text-xs text-ink-80" aria-label="What visitors will see">
              <h3 className="font-semibold text-ink">What visitors will see</h3>
              <p>
                <b className="text-ink">{n(matched)}</b> of {n(matched + preview.report.missing.length)} units on the map are live
                {answer.sample !== undefined && !address && ". With no address here, the site's server must be given it (UNITS_API_URL)"}.
              </p>
              {matched > 0 && Object.keys(fields).length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-ink-48">
                      <tr>
                        <th className="py-1 pr-3 font-medium">Unit</th>
                        {Object.keys(fields).map((f) => (
                          <th key={f} className="py-1 pr-3 font-medium whitespace-nowrap">
                            {contract?.categories?.[f]?.label ?? contract?.values?.[f]?.label ?? f}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.units.slice(0, EXAMPLES).map((u) => (
                        <tr key={u.id} className="border-t border-hairline">
                          <td className="py-1 pr-3 whitespace-nowrap text-ink">{u.id}</td>
                          {Object.keys(fields).map((f) => (
                            <td key={f} className="py-1 pr-3 whitespace-nowrap">
                              {contract?.categories?.[f]?.options.find((o) => o.value === u.categories[f])?.label ?? u.categories[f] ?? (u.values[f] !== undefined ? n(u.values[f]) : "–")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {problems.length > 0 && (
                <ul className="space-y-0.5 text-warning">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </DialogShell>
  );

  /** The filter a price can depend on: the units' status, else the first one the API fills. */
  function statusOf(all: Fields): string | undefined {
    const filled = Object.keys(contract?.categories ?? {}).filter((c) => all[c]);
    return filled.find((c) => c === "status") ?? filled[0];
  }
}

function withShowWhen(field: ContractDataField, category: string, allowed: string[]): ContractDataField {
  const showWhen = { ...field.showWhen };
  if (allowed.length) showWhen[category] = allowed;
  else delete showWhen[category];
  const next: ContractDataField = { ...field, showWhen };
  if (!Object.keys(showWhen).length) delete next.showWhen;
  return next;
}

function PagingFields({ value, onChange }: { value?: Paging; onChange: (p: Paging | undefined) => void }) {
  const type = value?.type ?? "none";
  const text = (label: string, current: string, commit: (v: string) => void, width = "w-28") => (
    <label className={`${width} space-y-1`}>
      <span className={LABEL}>{label}</span>
      <input className={INPUT} value={current} spellCheck={false} onChange={(e) => commit(e.target.value.trim())} />
    </label>
  );
  const sizes = value && value.type !== "next" && (
    <>
      {text("Size name", value.sizeParam ?? "", (v) => onChange({ ...value, sizeParam: v || undefined }))}
      {text("Size", value.size ? String(value.size) : "", (v) => onChange({ ...value, size: Number(v.replace(/\D/g, "")) || undefined }), "w-20")}
    </>
  );
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-52 space-y-1">
        <span className={LABEL}>How it comes</span>
        <Select
          aria-label="How the list comes"
          value={type}
          options={[
            { value: "none", label: "All in one answer" },
            { value: "page", label: "By page number" },
            { value: "offset", label: "By how many to skip" },
            { value: "next", label: "With the next page's address" },
          ]}
          onChange={(t) => onChange(t === "page" ? { type: "page", param: "page" } : t === "offset" ? { type: "offset", param: "offset" } : t === "next" ? { type: "next", path: "next" } : undefined)}
        />
      </div>
      {value?.type === "next" ? text("Where it is", value.path, (v) => onChange({ type: "next", path: v }), "w-40") : value && text("Its name", value.param, (v) => onChange({ ...value, param: v }))}
      {sizes}
    </div>
  );
}
