/**
 * The starter pack: every POC as a client would send it, by the client kit's
 * own standard, made only from what the POCs already have.
 *
 *   npm run kit:pack -- --out ~/Downloads/poc-starter-pack [--poc ../interactive-map-poc]
 *
 * Per POC: data/ (workbook, API answers, finished project), files/ (named by
 * the rule: units/, types/, and project/ for everything else) and extra/ (the
 * unit list as a PDF and a crooked scan, to test reading documents; needs
 * Chrome and poppler). Each part goes through kit:check's own checks, and any
 * error stops it. Never writes into a folder that exists.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { resolveProject } from "../contract/resolve.ts";
import type { ContractHotspot, ContractMedia, ContractProject } from "../contract/schema.ts";
import { checkUnitsResponse, PAGE_SIZE, type UnitsApiResponse, type UnitsApiUnit } from "../contract/units-api.ts";
import { checkFiles, checkSheet, type Finding, workbook } from "../lib/client-kit.ts";
import { sheetColumns, UNIT_ID } from "../lib/draft-import.ts";
import { TRAVEL } from "../lib/landmark-sheet.ts";
import { readWorkbook } from "../lib/sheet.ts";
import { type WriteSheet, writeXlsx } from "../lib/xlsx-write.ts";
import { loadTemplates } from "./kit-files.mts";

const { values: args } = parseArgs({ options: { out: { type: "string" }, poc: { type: "string", default: "../interactive-map-poc" } } });
if (!args.out) throw new Error("Usage: npm run kit:pack -- --out <new folder> [--poc <POC repo>]");
const OUT = path.resolve(args.out);
const POC = path.resolve(args.poc);
if (fs.existsSync(OUT)) throw new Error(`${OUT} exists: choose a new folder, or move the old one away`);

/** What the units can't say themselves: the template, its names of places, and where a POC's other files are. */
const PACKS: Record<string, { title: string; template?: string; also?: string[]; note: string; place: (u: UnitsApiUnit, level: string) => string | undefined }> = {
  uae: {
    title: "UAE villa community", template: "masterplan-villas", note: "Prices and statuses are made up. Some images and the place names come from a real development: check before sharing outside the team.",
    place: (u, level) => {
      const villa = u.kind === "villa";
      const cluster = String(u.location?.cluster ?? "Town Centre");
      return ({ site: "Masterplan", district: villa ? (cluster.endsWith("MT05") ? "Lakeside District" : "Garden District") : "Town Centre", cluster, villa: villa ? u.name : undefined, building: villa ? undefined : String(u.location?.building), unit: villa ? undefined : u.name } as Record<string, string | undefined>)[level];
    },
  },
  "coral-bay": { title: "Coral Bay Residences", template: "floors-first", note: "Fictional. Some building images still need their licence confirmed (CREDITS.md).", place: (u, l) => tower(u, l, { location: "Jumeirah" }) },
  "lumen-ridge": { title: "Lumen Ridge", template: "facade-video", note: "Fictional, on stock media. A few aerial photos still need their licence confirmed (CREDITS.md).", place: (u, l) => tower(u, l, { city: "City" }) },
  "maserati-island": { title: "Maserati Island", template: "orbit-tower", note: "Made-up units under a real project's name: check before sharing outside the team.", place: (u, l) => tower(u, l, { site: "Island" }) },
  "verdes-by-haven": { title: "Verdes by Haven", template: "skyline-towers", also: ["uae", "palm-jumeirah", "dubai-marina"], note: "Made-up units under a real project's name: check before sharing outside the team. The photos need their credit where shown (CC BY, CC BY-SA).", place: (u, l) => tower(u, l, { location: "Dubai", skyline: "Dubai Marina" }) },
};
function tower(u: UnitsApiUnit, level: string, top: Record<string, string>) {
  // Mistral's second tower has the same name as its first.
  const building = u.id.startsWith("mis2-") ? "Mistral Tower 2" : (u.kind === "villa" ? "Island villas" : String(u.location?.building ?? ""));
  return ({ ...top, building, floor: `Floor ${u.location?.floor ?? 0}`, unit: u.name } as Record<string, string>)[level];
}

