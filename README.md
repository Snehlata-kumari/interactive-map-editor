# Interactive Map — starter

A reusable starter for "click on the image to explore" projects: masterplans,
site plans, buildings, floor plans, campus maps. Any image works.

- **Viewer** — pan / zoom / pinch, coloured clickable areas, tooltips, a
  details card, a legend that filters, a breadcrumb, and a zoom-in transition
  from one image ("scene") to the next.
- **Editor** (`/editor`; saves to files in `npm run dev`, to your browser when
  deployed) — upload images, trace areas (by hand or
  with a one-click magic wand), align an SVG from a designer, fill in the
  details, link scenes together, Save. **No code changes needed.**

Everything the site shows lives in one file: `data/project.json`.

---

## Start a new project (checklist)

1. Copy this folder, rename it, run `npm install`, then `npm run dev` — or,
   in the editor, **Projects (top bar): new, open, delete**: pick a
   **Template** (or Blank), type a name, **Create** / **Continue**. Blank: the
   open project is saved and kept in `data/projects/`, and you start empty.
   With a template, its form opens (below) with the name filled in. Open a
   project again from the same list; the bin deletes one (not the open one).
   **Templates and drafts…** (same place, or `/editor/new`, which has the same
   name and Template choice at the top) shows a card per registered template (picture, version,
   hierarchy, features); a card lists everything a project on it needs (data,
   files with their rules, shared media), the list to send a client. A
   separate card explains how a new template is registered. **Start filling it
   in** opens a form generated from the template: the project's data by
   section, branding, project files, then the hierarchy (add buildings,
   floors, units… several at once), each with its data and files. Uploads are
   checked against the template's rules (any common image or video format, no size limits); a
   reusable file (a typical floor plan) can be picked for several items. Every
   change is saved as a draft (`data/drafts/`, uploads in `public/drafts/`,
   both git-ignored), listed under **Continue a draft**; the side list shows
   what is still missing. **From a spreadsheet** fills the hierarchy from the
   client's .xlsx / .csv (download the **Blank sheet** for the headers: a
   column per level to place each row, a column per field; choices by label
   or value): it shows what it adds, updates and skips before **Apply**, and
   only filled cells change anything. **Shared media** (plans per unit type,
   photo sets, VR tours) are made once, belong to the project or a building,
   and are given by rules ("every residence", "Residence type is 2 Bedroom");
   an item's card can choose another (a building's choice goes to all its
   units). When nothing is left to do, **Make the project** writes it: its
   own folder of files (`public/projects/<slug>/`, copied from the draft)
   and its file (`data/projects/<slug>/project.json`, the POC site's format,
   checked by the contract; an existing slug is never overwritten). Each item
   with its view (a façade, a floor plan…) is a scene; the items on it are
   outlines (or markers) with their data, placed as small squares in a row to
   be traced; the form lists what's left to do. When several items at the top
   have their own view (four city views), choose the **Starting view**: the
   others become markers on it. **Open in the editor** files
   the open project away and opens the new one. The bin deletes a waiting project
   (its file or folder in `data/projects/`; its images stay in `public/`;
   never the open one). Only one project is open at a time — it is
   `data/project.json`, the one the viewer shows.

   **On the deployed site** (and with `?browser` in dev, e.g.
   `/editor/new?browser`) all of this works the same, but in the browser, like
   the hosted editor: drafts and their uploads are kept in that browser
   (IndexedDB), uploads are checked there, the spreadsheet is read there, and
   **Make the project** adds the project to that browser's project list. Each
   person's drafts and projects stay in their own browser: send a project to
   someone with **File → Download backup**.
2. Open **http://localhost:3001/editor**.
3. **Scenes** (left panel) → **+ Add scene (image)** for every image — e.g.
   overview, masterplan, each phase, each unit type. Delete scenes you don't need.
4. **Categories** → e.g. *Available / Reserved / Sold* with colours.
5. On each scene: **Auto-detect** the plots, then **Number** them (below).
6. Select shapes (one, or many with Shift+drag) and set **Category**, **Opens
   scene** (the image clicking it zooms into), **Details**, etc.
7. Save — see *JSON* below. **Preview ↗** opens the viewer.
8. Commit `data/project.json` and `public/scenes/`. Deploy with
   `npm run build && npm run start` (or any Next.js host).

## Drawing on a map image (no reference)

Any image works on its own. With no reference image, the tool bar at the bottom
reads **Draw on this map**: **Polygon** (P — click the corners, click the
first point or press Enter to close), **Wand** (W — one click inside an area
with clear edges), **Auto-detect** (D), **Line**. Select an area: the right
panel shows its **SVG path** (in the image's pixels) with *Copy path* /
*Copy points (%)*. **Export**: *⬇ SVG file* (one `<path id>` per area, sized
like the image), *⬇ Paths (JSON)* (`[{ id, label, kind, d }]`), *⧉ Copy paths*.

## The hosted editor (Vercel / any deployment)

A deployed site can't write files, so there `/editor` keeps everything **in the
visitor's own browser** (IndexedDB) instead of `data/` and `public/`:

- **Save** (Ctrl+S) stores the project and its uploaded images in this browser —
  per device and browser, and lost if site data is cleared. Use **File →
  Download backup** (images included) and **Open a backup…** to move or restore it.
- **Projects (top bar)** lists the projects saved in this browser (new / open / delete).
- **Preview ↗** opens `/preview`, the saved project as visitors would see it.
- Drawing, Wand, Auto-detect, reference images, numbering, plot details (stored
  in the project) and all exports (SVG, paths, JSON) work.
- **Generate from reference** works too: the browser sends the scene's two
  images with each run. Vercel takes at most 4.5 MB per request, so when the
  two images are bigger together they are uploaded to **Vercel Blob** first
  (and deleted once read) — connect a **private** Blob store to the Vercel
  project (Storage → Blob; it sets `BLOB_READ_WRITE_TOKEN`). Plots on a big
  map take 1–3 minutes: Vercel's function time limit (`maxDuration` 300 s)
  and memory (2 GB default) apply; if a run is cut off, use `npm run dev`.
- **Import from GIS files** works too: the browser reads the map PDF itself
  (pdf.js — no poppler on Vercel), the site runs the import and sends the
  project back, and it is saved in your browser like any other. The masterplan,
  phase images and PDF are well over 4.5 MB together, so this needs the same
  **Vercel Blob** store. *Carry over plots* uses the open project as last saved.

### Signing in (deployed site)

**View on POC**, **Generate from reference** and the GIS import cost money or write storage, so a
deployed site has them switched off until sign-in is set up ([Backend setup](#backend-setup)).
`npm run dev` needs none.

### View on POC (deployed editor → deployed POC site)

For work kept in the browser (and `npm run dev`). Shared projects are published instead
([Shared projects](#shared-projects)).

**Preview → View on POC** (top bar) saves the project, sends it with its files to this site's storage
and opens it on the POC site at `/preview/live-…`. From then on every **Save** updates that
page within a few seconds, so the two can be open side by side. Each project has its own
link, which can't be guessed but works for anyone who has it; only the browser that made the
project can change it. Deleting the project (Projects list) removes its page.

Setup on Vercel, once:

| Project | Do |
|---|---|
| Editor | Storage → Blob: create and connect a **private** store (sets `BLOB_READ_WRITE_TOKEN`). Variable `POC_URL` = the POC site's address |
| POC | Variables `EDITOR_URL` = the editor's address, `PREVIEW` = `1` |

Redeploy both, and turn off Vercel's Deployment Protection for the addresses you share.
Anyone who can open the editor can use its storage. In dev, `/editor?browser` with `POC_URL`
in `.env.local` does the same with files in `data/published/`. Code: `lib/publish.ts`,
`lib/publish-id.ts`, `lib/store/published-store.ts`, `app/api/publish/`, `app/published/`.

The public viewer (`/`, `/scene/<id>`) still shows the deployed `data/project.json`.
To publish a map there, download it from the hosted editor, put it in
`data/project.json` (and its images in `public/scenes/`), take both out of `.vercelignore`
(it keeps this repo's projects off the deployed site), commit and deploy.
In `npm run dev`, open `/editor?browser` to try the hosted mode locally.

## Shared projects

With sign-in set up, **Help → Shared projects** (`/projects`) keeps projects on the server, so
they open on any computer. Signing in opens this page. Add people by email on a project's **Share** page:

| Access | Open, download | Edit, upload | Share, hand over, delete |
|---|---|---|---|
| Owner (who made it) | yes | yes | yes |
| Can edit | yes | yes | no |
| Can view | yes | no | no |
| Site admin | yes, every project | yes | yes |

Someone without an account yet sees the project once they create one with that address (no email
is sent for this). Deleted projects can be restored for 30 days. To move earlier work: download
it from the editor, create a shared project, then open that file in it.

**From a template:** choose one next to the name, fill in its form (saved on the server, only
yours), then **Make the project**. Features of the POC site that the template sets show only
there.

### Publishing a shared project

**Publish** (top bar of the editor, or in the projects list) opens the project's page:

- **Publish** puts what was last saved live as a new version. Saving alone changes nothing for
  visitors. The application reads `/api/projects/<address>?format=contract` (the POC site:
  `/preview/<address>`); the address is chosen at the first publish and then stays.
- **Restore** makes an earlier version the live one again. Your work in the editor isn't
  changed, so publishing afterwards puts the newer work back.
- **Preview link** shows the saved, unpublished work to anyone with the link, for 7 days.
- **Unpublish**, or deleting the project, stops showing it. Versions are kept.

A project that doesn't pass the contract's checks isn't published; the message says what to fix.
`POC_URL` is needed for preview links and the "Open it there" link.

### Unit data

**Units** (projects list) changes status, price and area without the editor. A change shows in
the application at once, with no publish; an empty field means "as published", and changes stay
when you publish or restore a version.

- **By hand:** one row per unit, with search.
- **Spreadsheet:** `.xlsx` or `.csv` with a Unit (or Plot) column and Status, Price or Area. You
  see what will change before applying; other columns aren't read.
- **Client's API:** **Update from the client's API** reads the project's **Connect API**
  settings when you press it. A deployed site calls only hosts listed in `UNITS_API_HOSTS`,
  never a private address. Where the application reads that API itself, its values win.

A price the API settings hold back (for a sold unit, say) stays held back.

Shared projects need `npm run db:migrate`, and on Vercel a private Blob store for images and publishing.

## Deploying

Full steps for Vercel: [docs/deploy.md](docs/deploy.md). API reference (Swagger UI):
`/api-docs.html`, from `public/openapi.json`; a test fails when a route is missing from it.

### Copies, keys and history

- **Earlier work:** on the shared projects page, **Bring in earlier work** copies a
  project kept in this browser (admins: also one that came with the site), with its
  pictures, or imports GIS files straight into a new shared project.
- **Duplicate:** **More → Duplicate** makes your own copy: draft, pictures, template
  and unit data, not its people, versions or keys.
- **Activity:** **More → Activity** lists who did what. Admins also have **All activity**.
- **API keys:** on **Units**, the owner adds a key for a client's own system, which
  then uses `GET` / `PUT /api/client/projects/<id>/units` with
  `Authorization: Bearer <key>`.
- **Backups (optional):** `npm run backup` / `npm run restore` ([docs/deploy.md](docs/deploy.md)).

## Backend setup

Sign-in, shared projects, publishing and unit data need a database. With nothing configured the
app still runs, keeping projects in files (`npm run dev`) or in the browser (deployed). The design
is in [docs/proposal-editor-backend.md](docs/proposal-editor-backend.md).

1. **Database:** make a Postgres database (on [Neon](https://neon.com), or any Postgres) and put
   its connection string in `DATABASE_URL` (`.env.local`, and the deployment’s settings). Use a
   different database for local, preview and production.
2. **Files:** connect a private Vercel Blob store (`BLOB_READ_WRITE_TOKEN`).
3. **Sign-in:** `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `BETTER_AUTH_URL` (the site's
   address, locally `http://localhost:3001`), `ADMIN_EMAILS` (yourself) and, if wanted,
   `ALLOWED_EMAILS` (addresses, or `@company.com`).
4. **Email:** a [Resend](https://resend.com) API key in `RESEND_API_KEY` and a sender on a domain
   you verified there in `EMAIL_FROM`. Without them `npm run dev` prints each email in the
   terminal, and a deployed site can't create accounts or reset passwords.
5. **Google button (optional):** in [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   make an OAuth client of type *Web application* with the redirect address
   `<site>/api/auth/callback/google`; put its ID and secret in `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET`.
6. **Tables:** `npm run db:migrate` (`npm run db:status` shows what is pending first). Run it again after pulling changes that add migrations.
7. **Check:** open `/api/health` (`{ "ok": true }`), then `/sign-up`: create your account with an
   address from `ADMIN_EMAILS` and set the password from the email.

Sign-in switches on when `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are all set.

### Accounts

- **Create account** (`/sign-up`): only an address in `ADMIN_EMAILS` / `ALLOWED_EMAILS`, or invited.
  It asks for no password: one is set from the emailed link, so only the owner of the address can.
- **Forgot password** (`/forgot-password`): emails a link that works for one hour. Setting a new
  password signs out every device.
- **Profile** (**Help → Profile**):
  - name, password, and signing out your other devices;
  - **two-step sign-in**: a code from an authenticator app, with one-time backup codes (password
    sign-in only; Google accounts use Google's own);
  - **delete account**: from an emailed link. The only admin can't delete theirs.
- **People** (**Help → People**, admins): invite (sends an email), make admin, disable, and reset
  two-step for someone who lost their phone and backup codes.

## 0 · Reference image (optional)

A **reference image** is any picture of the same area with the plots marked —
a CAD export, a masterplan PDF page, a render with plot lines drawn on it. It
does **not** have to be the same picture, size, crop or angle as your image:
you place it on top, then trace or auto-detect on it, and the shapes land on
your image. Visitors never see it.

1. Add the scene with **your image** (the one visitors see).
2. *Scene settings (right panel) → Reference image → + Add reference image*.
3. The **Images** bar: *Side by side* (default), *Your image*, *Reference* or
   *Overlay* (with a reference-opacity slider).
   - **Side by side** shows the reference exactly as it is on the left (no
     plots drawn over it) and your image with its plots on the right.
   - A green crosshair follows your pointer on the other side (same spot);
     *Follow your image* keeps the reference panned / zoomed with your image.
   - Matching points: click a spot on the left, then the same spot on the
     right. Drag a pink (left) or blue (right) point to fine-tune it.
4. **Place reference…** — three ways, which combine:
   - **1 · Automatic** — *Auto-align* finds position + size by matching the
     pictures, or their edges when they look different. No rotation (rotate
     by hand first). It tells you when it isn't confident.
   - **2 · By hand** — drag **✥** to move, **⟳** to rotate (Shift = 15°
     steps), corners to scale, edge handles to stretch (Alt = from the
     centre); or type **X / Y / Width / Height / Rotation / Skew**. *Lock*
     hides the handles so it can't be moved by accident.
   - **3 · Matching points (exact)** — *+ Add matching point* → click a sharp
     spot on the reference (a site corner, a road junction) → click the same
     spot on your image. Pick the **fit**:
     - *Straight* — same drawing at another size / angle (3+ points);
     - *Perspective* — a different camera angle (4+ points);
     - *Flexible* — bends so every point lands exactly: a plan vs a render,
       a different render (3+ points; add more where it's off).
     The panel shows the average error. Drag a blue point to fine-tune it.
5. Everything is saved with the scene (`trace` in the JSON: `transform`,
   `warp`, `points`, `opacity`, `locked`), so it only has to be done once.
6. Detect: **Auto-detect** / **Wand** read the reference (*Detect / wand read:
   the reference image*) and place results on your image through the fit.
   - Reference is a **clean drawing** (CAD / PDF): *Inside the same outline
     colour* — tested on a reference rotated 8° in a different style: all 36
     plots, each within ~0.1% of its true position.
   - Reference is **your same render with lines drawn on it**: *Compare with
     your image* (see its settings below).
   - Or just trace by hand on top of it (*Polygon*, Overlay view).
7. **Preview only shows saved work** — the button saves first ("Save & preview").

### Generate from reference (one button)

Tick **several kinds at once** to get them together — e.g. *Coloured areas*
and *Amenity icons*: they run one after the other into one orange preview and
one **Add** (one Ctrl+Z). Areas, lines and pins always live side by side.
*Replace … already here* (on the orange bar) swaps the earlier results of the
same kinds for the new ones: the scene's areas, its pins in the amenity types
being added, its lines with the same ids — never hand-placed pins.

Each generator first **fine-tunes the reference's placement** against your
image (`scripts/lib/placement.mjs`: size and position, coarse to fine), and
the editor keeps the fine-tuned placement on the scene (unless 3+ matching
points define it). A placement a few percent off no longer spoils the result.

Once the reference is placed (**Place reference… → Auto-align**), click
**Generate from reference…** in the Images bar and pick what the reference shows:

- **Coloured areas** — your picture with neighbourhoods / phases tinted in
  colour and their names written on them (a sales map). Each area is outlined,
  coloured like the reference and named from the text inside it (areas whose
  name can't be read are called *Area N* — rename them). ~20 s.
- **Numbered areas** — your picture with plot lines drawn on it and a label in
  a white box on each plot; see the script below. 1–3 min. The phase prefix
  (`MT11`, `MT12`…) is read from the labels; type a **Plot ID prefix** to name
  them `<prefix>-V<type>-<nnn>` instead (e.g. `ALM-MT11`).
- **Amenity icons** — small round badges marking amenities (park, cycling,
  dining…). A *pin* at each badge, grouped by type (same symbol + colour): one
  category per type, holding the type's icon — cut from the reference to start
  with. Give a type your own icon with the round icon button next to it under
  **Categories** (every pin of that type changes), or one pin its own icon in
  the shape panel (**Icon → Upload…**). Pins with an icon show it at the spot
  (size: `style.iconSize`, default 28 px). A few seconds.
  **No icons of your own?** Not needed: generated types start with the icon
  cut from the reference; the icon menu also has 18 **built-in symbols**
  (park, dining, café, cycling, jogging, school, shopping, water, mosque, gym,
  playground, parking, health, bus, metro, community, info, landmark) drawn in
  white on the category's colour — stored as `"icon": "builtin:park"` etc.
  (`lib/icons.ts`). *No icon* = the pin shows its name as a coloured label.
  CLI: `npm run amenities:from-reference -- <sceneId> --preview /tmp/check.jpg`.
- **Coloured lines** — your picture with routes drawn on it in bright colours,
  solid or dashed (metro / bus lines, roads). Each route becomes a *line* shape
  in the same colour, dashed where the reference is dashed. A few seconds.
  Pieces of one route split by a station marker are joined; a branch is its
  own line. CLI: `npm run lines:from-reference -- <sceneId> --preview /tmp/check.jpg`.

The results show in orange; click a wrong one to skip it, then **Add**, then
**Save**. The server runs `scripts/areas-from-reference.mjs` /
`scripts/plots-from-reference.mjs` on the scene (`app/api/generate`; the
hosted editor sends the images along, see above).
From a terminal: `npm run areas:from-reference -- <sceneId> --preview /tmp/check.jpg`
(prints what it finds, changes nothing).

How the areas are found: the reference is treated as your picture with a
see-through colour wash on top. It works out the wash's opacity and, pixel by
pixel, the wash colour; groups the washed ground by colour (hue counts more
than brightness, so roofs and roads under one wash stay together); drops what
isn't a wash over the picture (logos, buttons, the legend); outlines each area
and reads the light text inside it (OCR).

### Plot details from Excel → Contentful

Plot **outlines** stay in this project; plot **details** (typology, facade,
status, area…) live in Contentful as `unit` entries. The only link is the
**hotspot ID** = the plot's ID here (`unit.hotspotId`).

1. Scene settings (right panel) → **Area details (Excel → Contentful)…** → **⬇ Template**: a
   CSV (opens in Excel) with every plot's hotspot ID filled in. Columns:
   `hotspotId, zone, plotLabel, mdTypology, facadeOption, status, mdPlotArea,
   gfa, parking, confirmed` (other columns are kept as extra details, not sent).
2. Fill it in, upload it (.xlsx or .csv). Each row is checked (allowed values,
   numbers) and matched to a plot by hotspot ID — or by plot label, with the
   option to rename those plots to their hotspot ID. *Colour plots by status*
   adds Available / Booked / Blocked / Sold / Unassigned categories.
3. **Save to local JSON**: the details go to `data/plot-details/<project>.json`
   (keyed by hotspot ID, Contentful's field names; **Download JSON** gives you
   the file) and the map uses them. Renamed plots / status categories change the
   project — Save it too. With Contentful set up, **Save & publish to
   Contentful** also creates/updates + publishes one `unit` per row (the local
   JSON stays as a backup).
4. **Cutsheets and facades** (optional, step 3 in the dialog): pick the
   cutsheets folder (one PDF per plot, named like it: `MT09/MT09-V5-062.pdf`)
   and the facade types folder (`Type1.pdf` … `Type4.pdf`). Only the file
   names are read — nothing is uploaded. Each row gets
   `"plotSheet": { "file": "MT09/MT09-V5-062.pdf" }` (by its hotspot ID or plot
   label; the plain file over a "(1)" copy) and
   `"facadeImage": { "file": "Type1.pdf" }` (by its facade option), as paths
   inside the picked folder — for whoever uploads the files to Contentful with
   the JSON (**Download JSON**). A *Plot sheet* / *Cutsheet* / *Facade image*
   column of file names in the spreadsheet does the same. They are not sent as
   Contentful fields, and stay when the details are uploaded again.

Contentful is optional. To add it, put in `.env.local` (see `.example.env`;
never committed): `CONTENTFUL_SPACE_ID`, `CONTENTFUL_ENVIRONMENT`,
`CONTENTFUL_MANAGEMENT_TOKEN` (publishing, dev machine only),
`CONTENTFUL_DELIVERY_TOKEN` (the viewer reading details), `CONTENTFUL_LOCALE`,
and restart `npm run dev`. The viewer merges the details onto the plots by
hotspot ID (details card, status colour): the local JSON, with Contentful's
on top when set up (refreshed every minute). `GET /api/plot-details` returns
them as JSON for other front ends.

### The client kit

`client-kit/` is what a client gets: how to send units (an API or a workbook) and
files. `npm run kit:build` rewrites its workbooks and API spec after a template or
the contract changes. `npm run kit:pack -- --out
~/Downloads/poc-starter-pack` makes the starter pack: every POC as a client would send it.
To check what a client sent:

```bash
npm run kit:check -- --template floors-first --sheet units.xlsx --files ./assets
npm run kit:check -- --api https://api.example.com/v1/projects/p1/units   # token: UNITS_API_TOKEN
```

### Unit data and files from the client (projects in the POC site's format)

**Import (top bar) → Unit data and files…** puts a client's spreadsheet and
their folder of images and PDFs onto the units already outlined.

1. **Spreadsheet**: .xlsx or .csv with any columns, one row per unit.
2. **What each column is**: the unit ID, a filter or number the project has, a
   **new filter**, a **new number range**, text on the card, or a file name. The
   first guess comes from the headers and the texts; check it.
3. **Images and PDFs** (optional): pick the folder. A file goes to the units that
   name it in the sheet, else to the unit whose ID, client reference or label is
   in its name (`C1-401 plan.jpg`), else to every unit of the type it is named
   after (`Type 3.jpg`).

**The client's API is the source of truth.** In a project with `dataSource`, a unit
linked to the API (`unitRef`) keeps what the API fills (status, price, type…): the
sheet's are not used for it, and the preview says so. The sheet still fills
everything else, and all fields of units the API doesn't have.

**What will change** lists new filters and options, rows and files that fit
nothing, and cells that can't be read. Only filled cells change anything and
nothing is removed: a newer sheet updates the same units, a new plan or cutsheet
replaces the old one, photos add up. Apply is one undo step; Save keeps it.
An outline that only leads to another scene gets the data, not a card.
Files are stored in `public/units/<project>/` (hosted: in the browser).

### Connect API (projects in the POC site's format)

**Import (top bar) → Connect API…** makes statuses, prices and other unit data live
from the client's own system. Give the address, or a sample answer (`.json`) while you
have no access. The editor guesses where the units are, how the list is split, which
field names the unit and what fills each filter and number: check them, look at **What
visitors will see**, then **Connect** and Save. Reading an address works in `npm run dev`
only; a sample works everywhere.

The token is never typed in or saved in the project. For this test it is read from
`.env.local`, one variable per host: `api.example.com` → `UNITS_API_TOKEN_API_EXAMPLE_COM`.
The POC site that shows the project needs it too, as `UNITS_API_TOKEN_<SLUG>`.

### Look, effects and filters on the POC site

**Scene settings → Look & effects (POC site)** sets how the open scene looks to visitors. **Ready look**
holds the looks the POCs use (blinking buildings with name cards, blinking markers, coloured
areas…); every setting it is made of can then be changed: how areas are drawn, highlight colour,
blinking, strength, names, picture fit, zoom button. **Use this look on every scene** copies it.
**Scene settings → Filters (POC site)** picks the tick boxes, sliders and search box visitors get.
**Scene settings → Views & video → Front / back view**: tick it and upload the other side (or pick a scene);
each side is a scene of its own, and visitors switch with buttons at the bottom.
**Inspector → Appearance → Label style** sets one area's or pin's label: on hover, on the area, a
card above it; for pins a name, icon, dot or a photo card with a button to the scene it opens.
**Day / night view** (same section): tick it and upload a day and / or a night video; visitors switch
between the scene and the videos with cards at the bottom.
**Project → Layout (POC site)** says which parts of the viewer show, and where. See them with
**View on POC**. Code: `lib/scene-look.ts`, `scene-look-section.tsx`, `scene-filters-section.tsx`.

### Amenities, landmarks and routes

**Project → Amenities and landmarks** holds the groups of pins (Shopping, Schools, Gym…):
name, colour, icon (built-in or your own upload), style (name on a pill, coloured disc,
see-through disc, small dot) and size. **Place on the image** (or the **Pin** tool, `I`)
adds pins of a group with a click each. Removing a group keeps its pins, plain.
A pin's **Own colour** (Inspector → Appearance) wins over its group's. **Show / hide bar**
gives visitors of the open scene a bar at the bottom to switch its groups on and off (on the
POC site; on by default from two groups, or one in a project made here). In **View on POC**,
outlines with categories also get a filter panel.

**Routes.** Select a landmark → **Routes to here → Add a route from…**. The line's ends stay
on the two places; drag the dots on it to follow the road, and fill in travel, distance and
time (they are typed in, never worked out from the picture). Two routes between the same
places (by car, on foot) become a choice for visitors. A drawn line can also become a route.
**Project → Routes (viewer)** sets what visitors see: time, distance or both, km or miles,
colour, width, dashed, drawn in or not. One route can have its own colour (Appearance).

**Map scale.** On a top-down plan, select a line you know the length of → **Set map scale from
this line**. Routes on that scene then show what their line measures, with **Use these** (time needs
**Travel** set). A selected route also has **Add return route** and **Add walking / driving version**.

**Editing shapes.** `⌘C` / `⌘V` copy and paste, also into another scene (select both places to take
the route between them). Right-click a shape for copy, duplicate, lock, hide, routes and delete.
**Lock** (the padlock in the Inspector) stops moving, reshaping and deleting. Select several pins to
line them up or space them out.

**Project → Filter colours** recolours the options of every filter, not only the one the
outlines are coloured by (projects in the POC site's format).

**Import → Landmarks and colours…** does all this from two sheets of the workbook (both
optional; the dialog has a blank one to download):

| Sheet | Columns |
|---|---|
| Landmarks | Landmark, Group, Description, X %, Y %, From, Travel, Distance (km), Time (min), Icon, Route colour |
| Colours | Filter (`Amenities` for a group of pins), Option, Colour, Icon, Style, Size |

Landmarks go onto the open scene. One that is there already (same ID or name) is updated;
one without X and Y is put at the top left, to be dragged into place. Repeat a landmark's
row for another route. Only filled cells change anything, nothing is removed, and the whole
import is one undo step. Code: `lib/{amenities,routes,landmark-sheet}.ts`.

### Layout (projects in the POC site's format)

**Project tab → Layout (viewer)** shows, hides and places the filters, unit list, legend
and the other parts, for computers and phones. What can be changed is the template's
`uiComponents`; without a template, everything the viewer has.

### Facilities from a spreadsheet + GIS map

**In the editor:** **Projects (top bar) → Import from GIS files…** — give the project a
name, pick the facilities spreadsheet (.xlsx), the map PDF, the masterplan image
and the phase images folder (only images + world files are uploaded), tick
*Carry over plots* if the open project already has plots on a phase image, and
click **Import** (1–2 minutes). Then **Open** the new project.

**Into a scene you already have:** open the phase scene and click
**Import → Facilities from GIS files…** (top bar). Pick the same
spreadsheet and map PDF: the facilities on the image are added — outlines,
icons, details and their categories — in one undo step, in 10–20 seconds.
The scene is found on the map by itself when it already has its plots
(Generate → Numbered areas) and is named like its phase (`MT01`): its plot
outlines are lined up with the map's thin plot lines (on Al Metlaa within
0.1% of the world-file placement; a poor match is refused). Scenes without
plots need the **world file of their image** (e.g. `MT11.wpw` for
`MT11.webp`, optional otherwise — it is exact), and the image must be the
picture the world file belongs to, at its original size. Only the phase's own
cluster is added; running it again updates them (same plot IDs). Same result as
the command below — in the hosted editor too (see *The hosted editor* above).

When the facilities are listed in a spreadsheet (plot ID, type EN/AR, cluster,
area…) and drawn on a GIS map exported as a **GeoPDF** (ArcGIS / QGIS: each
facility filled in its type's colour and labelled with its plot ID, phases
outlined and labelled), and the phase images come with **world files**
(`.wpw`, `.jgw`, `.pgw`…), one command builds a whole project:

```bash
npm run import:facilities -- --xlsx facilities.xlsx --pdf facilities.pdf \
  --masterplan masterplan.webp --phases "Phase images folder" \
  --title "Al Metlaa" [--plots-from data/project.json:mt12]
```

- every facility outlined from the map, named by its plot ID, with its
  spreadsheet row as details (type EN/AR, cluster, area, parking) and an icon
  pin; one category per type (the map's colour + a built-in icon);
- the **masterplan** as the start scene (located by finding the georeferenced
  phase images in it), with each **phase** outlined and opening its own scene;
- a **scene per phase image**, its facilities placed exactly from the world files;
- `--plots-from` carries existing plots into the phase that uses the same image.

It writes `data/projects/<title>.json` (open it from **Projects (top bar)**) and the
images to `public/scenes/<title>/`. Needs poppler (`pdftotext`, `pdftoppm`).

### Plots + numbers straight from the reference (script)

When the reference is your render with plot lines and **labels** drawn on it
(e.g. `MT12-V5-170` in white pills), one command outlines every plot from the
drawn lines and names it from its label:

```bash
npm run plots:from-reference -- mt12 --dry --preview /tmp/check.jpg   # look first
npm run plots:from-reference -- mt12                                  # replaces the scene's shapes
```

It refines the placement (patch matching), reads every label (OCR with the
bundled `eng.traineddata`), grows each plot from its label until it meets a
drawn line or its neighbour, and saves the plots (ids = labels) plus the
refined placement to `data/project.json`. Reload the editor afterwards — and
don't Save from an editor tab opened before the run, or it overwrites them.
Tested on MT12: all 221 labels read (1–221, no duplicates); a handful of
plots at block ends bulge into the road and need a vertex dragged. Another
label format: edit `LABEL_RE` / `CHARS` / `repairLabel` at the top of
`scripts/plots-from-reference.mjs`.

### Compare mode (reference = your render + drawn lines)

**Auto-detect → "Compare with your image"** (pre-selected when the scene has a
   reference image). For the common case where the plotting
   image is the render with plot lines + labels drawn on top: the two aligned
   images are compared, so only what was drawn on top is left (the render's
   roofs, shadows and trees cancel out), and the plots between those lines are
   found. Click one ordinary plot (not one whose label cuts it in half) →
   check the orange results → click wrong ones to skip → **Add**.
   - Tested on MT12: 211 areas in ~2 s, ~85–90% of the plots exact; the rest
     are missed or merged — add those with Polygon / Wand.
   - Settings: *Line strength* (lower = fainter lines), *Min line length*
     (higher = ignore more render noise), *Close gaps* (bridges breaks in the
     lines; 3 is a good start), *Road darkness* (stops plots leaking into the
     street), *Only areas with a label inside* (drops pavements / blocks
     outside the phase).
   - It needs a good alignment first (step 4) — Auto-align does that.
   - If the plotting image is a clean drawing (no render underneath), the other
     modes are better (*Inside the same outline colour*).

## 1 · Get the shapes — Auto-detect (D)

One click finds **every** plot, not one at a time:

1. Pick **Auto-detect**, click inside **one** plot (away from its number).
2. Every similar area turns orange. Areas you already traced are skipped (grey).
   Click any wrong orange area to skip it too.
3. **Add N shapes**. They are named from the id pattern, in reading order.

Settings (re-run live as you change them):

| Setting | Use |
| --- | --- |
| *Inside the same outline colour* | Plots drawn with an outline — finds them whatever their fill (already colour-coded plans). **Default.** |
| *Same fill colour as sample* | Plots separated by colour, not by lines (e.g. all white plots). |
| Tolerance | Raise if plots come out partial / noisy; lower if neighbours merge. |
| Min / Max size | Relative to the sample — keeps parks, roads and tiny bits out. |
| Shift+drag | Search only inside a box (one block / phase at a time). |
| Grow / Smoothing | Grow = cover the outline stroke (1–2 px). Smoothing = fewer corners. |

Other ways to get shapes: **Wand (W)** one area per click · **Polygon (P)** /
**Line (L)** / **Pin (I)** by hand · **Import → Areas from an SVG…** if a designer already
traced the plots (load the SVG, drag/resize the yellow box onto the image, Apply).

## 2 · Give them ids — Number (N)

Ids can be **anything**: any prefix, any suffix, or a list.

- **Pattern** — any text with `{n}` where the number goes; `{n:3}` pads to 3
  digits. `MT01-V6-{n:3}` → MT01-V6-001, 002… · `Plot {n}-B` → Plot 1-B…
  Set *Start* and *Step* (e.g. step 2 for odd numbers only).
- **Paste list** — ids one per line (or comma-separated), e.g. a column copied
  from the sales Excel. Used in order.
- **Replace id prefix…** (right panel, with shapes selected) — swaps the start
  of every selected id and keeps the rest: `MT12-` → `MT11-` turns
  MT12-V5-001 into MT11-V5-001. Labels containing the id follow; an id already
  used in the scene stops it. One undo step.

Then either:

- **A — by clicking:** click the shapes in the order you want, or hold the
  mouse and **sweep across a row**. Each gets the next id. If an id is already
  taken, the two shapes swap. *restart* goes back to the first id.
- **B — automatically:** choose an order (rows / columns, left→right or
  right→left) and click **All** or **Selected**. For several blocks with
  different prefixes: Select tool → Shift+drag a block → Number → change
  pattern → *Selected*. Repeat per block.

*Label = id* also sets the visible label. Auto-detect, Wand, drawing and Align
SVG all use the same pattern / list for new shapes.

## Typical floors — Copy to other floors

Trace one floor, then **Copy to other floors…** (under Layers, or ⌘K). It copies
the selected shapes, or all of them when none are selected. Floors with the same
picture are ticked for you, and each shows what will change. A unit the floor
already has gets only the new outline; a missing one is added with the same
category, without details. Ids follow the floor: `mis-101` → `mis-201` on
floor 2 (change a floor's number, or what new ids start with, in the window).
One Undo reverses the whole copy. Turning buildings aren't included.

## Progress — what is left before publishing

**Progress** (Help menu, or ⌘K) lists what is unfinished, unsaved edits
included: links that lead nowhere, template placeholders still to trace,
scenes with nothing marked or that no link reaches, areas with no category,
link or details, and, for template projects, file errors and missing required
data. Click a name to go to it.

## 3 · JSON

Everything is in `data/project.json`. The **File** menu:

| | |
| --- | --- |
| **Save to data/project.json** (Ctrl+S, also the **Save** button) | What the site reads. Commit this file. |
| **Download project.json** | Backup / send to someone. |
| **Download this scene** | Just the current image's data (`<scene>.json`). |
| **Copy this scene's JSON** / **Copy selected shapes** | Paste into another tool / file. |
| **Copy plot paths** | Every plot as `{ id, label, kind, d }` — `d` is the SVG path in the image's **pixels**. |
| **Download areas as an SVG file** | `<scene>-plots.svg`: one `<path id="…">` per plot, sized like the image — open it in Figma / Illustrator over the image. |

The JSON itself stores each plot as `points` (percent of the image, see
*How it works*). A scene with `"shapes": []` has no plots yet — after
Auto-detect, click **Add N plots** (the orange bar on the image).
| **Import project.json…** | Load a downloaded file (Save afterwards to keep it). |

### POC projects (the project contract)

The POC site (`interactive-map-poc`) keeps its projects in its own format, the
**project contract** (`contract/`, copied from the POC repo by
`npm run contract:sync`; `-- --check` tells you if this copy is out of date;
never edit it here). The editor opens those files as they are and saves them
back in the same format:

```bash
npm run import-poc -- ../interactive-map-poc/data/pocs/coral-bay/project.json
```

writes `data/projects/coral-bay/project.json` unchanged (after checking it
against the contract) and copies every file the project uses (scene images,
videos, icons, unit plans, photos, VR tours, galleries, brochures) to the same
paths in `public/`, so the project is complete here. Open it from **Projects (top bar)**. What you edit
(outlines, pins, labels, links, scene titles, the colour category of a unit,
category colours) is written back into the file; everything the editor
doesn't show (unit data, cards, media, filters, films…) stays exactly as it
was. Reference images, styles, lines and shape colours are kept in the file's
`editor` field, which the POC site ignores. Renaming a unit's id makes it a new
unit: its POC data stays with the old id. Copy the file back to the POC repo's
`data/pocs/<slug>/project.json` to publish it there.

**Placing the items.** Each item starts as a small square (or pin) at the top left, with its data
on it. Click one, choose Polygon or Wand (Pin for a marker) and draw it: the drawing becomes that
item's outline, and the next one is selected. The bar at the bottom says whose turn it is.

**Optional views in the form.** Where the template offers them, an item has tick boxes **Front /
back view** and **Day / night view** (they open the uploads), and each level a **Label style**
menu. Anything left empty isn't in the project, and the site shows no button for it.

**Villa and residence pages.** In Masterplan and villas and in Floors first, the floor plan, cutsheet,
interior photos, gallery and VR tour are shared media: add one, then say who gets it ("Typology
is Villa 4BR"). Each villa or residence then has a **View details** page with its own name, status,
price and areas. What you leave empty has no place on the page. Landmark icons (SVG files) become
pins on the masterplan, named after the files; move them where they belong.

**Templates.** A POC project is built on a template (`templates/<id>/template.json`,
the editor's own; see `templates/README.md`): the levels a visitor walks
through (building → floor → residence…), the data each level needs, the media
it takes and the files to ask the client for. In **Project → Template** pick
the one it's built on (each is shown with how well it fits); it is then
written into the file. The panel lists the levels and the files to ask for,
and **Checks** checks the file as Save would write it (unsaved edits
included); click a problem to select its outline. Select an outline and the
Inspector shows its **… data** section: the level's fields (required ones
starred, limits checked) and, when the project has shared media, which
plan / photos / VR tour each slot gets and from where (here, a building, the
project), with a choice to override it on this unit. Nothing in the editor
names a template: adding a folder to `templates/` and running
`npm run templates:check` (it checks each template and its example project)
is all it takes. The POC site doesn't know templates; it renders one project
in the contract's format.

To see a project in the POC site's viewer while you edit it, run the POC site
too and open `http://localhost:3000/preview/<name>` (`current` = the project
open here). It reads `GET /api/projects/<name>?format=contract` from this app on
every load: save here, reload there. An editor-only project is converted for it
(categories become colours; lines aren't shown).

## 4 · How plots look — `style` in the JSON

Everything about how plots are drawn is data, not code. Add a `"style"` object
at any level — the most specific one wins:

**shape** › **category** › **scene** › **project** › built-in default

The common choices need no JSON: the editor's left panel → **Area look
(viewer)** — *Show plots* (always visible / outline only / **shown only on
hover**), **Colour on hover**, *Plot names* (tooltip / always / never), for
all scenes or one scene. It writes the `style` described here.

Edit it in `data/project.json`, or in the editor: **File → Edit JSON…**
(pick *Project settings & styles*, *This scene* or *Selected shapes*; it's
validated before it's applied, and Ctrl+Z undoes it).

| Field | Meaning | Default |
| --- | --- | --- |
| `fill` | fill colour | category colour (or shape `color`) |
| `fillOpacity` | 0–1; `0` = outline only | 0.35 |
| `hoverFillOpacity` | fill opacity on hover / keyboard focus | 0.6 |
| `hoverFill` | fill colour on hover | same as `fill` |
| `hoverStroke` | outline colour on hover | same as `stroke` |
| `hoverStrokeWidth` | outline width on hover | `strokeWidth` (2 if that's 0) |
| `stroke` | outline colour | same as fill |
| `strokeWidth` | outline width in screen px; `0` = none | 1.25 (lines: 4) |
| `strokeOpacity` | 0–1 | 1 |
| `scaleWithZoom` | `true`: `strokeWidth` is the width at the starting view and grows / shrinks with zoom, like a real road. Also in the shape panel: *Line width* + *Grows with zoom* | false |
| `dash` | dashed outline, e.g. `"6 4"`; `""` = solid | solid |
| `label` | `"hover"` tooltip only · `"always"` also written on the map · `"none"` | `"hover"` |
| `labelColor`, `labelSize` | label text colour / size (px) | white / 12 |
| `visible` | `false` hides the plot (and makes it unclickable) | true |

Examples:

```jsonc
// Project: outlines only, plot numbers always visible
"style": { "fillOpacity": 0, "stroke": "#ffffff", "strokeWidth": 2, "label": "always" }

// Category: sold plots greyed out, no label
{ "id": "sold", "label": "Sold", "color": "#ef4444",
  "style": { "fill": "#404040", "fillOpacity": 0.65, "label": "none" } }

// Category: reserved = dashed amber outline
{ "id": "reserved", "label": "Reserved", "color": "#f59e0b", "style": { "dash": "6 4" } }

// Scene: invisible until hovered (clean render, plots appear on hover)
"style": { "fillOpacity": 0, "strokeWidth": 0, "hoverFillOpacity": 0.5, "hoverStrokeWidth": 2 }

// Project: show the plots, but light them up orange on hover
"style": { "hoverFill": "#f59e0b", "hoverStroke": "#f59e0b", "hoverFillOpacity": 0.6 }

// One shape: highlight a showcase villa
{ "id": "V-001", …, "style": { "fill": "#3b82f6", "fillOpacity": 0.7, "strokeWidth": 3 } }
```

## Handy keys

- Space + drag / middle-drag / drag on empty area → pan · wheel or pinch → zoom
- Select: click · Shift+click add/remove · Shift+drag box-select · Ctrl+A all ·
  drag to move (moves the whole selection) · arrows nudge (Shift = bigger)
- One shape selected: drag a square = move vertex · drag a ○ = add vertex ·
  Alt+click a vertex = delete it
- Drawing: new points snap to existing corners (Alt = no snapping) ·
  Backspace = remove last point · Enter = finish · Esc = cancel
- Del = delete selection · Ctrl+Z / Ctrl+Shift+Z = undo / redo · Ctrl+S = save

## Preparing images

- Export **WebP or PNG, ≤ 6000 px** on the long side. Large is fine — the viewer
  zooms up to 10×, so it loads the full file.
- Same-size crops for every level make life easier (e.g. each phase image cut
  from the masterplan at the same scale).
- To replace an image later (new render) use *Scene settings (right panel) → Replace image*;
  shapes are kept. Keep the same aspect ratio or shapes will be off.
- **Video scenes** (e.g. a façade clip from a fixed camera): *Scene settings (right panel) →
  Video → + Add video* (MP4 or WebM). It plays muted and on a loop over the
  image, in the editor and for visitors, with the areas on top. Use the clip's
  **first frame as the scene image**: areas are traced on it, and it shows while
  the video loads. Saved as `video` on the scene; in the hosted editor it is
  stored in the browser like images and included in *Download backup*.
- **Turning buildings** (a drone orbit or a 360° render of a villa, a block,
  a tower): *Add scene (turning video)*, or *Scene → Turning building → Make
  it a turning building* on an existing scene. MP4 or WebM; its first frame
  becomes the scene image. Visitors turn it by dragging (or the turn bar).
  To draw a floor or unit on it:
  1. Draw its outline on the first frame (Polygon tool, as usual).
  2. Turn the building with the bar at the bottom left and move or reshape the
     outline to where the floor / unit is now. Every frame you fix becomes a
     drawn frame (ticks on the bar); frames in between move smoothly from one
     outline to the next (when both have the same number of points). A shape
     shows from the first frame it is drawn on, never before it.
  3. Where it turns out of view, *Inspector → Hide from here*; *Show from
     here* brings it back. *Forget* drops a frame's outline; the frame list
     (*Drawn on*) turns to a drawn frame.
  Drew the same unit as a new shape on each stretch of frames instead? Select
  them all and *Inspector → Combine into one turning shape*: the one shown
  first keeps its ID, label and details, gets every outline (it looks exactly
  as before), and the others are removed. Refused when two of them show on the
  same frame.
  A few drawn frames per side of the building are usually enough. *Steps* sets
  how finely it turns (drawn frames keep their place). Saved as `orbit` on the
  scene and `keys` on each shape (`lib/orbit-shapes.ts`). Orbit scenes with a
  building measured outside the editor (`orbit.tower`, units with a `slot`)
  still place those units themselves.

---

## Using the map in your own pages (server or client components)

The map is one component, `<InteractiveMap>`. It fills its parent (give the
parent a size) and takes plain JSON props, so it works under both kinds of
component. Pick the import that matches where you're rendering it:

| You are in… | Import | Data comes from |
| --- | --- | --- |
| a **server component** (a page/layout without `"use client"`) | `InteractiveMapServer` from `@/components/organisms/viewer/interactive-map.server` | `data/project.json`, read on the server — arrives with the HTML |
| a **client component** (`"use client"`) | `InteractiveMapClient` from `@/components/organisms/viewer/interactive-map.client` | fetched in the browser from `/api/project` (or any `src` URL returning the same JSON) |
| either, with data you already have | `InteractiveMap` from `@/components/organisms/viewer/interactive-map` | the `project` prop — from `getProject()` (server) or `useProject()` (client) |

```tsx
// Server component
import { InteractiveMapServer } from "@/components/organisms/viewer/interactive-map.server";
export default function Page() {
  return <InteractiveMapServer className="h-[600px] rounded-xl overflow-hidden" />;
}
```

```tsx
// Client component
"use client";
import { InteractiveMapClient } from "@/components/organisms/viewer/interactive-map.client";
export function Explorer() {
  const [scene, setScene] = useState<string>();
  return <InteractiveMapClient sceneId={scene} onSceneChange={setScene} className="h-[600px]" />;
}
```

Props (all optional except `project` on the bare `InteractiveMap`):

- `navigation` — `"inline"` (default): scenes change inside the component and
  the page URL stays put, for embedding in a section / tab / modal.
  `"route"`: each scene is its own URL (`/scene/<id>`), as the full-screen site does.
- `sceneId` — scene to show (default: the start scene). In inline mode, changing
  it moves the map, so your own menu can drive it.
- `onSceneChange(id)` — inline mode: called when the user zooms into / out of a scene.
- `className` — size and styling of the box.
- `src` (`InteractiveMapClient` only) — where to fetch the project JSON.

Data helpers: `getProject()` (`lib/project.ts`, **server only**: reads the
file) and `useProject(src?)` / `fetchProject(src?)` (`lib/use-project.ts`,
**client**: fetches `GET /api/project`). Both return the same `Project` type.

Live examples: **/examples/server** and **/examples/client** (delete
`app/examples/` when you don't need them). Keyboard shortcuts (+ − 0 arrows)
apply page-wide only in route mode; an embedded map uses them once it's been
clicked / focused, so it doesn't steal the page's arrow keys.

## How it works (for developers)

```
data/project.json          the data: scenes -> shapes (see lib/types.ts)
public/scenes/             the images
app/scene/[id]/page.tsx    full-screen viewer — one static page per scene (route mode)
app/examples/              the map inside a server page and a client page
app/editor/page.tsx        editor route (404 in production builds)
app/api/project            GET = the project JSON (client components);
                           PUT = editor save (dev only)
app/api/upload             editor image upload (dev only)
app/api/generate           Generate from reference (dev: images from public/;
                           hosted: images sent along, big ones via ./upload → Vercel Blob)

lib/types.ts               the data model — start reading here
lib/use-pan-zoom.ts        pan / zoom / pinch engine (viewer + editor share it)
lib/trace.ts               wand + auto-detect: fill / components -> contour -> simplify
lib/ids.ts                 id patterns ({n:3}), pasted lists, reading order
lib/affine.ts              reference placement (move / scale / rotate, typed values)
lib/warp.ts                straight / perspective / flexible (mesh) fits from matching points
lib/auto-align.ts          automatic placement (brightness, then edges)
lib/style.ts               resolveStyle(): project > scene > category > shape styles
lib/svg-import.ts          SVG -> shapes, and the align-box maths
lib/geometry.ts            centroid, bbox, polygon simplification
lib/scene-tree.ts          breadcrumb / parent lookup, shape colour

lib/project.ts             getProject() — server only
lib/use-project.ts         useProject() / fetchProject() — browser
components/atoms/          smallest pieces: styles.ts (shared Tailwind class
                           recipes — restyle here), spinner, badge, kbd,
                           close-button, switch, pin-icon…
components/molecules/      small compositions: field, section, panel-tabs,
                           tooltip, toast, file-picker, notice, slider…
components/organisms/      editor/ (canvas, side panels, tool panels, dialogs),
                           viewer/ (interactive-map + .server / .client,
                           scene-viewer, shape-layer, details-card),
                           common/ (modal, dialog-shell)
components/templates/      page-level shells: editor/ (editor state + layout,
                           browser / files wrappers), docs-shell,
                           editor-skeleton
```

**Coordinates:** every point is `[x, y]` in **percent of the image** (0–100),
never pixels. The overlay is `<svg viewBox="0 0 100 100"
preserveAspectRatio="none">` stretched over the image, so shapes stay glued to
the image at every screen size and zoom.

**Navigation:** a scene's parent is whichever scene has a shape linking to it
(no separate field). Clicking a shape with details opens the card (with a
"View →" button if it links somewhere); a shape with only a link zooms
straight in.

### Common extensions

- **Live availability from a CRM / sales API:** fetch in the viewer and
  overwrite `category` (or `info`) per shape by `id` before rendering —
  `SceneViewer`'s `visibleShapes` is the place. Keep IDs in the editor equal
  to the CRM's unit numbers.
- **CMS instead of the JSON file:** replace `getProject()` in
  `lib/project.ts`; keep the shape of `Project`.
- **Translations:** add `label_ar` etc. to `Shape`, pick by locale in the viewer.
- **Different card / branding:** `components/organisms/viewer/details-card.tsx`,
  `components/atoms/styles.ts`.

### Commands

```bash
npm run dev         # viewer + editor at http://localhost:3001
npm run build       # production build (write APIs off; the editor saves in the browser)
npm run start       # serve the build
npm run lint
npm run type-check
npm test            # geometry, placement, spreadsheet and importer tests
```