const read = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
const templates = loadTemplates();
const stop = (what: string, findings: Finding[]) => {
  const errors = findings.filter((f) => f.level === "error");
  if (errors.length) throw new Error(`${what}:\n${errors.slice(0, 8).map((e) => `  ${e.text}`).join("\n")}`);
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
/** What a unit shows: its own media, and those of the page or plan it opens. */
function mediaOf(p: ContractProject, h: ContractHotspot): { kind: string; part?: string; src: string }[] {
  const out: { kind: string; part?: string; src: string }[] = [];
  const add = (kind: string, src: string | undefined, part?: string) => src && !out.some((x) => x.src === src && x.kind === kind) && out.push({ kind, src, part });
  const opens = p.scenes.find((s) => s.id === h.link);
  const pages = [h.info?.details, opens?.details];
  for (const m of (h.info?.media ?? []).filter((x): x is ContractMedia => "src" in x)) {
    if (m.type === "tour") add("tour", m.src, slug(m.label?.split(" · ")[1] ?? ""));
    else if (m.type === "image") add(/plan|floor/i.test(m.label ?? "") ? "plan" : "photo", m.src);
    else if (m.type === "pdf") add("cutsheet", m.src);
    else add(m.type, m.src);
  }
  if (!out.some((x) => x.kind === "plan")) add("plan", pages.find((d) => d?.plan)?.plan ?? (opens && !opens.hotspots?.length && !opens.details ? opens.image : undefined));
  for (const d of pages) {
    // A shared page's cutsheet is of the one unit it describes.
    if (d && (d === h.info?.details || d.unitRef === h.id)) add("cutsheet", d.cutsheet);
    for (const src of [...(d?.interior ?? []), ...(d?.gallery ?? [])]) add("photo", src);
  }
  // One of each, except photos and rooms.
  return out.filter((x, i) => x.kind === "photo" || x.kind === "tour" || out.findIndex((y) => y.kind === x.kind) === i);
}

const summary: string[] = [];
for (const [id, pack] of Object.entries(PACKS)) {
  const dir = path.join(OUT, id);
  const source = fs.readFileSync(path.join(POC, "data/pocs", id, "project.json"), "utf8");
  // Shared media (by type) put onto each unit, as the viewer shows it.
  const p = resolveProject(JSON.parse(source) as ContractProject) as ContractProject;
  // Grey stand-ins nothing shows any more aren't worth sending.
  const ledger = path.join(POC, "data/pocs", id, "placeholders.json");
  const unused = new Set(fs.existsSync(ledger) ? Object.keys(read(ledger)).filter((src) => !source.includes(src)) : []);
  const head: Omit<UnitsApiResponse, "page" | "pageSize" | "total"> = read(path.join(POC, "data/reference-api", `${id}.json`));
  const units = head.units;
  const template = templates.find((t) => t.id === pack.template);
  const write = (file: string, data: string | Uint8Array) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), data);
  };

  // ── data/ ──
  const pages = Math.ceil(units.length / PAGE_SIZE.max);
  for (let page = 1; page <= pages; page++) {
    const answer: UnitsApiResponse = { ...head, page, pageSize: PAGE_SIZE.max, total: units.length, units: units.slice((page - 1) * PAGE_SIZE.max, page * PAGE_SIZE.max) };
    stop(`${id} API page ${page}`, checkUnitsResponse(answer).map((text) => ({ level: "error", text })));
    write(`data/units-api${pages > 1 ? `-page-${page}` : ""}.json`, JSON.stringify(answer, null, 2) + "\n");
  }
  const shape = new Map(p.scenes.flatMap((s) => (s.hotspots ?? []).filter((h) => h.categories?.status).map((h) => [h.id, h] as const)).reverse());
  // Prefer the outline with the fullest card (a floor plan's, not a façade's).
  for (const s of p.scenes) for (const h of s.hotspots ?? []) if (h.info && (h.info.media?.length ?? 0) >= (shape.get(h.id)?.info?.media?.length ?? 0)) shape.set(h.id, h);
  const own = ([["View", (u) => u.attributes?.view], ["Bathrooms", (u) => u.bathrooms], ["Parking", (u) => u.parking]] as [string, (u: UnitsApiUnit) => unknown][]).filter(([, get]) => units.some((u) => get(u) != null));
  const text = (v: unknown) => (v == null ? undefined : typeof v === "number" ? v : String(v));
  let sheets: WriteSheet[];
  if (template) {
    sheets = workbook(template);
    const cols = sheetColumns(template);
    const levelOf = (u: UnitsApiUnit) => (id === "uae" && u.kind === "villa" ? "villa" : "unit");
    sheets[0].rows = [
      [...sheets[0].rows[0], ...own.map(([label]) => label)],
      ...units.map((u) => [
        u.id,
        ...cols.map((c) => {
          if (!c.field) return text(pack.place(u, c.level));
          if (c.level !== levelOf(u)) return c.level === "floor" && c.field.kind === "value" ? text(u.location?.floor) : undefined;
          const h = shape.get(u.id);
          // Status and price as the API has them; the rest from the shape.
          if (c.field.id === "price") return text(u.price);
          const value = c.field.id === "status" ? (u.status === "unreleased" ? "unassigned" : u.status) : c.field.kind === "category" ? h?.categories?.[c.field.id] : h?.values?.[c.field.id];
          return c.field.kind === "category" ? c.field.options?.find((o) => o.value === value)?.label : text(value);
        }),
        ...own.map(([, get]) => text(get(u))),
      ]),
    ];
  } else
    sheets = [{ name: "Units", rows: [[UNIT_ID, "Building", "Floor", "Unit", "Type", "Status", "Built-up area (sq ft)", "Price", "Bedrooms", ...own.map(([l]) => l)], ...units.map((u) => [u.id, pack.place(u, "building"), pack.place(u, "floor"), u.name, u.type, u.status, text(u.areas?.total), text(u.price), text(u.bedrooms), ...own.map(([, get]) => text(get(u)))])] }];
  // The landmarks of the scene with routes: a row per place and way to it.
  const near = p.scenes.find((s) => s.routes?.length);
  const page = sheets.find((s) => s.name === "Landmarks");
  if (near && page) {
    const name = (at: string) => near.markers?.find((m) => m.id === at)?.label;
    for (const m of (near.markers ?? []).filter((x) => !x.link))
      for (const r of [...(near.routes ?? []).filter((x) => x.to === m.id), undefined].filter((x, i) => x || i === 0))
        page.rows.push([m.label, m.category && p.markerCategories?.[m.category]?.label, m.info?.description, ...m.point, r && name(r.from), r?.mode && TRAVEL[r.mode], r?.distance, r?.minutes, undefined, r?.color]);
  }
  write("data/units.xlsx", writeXlsx(sheets));
  if (template) {
    const [sheet] = readWorkbook("units.xlsx", fs.readFileSync(path.join(dir, "data/units.xlsx")));
    stop(`${id} workbook`, checkSheet(template, sheet.headers, sheet.rows).findings);
  }
  fs.copyFileSync(path.join(POC, "data/pocs", id, "project.json"), path.join(dir, "data/project.json"));

  // ── files/ ──
  const used = new Set<string>();
  const copy = (src: string, to: string) => {
    const from = path.join(POC, "public", src);
    if (!fs.existsSync(from)) return;
    used.add(src);
    fs.mkdirSync(path.dirname(path.join(dir, "files", to)), { recursive: true });
    fs.copyFileSync(from, path.join(dir, "files", to));
  };
  const byType = new Map<string, UnitsApiUnit[]>();
  for (const u of units) byType.set(u.type, [...(byType.get(u.type) ?? []), u]);
  for (const [type, all] of byType) {
    const media = all.map((u) => ({ u, list: shape.has(u.id) ? mediaOf(p, shape.get(u.id)!) : [] }));
    for (const kind of ["plan", "cutsheet"]) {
      const srcs = new Set(media.flatMap((m) => m.list.filter((x) => x.kind === kind).map((x) => x.src)));
      if (srcs.size === 1 && media.every((m) => m.list.some((x) => x.kind === kind))) copy([...srcs][0], `types/${type}-${kind}${path.extname([...srcs][0])}`);
      else for (const { u, list } of media) for (const x of list.filter((y) => y.kind === kind)) copy(x.src, `units/${u.id}-${kind}${path.extname(x.src)}`);
    }
    // Photos, rooms and films are the same for the whole type: one unit's stand for all.
    const typical = media.reduce((a, b) => (b.list.length > a.list.length ? b : a)).list;
    const count: Record<string, number> = {};
    for (const x of typical.filter((y) => y.kind !== "plan" && y.kind !== "cutsheet")) {
      const n = (count[x.kind] = (count[x.kind] ?? 0) + 1);
      copy(x.src, `types/${type}-${x.kind}${x.kind === "photo" ? `-${n}` : x.kind === "tour" ? `-${x.part || n}` : ""}${path.extname(x.src)}`);
    }
  }
  for (const root of [`projects/${id}`, ...(pack.also ?? [])])
    for (const rel of fs.readdirSync(path.join(POC, "public", root), { recursive: true }) as string[]) {
      const src = `/${root}/${rel}`;
      if (fs.statSync(path.join(POC, "public", src)).isFile() && !used.has(src) && !unused.has(src)) copy(src, `project/${root === `projects/${id}` ? "" : `${root}/`}${rel}`);
    }
  const files = (fs.readdirSync(path.join(dir, "files"), { recursive: true }) as string[]).filter((f) => fs.statSync(path.join(dir, "files", f)).isFile());
  stop(`${id} files`, checkFiles(files, units.map((u) => u.id), [...byType.keys()]));

  // ── extra/ ──
  const extra: string[] = [];
  try {
    const tmp = fs.mkdtempSync(path.join(OUT, ".tmp-"));
    const esc = (s: unknown) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
    const cells = (u: UnitsApiUnit) => [u.id, pack.place(u, u.location?.cluster ? "cluster" : "building"), u.location?.floor, u.type, u.status, u.areas?.total ?? u.areas?.plot ?? u.areas?.interior, u.price ? `${head.currency} ${u.price.toLocaleString("en")}` : "On request"];
    fs.writeFileSync(path.join(tmp, "l.html"), `<meta charset=utf-8><style>@page{size:A4;margin:14mm}body{font:10px Arial}h1{font-size:19px;margin:0}p{color:#b42318;font-weight:bold}table{border-collapse:collapse;width:100%}th{background:#1f2937;color:#fff;text-align:left}th,td{padding:4px 6px;border-bottom:1px solid #ddd}tr{break-inside:avoid}thead{display:table-header-group}</style><h1>${esc(pack.title)}: unit list</h1><p>SAMPLE DATA FOR TESTING. Not real availability or prices.</p><table><thead><tr>${["Unit ID", "Building / cluster", "Floor", "Type", "Status", `Area (${head.areaUnit})`, "Price"].map((h) => `<th>${h}`).join("")}</thead><tbody>${units.map((u) => `<tr>${cells(u).map((v) => `<td>${esc(v)}`).join("")}`).join("")}</table>`);
    fs.mkdirSync(path.join(dir, "extra"));
    execFileSync("google-chrome", ["--headless=new", "--no-first-run", `--user-data-dir=${tmp}/chrome`, "--no-pdf-header-footer", `--print-to-pdf=${dir}/extra/unit-list.pdf`, `file://${tmp}/l.html`], { stdio: "ignore", timeout: 60_000 });
    execFileSync("pdftoppm", ["-f", "1", "-l", "1", "-r", "130", "-png", "-singlefile", `${dir}/extra/unit-list.pdf`, `${tmp}/scan`]);
    const { default: sharp } = await import("sharp");
    await sharp(`${tmp}/scan.png`).rotate(0.8, { background: "#e9e7e1" }).blur(0.5).jpeg({ quality: 72 }).toFile(path.join(dir, "extra/unit-list-scan.jpg"));
    extra.push("unit-list.pdf", "unit-list-scan.jpg");
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (e) {
    console.warn(`  ${id}: no extra/ (${(e as Error).message.split("\n")[0]})`);
  }

  const credits = path.join(POC, "docs/pocs", id, "CREDITS.md");
  if (fs.existsSync(credits)) fs.copyFileSync(credits, path.join(dir, "CREDITS.md"));
  const at = (d: string) => files.filter((f) => f.startsWith(d)).length;
  write("README.md", `# ${pack.title}\n\n${pack.note}\n\nTemplate: ${template ? `**${template.name}** (\`${template.id}\`)` : "none yet"} · ${units.length} units\n\n| Folder | What |\n|---|---|\n| \`data/units.xlsx\` | The unit workbook, filled in |\n| \`data/units-api…json\` | The same units as the API answers |\n| \`data/project.json\` | The finished project |\n| \`files/units/\` | ${at("units/")} files named by Unit ID |\n| \`files/types/\` | ${at("types/")} files named by type |\n| \`files/project/\` | ${at("project/")} project files: maps, buildings, floors, icons, films |\n${extra.length ? "| `extra/` | The unit list as a PDF and as a crooked scan, to test reading documents |\n" : ""}`);
  summary.push(`| \`${id}\` | ${pack.title} | ${template ? `\`${template.id}\`` : "–"} | ${units.length.toLocaleString("en")} | ${files.length} |`);
  console.log(`✔ ${id}: ${units.length} units, files: ${at("units/")} by unit, ${at("types/")} by type, ${at("project/")} project`);
}
fs.writeFileSync(path.join(OUT, "README.md"), `# Starter pack\n\nEvery demo project as a client would send it, by the client kit's standard: the same\nUnit ID in the workbook, the API answer and the file names. **Prices and availability\nare made up.** Made by \`npm run kit:pack\` in the editor repo from the demos' own files.\n\n| Folder | Project | Template | Units | Files |\n|---|---|---|---|---|\n${summary.join("\n")}\n\n## Try it\n\n| To test | Use |\n|---|---|\n| A new project from Excel | New project → the template → **From a spreadsheet** → \`data/units.xlsx\` |\n| Files and extra columns onto units | Open the project, **Import → Unit data and files…**, then \`data/units.xlsx\` and the \`files/\` folder |\n| The checker | \`npm run kit:check -- --template floors-first --sheet coral-bay/data/units.xlsx --files coral-bay/files\` |\n| Reading PDFs and scans | \`extra/\` |\n\nReal client data must not be added to this folder.\n`);
