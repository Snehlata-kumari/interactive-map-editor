# History

What changed in this project and why — newest first. Add an entry with every
change (see `CLAUDE.md` → Commits & history).

## 2026-12-30 — Ready to deploy from `development`, without this repo's projects

What: merged `development` (villa and residence pages, landmark icons, placing items by drawing)
into `feature/server-projects`, keeping both sides. `.vercelignore` leaves the projects in this repo and their
pictures out of the deployed site, and a site without `data/project.json` shows an empty project
instead of an error. The start page's "No scenes yet" is readable (it was white on white), and a
template card without its picture is plain instead of showing a broken image.
Why: everything in `public/` and `data/` can be opened without signing in on a deployed site.
Files: `.vercelignore`, `lib/project.ts`, `app/page.tsx`,
`components/organisms/new-project/template-card.tsx`, `docs/deploy.md`, `README.md`,
`.claude/rules/new-project.md`; conflicts in `CLAUDE.md`, `HISTORY.md`,
`components/organisms/editor/canvas.tsx`, `tests/optional-views.test.mts`.

## 2026-12-28 — One-step database setup for developers

What: `db/setup/` has one SQL script with all ten migrations, a Docker Compose file for
Postgres and pgAdmin, and instructions.
Why: to let another developer set up a local database without reading the deploy guide.
Files: `db/setup/{setup.sql,docker-compose.yml,README.md}`.

## 2026-12-28 — Docs: backend status brought up to date

What: the README's Backend setup section and the backend plan no longer say the backend is
unbuilt; dropped a note that GIS import isn't available for shared projects.
Why: both were written before the backend was built.
Files: `README.md`, `docs/proposal-editor-backend.md`.

## 2026-12-28 — Villa and residence pages, landmark icons, placing items by drawing

A project made from Masterplan and villas or Floors first now gets a **View details** page per
villa / residence, filled from shared media (floor plan, cutsheet, interior, gallery, VR tour)
and the item's own data, so later changes show on it too. Without a picture of its own, the item
opens the page from its card. Contract 1.8.0 (a page's `slots` and `auto`), template format 1.5
(slots' `page`, `landmark-icons`). Landmark SVGs become pins named after their files. In the
editor, drawing with a placeholder selected makes the drawing that item's outline, keeping its
data, and selects the next; before, it added a new shape and left the placeholder behind.

Files: `contract/*`, `lib/{draft,progress,project-init}.ts`, `lib/templates/manifest.ts`,
`components/organisms/editor/canvas.tsx`, `components/templates/editor/editor.tsx`,
`templates/{floors-first,masterplan-villas}/template.json`,
`templates/{floors-first,skyline-towers}/schema.json`, `templates/README.md`,
`tests/{optional-views,progress}.test.mts`, `README.md`, `CLAUDE.md`.

## 2026-12-26 — Dropdown lists have a background again

What: defined the `popover` colour the shadcn Select uses.
Why: every dropdown list was see-through, so the panel behind it showed through the options.
Files: `app/globals.css`.

## 2026-12-26 — Viewer: routes draw themselves

What: in the viewer and Preview a route now shows when its destination is picked, draws itself,
then says its time and distance, using Project → Routes (colour, width, dashed, unit, draw-in,
show). Reduced-motion visitors get the finished line. Routes no longer show as static lines.
Why: the line was static here, with no time or distance.
Files: `lib/route-draw.ts`, `components/organisms/viewer/{route-layer,scene-viewer}.tsx`,
`tests/route-draw.test.mts`.

## 2026-12-26 — Inspector: one grid for labels and controls

What: Look & effects uses the same label-beside-control rows as the rest of the inspector; the
label column is 72px everywhere (sliders included); checkbox rows have one height and gap. Shorter
"Areas" options and "Button" (was "Zoom button") so nothing is cut off or wraps.
Why: the panel mixed stacked and side labels with uneven spacing.
Files: `components/atoms/styles.ts`, `components/molecules/{field,slider}.tsx`,
`components/organisms/editor/{scene-look-section,scene-filters-section,shape-panel,sides-field,day-night-field,unit-data}.tsx`.

## 2026-12-26 — Editor: copy/paste, right-click menu, lock, route copies, map scale, arrange pins

What: copy and paste shapes, also into another scene (⌘C / ⌘V); a right-click menu on the canvas;
Lock (no moving, reshaping or deleting); "Add return route" and "Add walking / driving version";
a map scale set from one line, giving routes a suggested distance and time ("Use these"); line up
and space out selected pins. `locked` and the scene's `widthMetres` are editor-only data, kept in
the contract's `editor` field.
Why: less redrawing and typing, and finished work can't be moved by accident.
Files: `lib/{clipboard,arrange,routes,types,contract-adapter,copy-floors}.ts`,
`components/molecules/context-menu.tsx`,
`components/organisms/editor/{shape-menu.ts,arrange-section,route-scale,route-fields,shape-panel,canvas,layer-list,shortcuts-dialog}.tsx`,
`components/templates/editor/{editor.tsx,use-keyboard-shortcuts.ts}`, `tests/shape-actions.test.mts`,
`README.md`.

## 2026-12-26 — Clear message for sign-in from the wrong address

What: a refused origin now says to open the site at its own address, instead of
"That didn't work".
Why: opening the app without its port made every sign-in fail with no reason given.
Files: `lib/auth-fetch.ts`.

## 2026-12-26 — `npm run db:status`

What: a read-only command showing which database is targeted, what is applied and what is
pending (and whether the database is newer than the code). `db:migrate` also names its target.
Why: to check before changing a live database.
Files: `lib/server/migrate.ts`, `scripts/db-migrate.mts`, `package.json`,
`tests/backend-setup.test.mts`, `docs/deploy.md`, `README.md`.

## 2026-12-26 — Deploy guide: how the database is created and changed

What: step 6 explains what `npm run db:migrate` does and how to make a local database; a
new section says how to add a schema change and apply it to preview and production.
Why: the guide only gave the command.
Files: `docs/deploy.md`.

## 2026-12-26 — Deploy guide: status and what is needed

What: `docs/deploy.md` starts with what is done, what is pending (in order, with who does it),
what the project owner has to provide and what has never run for real; costs and a local
Blob test added.
Why: to plan the deployment.
Files: `docs/deploy.md`.

## 2026-12-26 — Stronger passwords and better forms

What: a new password needs 10+ characters, upper and lower case, a number and a symbol
(checked in the form and on the server; existing passwords still work), with a live
checklist. Every password field has a show/hide eye. Forms report a mistake when a field
is left, not only on submit; email fields don't auto-capitalise.
Why: the set-password form accepted weak passwords and hid what was typed.
Files: `lib/{password,form-schemas,auth-fetch}.ts`, `lib/server/auth.ts`,
`components/molecules/{form-field,password-rules}.tsx`, account forms, forms using
`useForm`, `tests/password.test.mts`.

## 2026-12-26 — Branded account emails

What: the set-password, delete-account and invitation emails now have one HTML layout
(heading, button, note), with a plain-text copy.
Why: they were bare text.
Files: `lib/email-template.ts`, `lib/server/{mail,auth}.ts`, `app/api/users/invites/route.ts`,
`tests/email-template.test.mts`.

## 2026-12-26 — Backups marked optional

What: the deploy guide and README call backups optional and no longer ask for a schedule.
Why: not required to run the site.
Files: `docs/deploy.md`, `README.md`.

## 2026-12-26 — Changing your email address removed

What: **Help → Profile** no longer offers to change your sign-in address, and the two
emails that went with it (approve, confirm) are gone.
Why: not needed.
Files: `lib/server/auth.ts`, `lib/{form-schemas,auth-fetch}.ts`,
`components/organisms/account/{details-part,profile-screen}.tsx`, `README.md`, `.example.env`.

## 2026-12-26 — Remaining backend gaps: copies, activity, API keys, cleanup, backups

What: shared projects can be **duplicated**; work kept in the browser, projects
that came with the site (admins) and **GIS imports** can be copied into shared
projects; each project has an **activity** list (admins also see all of it);
**API keys** let a client's system read and change units
(`/api/client/projects/:id/units`); **Connect API** works for shared projects on a
deployed site (allowed hosts only); a **daily cleanup** cron; `npm run backup` /
`restore`; **rate limits** on heavy tools; a draft with a malformed field is now
refused when saved.
Why: these were the gaps left after publishing and unit data (backend phases 3, 4, 7).
Not done: retiring browser-only mode. Needs migration `0010` and, deployed,
`CRON_SECRET`.
Files: `db/migrations/0010_activity_keys_limits.sql`, `lib/server/{activity,api-keys,
backup,cleanup,duplicate,limits,outbound,asset-store,team-projects,team-units,units-sync}.ts`,
`lib/{team-copy,gis-import-server,site-projects,team-client,browser-store,request-schemas,
form-schemas}.ts`, `app/api/{client,cron}/**`, `app/api/team/**`, `app/api/{generate,
import-facilities,units-preview}`, `app/projects/**`, `components/organisms/team/*`,
`components/organisms/editor/{import-facilities,connect-api-dialog}.tsx`,
`components/templates/editor/browser-editor.tsx`, `scripts/backup.mts`, `vercel.json`,
`package.json`, `public/openapi.json`, `.example.env`, docs, tests.

## 2026-12-26 — Unit data without the editor (backend phase 6)

What changed: a shared project has **Units**: status, price and area set by hand, from a
spreadsheet (previewed first) or from the client's units API on demand. They are laid over what
the application reads, so they show without publishing. Plot details saved in a project made
here are now part of what is published.
The projects list no longer squeezes a project's name on a phone.

Why: a price or a sale shouldn't need someone to open the editor and publish.

Needs `npm run db:migrate` (`0009_unit_data.sql`). New: `UNITS_API_HOSTS` for the API button on a
deployed site.

Files: `db/migrations/0009_unit_data.sql`, `lib/unit-data.ts`,
`lib/server/{team-units,unit-project,units-sync,team-publish}.ts`,
`app/api/team/projects/[id]/units`, `app/projects/[id]/units`,
`components/organisms/team/{units-screen,unit-row-form,unit-sources-card,project-row,publish-screen}.tsx`,
`lib/{form-schemas,request-schemas}.ts`, `tests/unit-data.test.mts`, `public/openapi.json`,
`.example.env`, README and docs.

## 2026-12-26 — Publishing shared projects (backend phase 5)

What changed: a shared project now has **Publish**. Each publish is a kept version with an
address the application reads; saving alone no longer changes what visitors see. Earlier
versions can be restored, a preview link shows saved work for 7 days, and a project can be
unpublished. "View on POC" is gone for shared projects (it stays for work kept in the browser).

Why: View on POC followed every save, so unfinished work showed at once and there was no way back.

Needs `npm run db:migrate` (`0008_versions.sql`). Pages made earlier with View on POC from a
shared project are no longer updated.

Files: `db/migrations/0008_versions.sql`, `lib/server/{team-publish,publish-request,team-projects}.ts`,
`lib/{publish-id,form-schemas,request-schemas,team-client}.ts`,
`app/api/team/projects/[id]/{publish,versions,preview-links}`, `app/api/projects/[id]`,
`app/published/[id]/[name]`, `app/projects/[id]/publish`,
`components/organisms/team/{publish-screen,preview-link-card,version-list,project-row,shared-view}.tsx`,
editor top bar and `use-poc.ts`, `tests/publish.test.mts`, `public/openapi.json`, README and docs.

## 2026-12-26 — API reference and deploy guide

Why: there was no API reference, and deploy steps were spread through the README.

Files: `public/openapi.json`, `public/api-docs.html` (Swagger UI from unpkg,
pinned with integrity hashes), `tests/openapi.test.mts`, `docs/deploy.md`,
`README.md`.

## 2026-12-26 — POC files keep their pictures; GIS import on small sites; missing UAE plan

- A POC-format file opened in a server project now uploads its pictures (bundled
  ones, and `/projects/…` or `/scenes/…` files this site has); any it can't
  find are named.
- GIS import placed the masterplan far off (flipped) on a site a few hundred
  metres across: the fit lost precision on raw map coordinates.
- The UAE demo's gallery pointed at a floor plan that doesn't exist; it now
  shows the 6-bedroom plan.

Files: `lib/asset-types.ts`, `lib/team-client.ts`,
`components/templates/editor/editor.tsx`, `scripts/import-facilities.mjs`,
`data/projects/poc-uae/project.json`, `tests/uploads.test.mts`.

## 2026-12-26 — Server projects keep the order of filters and pin groups; Saffron Dunes demo

Why: saving to the server reshuffled the pin-group bar and filter groups on the
POC site, because `jsonb` does not keep the order of object keys. The three
document columns are now `json`. Run `npm run db:migrate`. Projects already
saved keep the reshuffled order until saved again from the original.

Files: `db/migrations/0007_keep_key_order.sql`, `lib/server/team-projects.ts`.

Also: a fictional demo, Saffron Dunes, with the structure of the UAE demo and
drawn pictures (`data/projects/saffron-dunes/`, `public/projects/saffron-dunes/`).

## 2026-12-26 — Hidden areas stay hidden on the POC; POC files open in server projects

Why: an area or pin hidden in a template project still showed on the POC site,
and server projects refused a project file in the POC's format.

Files: `lib/contract-adapter.ts`, `lib/publish.ts`, `lib/server/team-publish.ts`,
`app/api/projects/[id]/route.ts`, `components/templates/editor/editor.tsx`,
`tests/optional-views.test.mts`.

Also: a scene with no picture yet no longer asks for an empty image address
(`components/organisms/editor/scene-tree.tsx`, `copy-floors-dialog.tsx`).

## 2026-12-26 — Each filter listed once

Why: a scene holding two levels (villas and units) listed their shared fields,
such as Status, twice in its filters, so the POC site showed a repeated-key
warning. Projects made before this keep the repeat.

Files: `lib/project-init.ts`, `tests/optional-views.test.mts`.

## 2026-12-26 — View on POC for server projects

Why: server projects couldn't be shown on the POC site.

- **Preview → View on POC** on a server project: the server writes it in the POC
  format and copies its files beside it. From then on each save updates the page.
  **Take it off the POC** removes it; deleting the project does too. Editors and
  the owner can do both; the page is public to anyone with its link.
- New migration `0006_publish.sql`: run `npm run db:migrate`.
- Fixed: a published project read in `npm run dev` arrived compressed without
  saying so (also View on POC from the browser editor); it is now sent unpacked there.

Files: `db/migrations/0006_publish.sql`, `lib/server/team-publish.ts`,
`app/api/team/projects/[id]/`, `app/api/projects/[id]/`, `lib/store/published-store.ts`,
`lib/server/team-projects.ts`, `lib/team-client.ts`, `components/`, `README.md`,
`.claude/rules/storage.md`, `docs/proposal-editor-backend.md`.

## 2026-12-26 — Server projects from templates

Why: server projects could only start blank; templates worked only with local files
or in the browser.

- **Shared projects** has a template choice. The same form as before, with drafts and
  uploads on the server (only their owner sees them); making the project hands the
  files over, all or nothing.
- The full template data is kept beside the project (`project_bases`, named by
  `baseId`), for the template panel, the checks and backups. Importing a backup keeps it.
- New migration `0005_drafts.sql`: run `npm run db:migrate`.
- Draft upload checks are shared by the local and server routes.

Files: `db/migrations/0005_drafts.sql`, `app/api/team/drafts/`,
`app/api/team/projects/[id]/base/`, `app/api/assets/`, `app/api/drafts/[id]/files/`,
`app/projects/`, `lib/server/`, `lib/draft-client.ts`, `lib/team-client.ts`,
`lib/use-templates.ts`, `components/`, `next.config.ts`, `README.md`,
`.claude/rules/storage.md`, `docs/proposal-editor-backend.md`.

## 2026-12-26 — GIS facilities on server projects; sign-in opens the projects

Why: on a deployed site, adding GIS facilities to a scene of a server project was
refused ("Read the map PDF in the browser first"). Signing in opened `/editor`,
which saves to files or to the browser, not the server.

- `facilitiesForScene` reads the PDF in the browser everywhere but the files editor.
- After sign-in the default page is `/projects`, also when `/editor` asked for it.
  Other pages are returned to as before; `/editor` still opens once signed in.

Files: `lib/gis-import.ts`, `lib/server/access.ts`, `lib/server/gate.ts`,
`tests/sign-in.test.mts`, `README.md`.

## 2026-12-26 — Input validation: yup on the routes, react-hook-form on the forms

Why: several routes trusted the request body; bad input crashed them or was saved.

- Route bodies are checked with yup; a JSON route refuses a body not sent as JSON,
  a form route one from another site. Also: generate mode, import file names,
  uploaded pictures and the plot sheet size.
- Forms that submit use react-hook-form with yup messages under each field.

Files: `app/api/`, `lib/request-input.ts`, `lib/request-schemas.ts`,
`lib/form-schemas.ts`, `lib/server/project-body.ts`, `components/`,
`tests/request-input.test.mts`, `package.json`.

## 2026-12-26 — Design system consistency pass

Why: components still carried their own colours, font sizes and shadows, and some
of that broke the dark theme.

- New tokens in `app/globals.css` (on-fill, shade, guide / align / target, shadows,
  `text-2xs`, `text-md`); components use them. Saved colours moved to `lib/colours.ts`.
- Fixed: shadcn `dark:` styles followed the computer's theme, not the editor's switch;
  some hovers could not be seen in dark mode.
- Two native dropdowns now use the app's `Select`; the last-resort error page uses the stylesheet.
- `check:structure` also catches palette classes, one-off styles and native `<select>`.

Files: `app/`, `components/`, `lib/colours.ts`, `scripts/check-structure.sh`,
`scripts/structure-baseline.txt`, `docs/standards.md`.

## 2026-12-26 — Logo redrawn

Why: the plot in the mark was lopsided and the pin sat off centre against its
top edge. It is now a square plot with four handles and a centred pin.

Files: `app/icon.svg`, `components/atoms/logo.tsx`.

## 2026-12-26 — Placement and type pass on the sign-in demo and account pages

Why: the demo's result card covered a villa plot, the route started under the
caption, the logo sat far from the form, and some account screens looked unfinished.

- Result card is shorter (one line of figures) and the route starts higher.
- The logo sits directly over the sign-in form.
- Profile sections have the heading on the left and fields on the right.
- The background drawing on account pages is fainter.
- A project with no scenes shows what to do next, with example pictures.
- On phones the back button there is just the arrow, so the project name fits.

Files: `components/templates/{auth-shell,new-project-shell}.tsx`,
`components/molecules/{map-showcase-chrome.tsx,map-showcase-timeline.ts}`,
`components/organisms/account/profile-part.tsx`,
`components/organisms/team/shared-view.tsx`.

## 2026-12-26 — Sign-in demo: true outlines and more of the editor

The hotel is traced along its real silhouette (towers, spires, arch); villa plots are coloured by
status with a legend; the editor's tool bar lights the tool in use; smaller pins and labels. The
editor has no measuring tool: distances on a real map come from the landmarks spreadsheet.

Files: `components/molecules/{map-showcase,map-showcase-chrome,map-showcase-marks,map-showcase-timeline}`.

## 2026-12-26 — Fuller sign-in demo, narrower form, titles and subtitles

The demo now also pins amenities and measures a distance in km (sample figures). The form sits in a
narrow column with no artwork behind it. Sign-in pages and the project, share and invite cards have
a title and a line under it.
No route-level `loading.tsx`: with one, Next answers 200 before the access check, so 404s and
redirects lost their status.

Files: `components/molecules/{map-showcase,map-showcase-marks,map-showcase-timeline}`,
`components/templates/{auth-shell,new-project-shell}.tsx`, `components/atoms/card.tsx`,
`components/organisms/{team/{projects,share}-screen,account/people-screen}.tsx`,
`app/{sign-in,sign-up,reset-password}/page.tsx`.

## 2026-12-26 — Logo, real photos, map artwork and loading states

New logo (our own drawing: a plot with its corner handles and a pin). Sign-in pages have the form on
the right and, on the left, an animated demo on a real photo (trace an area, draw a route, then the
details a visitor gets; the figures are samples); project rows show their first picture; an empty list shows
example photos. Account pages have a drawn masterplan behind them; loading lists show a plot outline
drawing itself; buttons that wait show a spinner. Reduced motion shows the finished drawings.

The photos are ones already in `public/`; their licence isn't recorded in the repo.

Files: `components/atoms/{logo,map-backdrop,map-loader}.tsx`, `components/molecules/{map-showcase,map-showcase-timeline,example-shots}`,
`app/icon.svg`, `app/globals.css`, `components/templates/{auth-shell,new-project-shell}.tsx`, `components/organisms/{team/*,account/people-screen,editor/top-bar}.tsx`,
`lib/server/team-projects.ts`.

## 2026-12-26 — Forms follow the design system

Every field has a placeholder; each card has the same 13px heading; the access dropdowns have a
visible label; Profile has one primary button (Save name); cards use control-size corners and no
shadow. Cards for forms are a deliberate exception to "hairlines, not cards" (asked for).

Files: `components/atoms/card.tsx`, `components/organisms/{account,team}/*`,
`components/templates/auth-shell.tsx`, `app/{forgot-password,sign-up}/page.tsx`,
`.claude/skills/editor-ui/SKILL.md`.

## 2026-12-26 — Forms on cards

The sign-in, sign-up and password pages, and the forms and lists on Projects, Share, People and
Profile, now sit on cards on a grey page (shadcn/ui Card).

Files: `components/atoms/card.tsx`, `components/templates/{auth-shell,new-project-shell}.tsx`,
`components/organisms/account/{profile-part,profile-screen,people-screen}.tsx`,
`components/organisms/team/{projects-screen,share-screen}.tsx`.

## 2026-12-26 — Shared projects on the server, with people and access levels

Signed-in people can keep projects on the server (**Help → Shared projects**, `/projects`) and add
others by email: **Can edit** or **Can view**. Owners and admins share, hand over and delete;
deleted projects stay 30 days. Viewers get a read-only view with download. Someone without access
is told the project doesn't exist. A save over someone else's newer save is refused.

Files are kept in private Vercel Blob (or `data/assets/` on a server with a writable disk). The
local files editor and the browser-saved editor work as before. Not yet for shared projects:
templates and drafts, GIS import, POC-format files, publishing / View on POC. An account that owns
projects can't be deleted. Needs `npm run db:migrate` (0004).

Files: `db/migrations/0004_projects.sql`, `lib/server/{project-access,team-projects,team-members,
team-assets,project-body,asset-store,access,auth}.ts`, `lib/{team-client,asset-types,browser-store,
scene-image,generate,auth-fetch}.ts`, `app/api/team/**`, `app/api/assets/[id]`, `app/projects/**`,
`app/editor/p/[id]`, `components/organisms/team/*`, `components/templates/editor/{editor,server-editor}.tsx`,
editor top bar, tool panels, plot details, account menu, `tests/project-access.test.mts`, `.gitignore`.

## 2026-12-26 — Opening a POC-format file no longer crashes the editor

**File → Open** read every file as the editor's own format. A contract file is now converted
(`openContract`: `asset:` references become paths); in the browser the original is kept with the
project, as for template projects.

Files: `lib/contract-adapter.ts`, `components/templates/editor/editor.tsx`,
`tests/open-contract.test.mts`.

## 2026-12-26 — shadcn/ui controls across the editor

Dropdowns, checkboxes, switches, sliders and tooltips are now shadcn/ui (Radix), behind the same
molecules as before where there was one. Dialogs let an open dropdown take Escape and Tab.
Radios, colour pickers, dialogs and menus are still the app's own.

Files: `components/atoms/{select,checkbox,switch,slider,tooltip}.tsx`, `components/molecules/`
(`select`, `slider`, `tooltip`, `check-row`, `orbit-turn`, new `toggle`), `components/organisms/`,
`components/templates/editor/{detection-banner,reference-bar}.tsx`, `package.json`.

## 2026-12-26 — New look, after Figma's interface

The earlier colours, then an indigo redesign that looked generated, were rejected. Now: Figma-like
neutral greys and one blue in both themes, Inter at 12px, 28–32px controls, 5px corners. Sign-in
pages are a plain white column; Profile and People are flat sections and rows divided by hairlines.

Files: `app/globals.css`, `app/layout.tsx`, `app/icon.svg`, `components/atoms/`,
`components/templates/{auth-shell,new-project-shell}.tsx`, `components/organisms/account/`,
`app/{sign-in,sign-up,forgot-password,reset-password}/`, `.claude/skills/editor-ui/SKILL.md`.

## 2026-12-26 — Safer sign-up, email change, account deletion, two-step sign-in; security upgrades

- Sign-up no longer takes a password (a stranger could have set one for a colleague's address);
  it is chosen from the emailed link. This replaces the confirmation email described below.
- Profile: change email (approve from old, confirm from new), delete account (emailed link),
  two-step sign-in with authenticator app and backup codes; admins can reset it for someone.
- `npm audit` had critical findings: Next.js 16.3.5 → 16.5.3, `@vercel/blob` 2 → 3, and
  `overrides` for `uuid` and `unzipper` under `exceljs` (npm's own fix was a downgrade). Now 0.

Files: `lib/server/`, `lib/auth-fetch.ts`, `components/organisms/account/`, `app/{sign-in,sign-up,
reset-password}/`, `app/editor/profile/`, `app/api/users/`, `db/migrations/0003_two_step.sql`,
`tests/sign-in.test.mts`, `package.json` (+`qrcode`), README, `.example.env`.

## 2026-12-26 — Email and password accounts, password reset, profile

Sign-in no longer depends on Google, which is now optional. New: create account with email
confirmation, forgot and reset password, a profile page (name, password, sign out other devices),
and invitation emails. Emails go through Resend; `npm run dev` without it prints them. Attempts are
rate-limited in the database. `BETTER_AUTH_URL` is now required, so emailed links never follow the
request's Host header. The account screens use shadcn/ui's Button, Input and Label
(`components.json`, in `components/atoms/`), coloured by the editor's own tokens; the rest of the
editor is unchanged.

Files: `lib/server/`, `lib/auth-fetch.ts`, `app/{sign-in,sign-up,forgot-password,reset-password}/`,
`app/editor/profile/`, `components/organisms/account/`, `components/templates/auth-shell.tsx`,
`components/molecules/form-field.tsx`, `db/migrations/0002_rate_limit.sql`, `tests/sign-in.test.mts`,
README, `.example.env`, `components.json`, `components/atoms/{button,input,label}.tsx`,
`app/globals.css`, `.claude/rules/ui.md`.

## 2026-12-26 — Sign-in with Google

Second backend phase. Only named or invited addresses get an account; admins manage people on a
People screen. Every private API route and editor page checks the session. Replaces the team
password: without sign-in configured, a deployed site keeps View on POC, Generate and the GIS
import switched off, and `npm run dev` is as before.

Files: `lib/server/`, `app/api/{auth,me,users}/`, `app/sign-in/`, `app/editor/`,
`components/organisms/account/`, `db/migrations/0001_sign_in.sql`, `tests/sign-in.test.mts`,
`package.json` (`better-auth`), README, `.example.env`; removed `proxy.ts`, `lib/editor-auth.ts`.

## 2026-12-26 — Backend setup phase

The ground for the backend: a database connection, SQL migrations (`npm run db:migrate`) and
`GET /api/health`, which says whether the database and file storage answer. Nothing uses the
database yet, and the app runs without one.

Files: `lib/server/`, `app/api/health/route.ts`, `db/migrations/`, `scripts/db-migrate.mts`,
`tests/backend-setup.test.mts`, `next.config.ts`, `package.json` (`pg`), `.example.env`,
`README.md`.

## 2026-12-26 — Backend plan

Rewrote the proposal as a phased plan (accounts, per-user projects, sharing,
Publish with history, unit data), updated to what the code does now. Planning only; nothing built.

Files: `docs/proposal-editor-backend.md`.

## 2026-12-26 — Generate says which kind of areas it found

"Coloured areas" and "Numbered areas" were both reported as "areas", giving "Found 0 areas,
4 areas". My earlier wording pass caused it.

Files: `components/templates/editor/editor.tsx`.

## 2026-12-26 — "Areas found" banner no longer covers the tool panel

With Auto-detect or another tool panel open, the banner now centres in the canvas space beside
it instead of over its title.

Files: `components/templates/editor/detection-banner.tsx`, `components/templates/editor/editor.tsx`.

## 2026-12-26 — Editor panels and top bar on phones

Opened panels were 156px at 390px wide and the inspector toggle was cut off. Under 640px a
panel now lies over the canvas at up to 85% of the screen, one at a time; the top bar is
tighter, with the save state as a dot (hidden under 360px).

Files: `components/molecules/side-panel.tsx`, `components/templates/editor/editor.tsx`,
`components/organisms/editor/top-bar.tsx`.

## 2026-12-26 — Resizable panels, shorter top bar, dark theme

The rest of the redesign. Both side panels resize (drag, arrow keys, double-click to reset;
remembered). "New project" and "Progress" left the top bar (Projects menu, Help menu), and
Preview and View on POC are one menu. Help has a dark theme for the editor only; the viewer is
unchanged. `editor.tsx` lost its shortcuts, exports, import dialogs, reference bar and
detection banner to files beside it, with no change in behaviour.

Files: `app/globals.css`, `components/molecules/side-panel.tsx`, `components/templates/editor/`,
`components/organisms/editor/`, `components/{atoms,molecules}` (hover colour tokens),
`lib/use-stored.ts`, `lib/use-theme.ts`, `app/documentation/page.tsx`, `README.md`,
`.claude/rules/ui.md`, `docs/proposal-editor-backend.md`.

## 2026-12-26 — Team password on the deployed editor's costly routes

View on POC, Generate and the GIS import ask for `EDITOR_PASSWORD` (HTTP Basic, so no new
screen); a deployed site without it has them switched off. `npm run dev` is unchanged.

Files: `proxy.ts`, `lib/editor-auth.ts`, `tests/editor-auth.test.mts`, `.example.env`,
`README.md`, `.claude/rules/storage.md`, `docs/proposal-editor-backend.md`.

## 2026-12-26 — Two overlaps found while testing the new layout

The first-area tip covered the turn bar on turning scenes, and a tooltip stayed on screen
after its button was clicked (it now stays only for keyboard focus).

Files: `components/templates/editor/editor.tsx`, `components/molecules/tooltip.tsx`,
`docs/proposal-editor-backend.md`.

## 2026-12-26 — One way to delete

Deleting a scene, a turning video, a project or a draft used three different confirmations,
one of them a browser dialog. All use `ConfirmButton` now (second click, says what goes);
the dark detection banner uses shared button styles. Closes "Consistent" in the UI audit.

Files: `components/molecules/confirm-button.tsx`, `components/atoms/styles.ts`,
`components/organisms/{editor/{scene-settings,orbit-field,project-switcher},new-project/draft-actions}.tsx`,
`components/templates/editor/editor.tsx`, `docs/ui-audit.md`.

## 2026-12-26 — Wording and accessibility items from the UI audit

On screen a drawn polygon is now called an "area" (was also plot / outline), the field
"Label" is "Name", and "hotspot ID" is "area ID"; code, spreadsheet columns and the GIS
"plot ID" are unchanged. Developer commands and file paths left the editor's messages,
shortcuts show ⌘ on a Mac, Saved / Unsaved shows at every width, scene videos respect the
system's reduced-motion setting and the viewer has a pause button, and a failed project
delete now says so. The audit marks what is closed.

Files: `components/{atoms,organisms,templates}/…`, `lib/use-reduced-motion.ts`,
`app/{documentation/page,editor/new/page}.tsx`, `README.md`, `docs/ui-audit.md`.

## 2026-12-26 — Editor layout: scene tree, layers, one inspector, status bar

The left panel showed 5 of 60 scenes and mixed lists with settings. Scenes are now a tree
(nested by their links) with the open scene's layers below; the right panel is the inspector
(scene settings when nothing is selected, the shape otherwise); the top bar has a clickable
scene path; hints, Labels and zoom sit in a status bar under the canvas.

Files: `components/organisms/editor/{project-panel,shape-panel,canvas,top-bar,floating-tools}.tsx`,
new `{scene-tree,layer-list,scene-settings}.tsx`, `components/templates/editor/editor.tsx`,
`lib/scene-tree.ts`, `tests/scene-tree.test.mts`, help text in `app/documentation/page.tsx`,
`README.md`, `scripts/structure-baseline.txt`.

## 2026-12-26 — Claude setup, coding standards, backend and redesign proposal

Less context per session: `CLAUDE.md` is now the short core, and the area details moved to
`.claude/rules/` (loaded only for matching files). Added project skills and two small agents,
a deny list for large / secret files, the team standards adapted to this repo, and
`npm run check:structure`, which fails only on new violations. The backend and editor
redesign are proposed, not built.

Files: `CLAUDE.md`, `.claude/{rules,skills,agents}/`, `.claude/settings.json`,
`docs/{standards,proposal-editor-backend}.md`, `scripts/{check-structure.sh,structure-baseline.txt}`,
`package.json`.

## 2026-12-23 — View on POC, for the deployed sites

People can make a project in the deployed editor and see it on the deployed POC site, with
nothing to install: **View on POC** sends it to Vercel Blob and opens it there, and each Save
updates the open page. Also fixed: a project kept in the browser lost what the editor doesn't
show (brand colour, gallery, card titles, hotspot styles) because the original file wasn't
kept; it is now, in backups too. A first visit now also gets the full Maserati Island demo,
skipped before for having the same name as the site's open project.

Files: `lib/{publish,publish-id,browser-store,draft-client,types}.ts`, `lib/store/published-store.ts`,
`app/api/publish/`, `app/published/`, `app/api/projects/[id]/route.ts`,
`components/templates/editor/{editor,browser-editor}.tsx`, `components/organisms/editor/top-bar.tsx`,
`next.config.ts`, `.example.env`, `.gitignore`, `tests/publish.test.mts`, `README.md`, `CLAUDE.md`,
`app/documentation/page.tsx`.

## 2026-12-23 — No size limits on images and videos

New project uploads no longer refuse an image or video for its file size, pixels or shape
(2:1), and every image slot takes JPG, PNG, WebP, AVIF and GIF, every video slot MP4 and
WebM. The recommended sizes stay as advice in the templates. Still checked: that the file is
what it says and that browsers can show it (iPhone HEIC photos passed as AVIF before and
then didn't show; they are refused now). PDFs, audio and 3D models keep their limits.

Files: `lib/{draft,draft-client,file-inspect}.ts`, `lib/templates/manifest.ts`,
`app/api/drafts/[id]/files/route.ts`, `components/organisms/new-project/{file-slot,template-requirements}.tsx`,
`components/organisms/editor/template-section.tsx`, `templates/*`, `client-kit/FILES.md`,
`README.md`, `tests/uploads.test.mts`.

## 2026-12-23 — Amenities, landmarks, routes and every colour

Groups of pins can now be made, restyled and removed in the editor (own section, own or
built-in icons, style, size) and reach the POC site; before, a new group lost its colour and
icon there. Landmarks can have routes from other places, with time, distance, unit, colour
and look all optional. Every filter's colours can be edited, not only the one outlines use.
All of it can come from two new workbook sheets (Import → Landmarks and colours). Contract
1.5.0. Also: accented project names keep their letters ("Façade" → `facade`).

Files: `lib/{amenities,routes,landmark-sheet,client-kit,contract-adapter,types,style,icons,ids,use-history,scene-image,browser-store}.ts`,
`lib/store/project-store.ts`, `components/organisms/editor/{amenities-section,filter-colours-section,routes-section,route-fields,pin-panel,landmark-sheet-dialog,project-panel,shape-panel,canvas,top-bar,icon-picker}.tsx`,
`components/atoms/pin-icon.tsx`, `components/templates/editor/editor.tsx`, `contract/*`,
`templates/*/schema.json`, `client-kit/*`, `scripts/kit-pack.mts`, `tests/landmarks.test.mts`,
`data/projects/poc-coral-bay/project.json`, `README.md`, `CLAUDE.md`, `app/documentation/page.tsx`.

## 2026-12-22 — Skyline towers: a template for Verdes by Haven

New template `skyline-towers` (format 1.2): location map → skyline photo with every tower
outlined by stage → tower in several photos → floor plan → apartment with plan, photos and
360° rooms. Made from Verdes by Haven, which the POC repo now has as a project.json on it
instead of hand-built pages; imported here as its example. All five POCs now have a template,
so the starter pack no longer has a special case for Verdes.

Files: `templates/skyline-towers/{template,schema}.json`, `templates/README.md`,
`client-kit/workbooks/skyline-towers.xlsx`, `data/projects/poc-verdes-by-haven/project.json`,
`public/{uae,palm-jumeirah,dubai-marina,projects/verdes-by-haven}/`, `scripts/kit-pack.mts`,
`app/documentation/page.tsx`.

## 2026-12-22 — Connect API and Layout screens

**Import → Connect API** describes a client's units API without editing JSON: it reads
the address (or a sample answer), guesses the list, paging, unit field and what fills
each filter and number, and shows what visitors will see before anything changes. It reads with the
site's own code (`contract/units-fetch.ts`, now shared). Tokens stay in `.env.local`,
one per host. **Project → Layout** shows, hides and places the viewer's parts, for
computers and phones. Both only for projects in the contract's format.

Files: `app/api/units-preview/route.ts`, `lib/units-setup.ts`, `lib/ui-layout.ts`,
`components/organisms/editor/{connect-api-dialog,layout-section,project-panel,top-bar}.tsx`,
`components/templates/editor/editor.tsx`, `lib/{contract-adapter,types}.ts`, `contract/*`,
`tests/{units-setup,data-source}.test.mts`, `.example.env`, `README.md`, `CLAUDE.md`.

## 2026-12-22 — Unit list in the layout (contract 1.4.0)

The viewer can list a scene's units beside the map (`ui.components.unitList`, off by
default). Contract synced; Floors first offers it and starts with it on (1.3.0). UAE
copy refreshed: it has the list on.

Files: `contract/*`, `templates/floors-first/{template,schema}.json`,
`templates/floors-first/sample/project.json`, `data/projects/poc-uae/project.json`.

## 2026-12-22 — The starter pack, from the POCs' own files

`npm run kit:pack` writes every POC as a client would send it (workbook, API answers,
files named by the rule), checked by the kit's own checks. UAE refreshed: cluster MT05
has 56 villas on a photo the POC already had. The villa template has "Reserved"
(1.3.0). Import: `project/` files are never a unit's, "Floor number" is Floor.

Files: `scripts/kit-pack.mts`, `lib/unit-files.ts`, `lib/unit-sheet.ts`,
`templates/masterplan-villas/template.json`, `client-kit/workbooks/masterplan-villas.xlsx`,
`data/projects/poc-uae/project.json`, `public/projects/uae/city-4.webp`, `README.md`.

## 2026-12-22 — The client kit: our own standard for data

There is no client to follow, so we set the formats future clients get. `client-kit/`:
the Units API (guide + OpenAPI), the standard workbook per template
(`npm run kit:build`), the file naming rule, and `npm run kit:check`, which says
whether a sheet, a folder or a live API follows them. One **Unit ID** runs through
all of it: New project now keeps the sheet's Unit ID as the outline's `unitRef`.
Contract 1.3.0 (synced): the API standard, and `dataSource.units.link: "id"`.

Files: `client-kit/*`, `lib/client-kit.ts`, `lib/xlsx-write.ts`, `lib/unit-files.ts`,
`lib/unit-sheet.ts`, `lib/draft.ts`, `lib/draft-import.ts`, `lib/project-init.ts`,
`scripts/kit-build.mts`, `scripts/kit-check.mts`, `tests/client-kit.test.mts`,
`contract/*`, `README.md`, `CLAUDE.md`, `package.json`.

## 2026-12-22 — The API is the source of truth; better guesses for raw exports

Unit data and files never takes a field from a sheet when the client's API fills it
for that unit. Tried on a real 2,247-row GIS export: row numbers and shape columns are
skipped, "Type1" is the "Type 1" there is, 0 / 1 become No / Yes, 2.0 is 2,
underscored headers become readable names.

Files: `lib/unit-sheet.ts`, `lib/contract-adapter.ts`, `lib/types.ts`,
`unit-sheet-dialog.tsx`, `README.md`, `tests/unit-sheet.test.mts`.

## 2026-12-22 — The client's Excel, images and PDFs onto the units

Import → **Unit data and files…** (contract projects): any spreadsheet, the user
says what each column is (unit ID, filter, number range, card text, file name);
a folder of files is matched by the sheet, by unit ID or by type. A preview, then
one undo step; nothing is removed. New filters, options and media are now saved
into the contract. Templates: a level can name its `parents` (format 1.3), so
apartment buildings go under a cluster beside villas. Lumen Ridge refreshed: a
unit now has one status on every view. Maserati Island: Mistral's second tower has its
own unit ids (`mis2-…`); it shared them with other units of the first.

Files: `lib/unit-sheet.ts`, `lib/unit-files.ts`, `components/organisms/editor/unit-sheet-dialog.tsx`,
`lib/contract-adapter.ts`, `lib/types.ts`, `lib/draft.ts`, `lib/scene-image.ts`, `lib/templates/manifest.ts`,
`app/api/upload/route.ts`, `top-bar.tsx`, `editor.tsx`, `templates/masterplan-villas/template.json`,
`data/projects/poc-lumen-ridge/project.json`, `data/projects/poc-maserati-island/project.json`,
`README.md`, `tests/unit-sheet.test.mts`.

## 2026-12-22 — Live units from each client's own API: format 1.2

Every client's units API is different, so the project file now describes it
instead of code. Contract 1.2.0 (synced from the POC repo): optional
`dataSource.units` (how to read the API) and `unitRef` on outlines and details
pages (the client's own reference). The POC site calls the API; the editor has no
screen for this yet, but checks the settings and keeps them when saving. The UAE
project is refreshed from the POC repo with its settings and references.

Files: `contract/*` (synced, new `units.ts`), `templates/floors-first/schema.json`,
`data/projects/poc-uae/project.json`, `tests/data-source.test.mts`, `CLAUDE.md`.

## 2026-12-22 — Layout (`ui`) in the project format; Floors first template 1.2

Contract 1.1.0 (synced from the POC repo): an optional `ui` block hides or moves
the viewer's parts. Template manifests gain format 1.2 (`uiComponents`), a generated
`schema.json` (`npm run templates:schema`) and `sample/project.json`; done for
`floors-first`. `templates:check` refuses a layout the template doesn't offer. No
Layout screen in the editor yet; saving a project keeps its `ui`.

Files: `contract/*` (synced), `lib/templates/manifest.ts`,
`lib/templates/project-schema.ts`, `scripts/templates-schema.mts`,
`scripts/templates-check.mts`, `templates/README.md`, `templates/floors-first/*`,
`tests/template-ui.test.mts`, `package.json`, `CLAUDE.md`.

## 2026-12-18 — New project with a template on the deployed site

Choosing a template, its form, drafts and Make the project worked only in
`npm run dev`: they save to files on the server, which a deployed site can't
do, so the Template selector and Start buttons were hidden there. They now
work on the deployed site too, in the browser, as the hosted editor already
keeps projects: drafts and uploads in IndexedDB, uploads checked in the
browser (type from the bytes, size in pixels: the same rules and messages as
the server), the spreadsheet read in the browser (the parser is now shared
with the server), and the project made there with the same `buildProject` and
contract check, then added to the browser's project list and opened in the
editor. A made project shares its draft's stored files, so deleting the draft
(or a project) keeps files the other still uses. `npm run dev` is unchanged
(files); `?browser` on the New project pages tries the browser version in dev.
Tested on a production build: start with a name and template, import a CSV,
upload (a too-small aerial refused, right sizes kept), reload, make, open in the
editor with its pictures, delete the draft (pictures stay); and the dev flow.

Files: `lib/draft-client.ts`, `lib/file-inspect.ts`, `lib/sheet-parse.ts`,
`lib/sheet-browser.ts` (new), `lib/sheet.ts`, `lib/browser-store.ts`,
`components/atoms/storage-mode.tsx`, `components/templates/browser-draft.tsx`,
`components/templates/draft-screen.tsx` (new),
`components/organisms/new-project/{draft-actions,draft-list,file-slot,make-project,new-project-form,project-form,sheet-import,template-card}.tsx`,
`components/organisms/editor/project-switcher.tsx`, `app/editor/new/page.tsx`,
`app/editor/new/[template]/page.tsx`, `app/editor/drafts/[id]/page.tsx`,
`tests/file-inspect.test.mts` (new), `README.md`, `CLAUDE.md`.

## 2026-12-18 — README: out-of-date lines

The dev server is on port 3001, not 3000; `npm test` was missing from the
commands; the editor also runs when deployed (saving in the browser); and the
delete button in the Projects list is always shown.

Files: `README.md`.

## 2026-12-18 — Docs: templates, new projects and examples

New "Templates & new projects" section on the documentation page: the four
templates, starting a project from one (form, spreadsheet, drafts, make),
the example projects and adding a template.

Files: `app/documentation/page.tsx`.

## 2026-12-18 — Docs: editor tour, "What next?" and Progress

The documentation page gets a "Find your way around" section (panels, top bar,
hover tips, selecting / zoom, undo, search) and a "Progress & What next?"
section, with both in the side navigation.

Files: `app/documentation/page.tsx`.

## 2026-12-18 — Cleanup: Field label, checklist step list, docs

`Field` builds its label once; `nextSteps` lists its steps in order instead of
splicing; `NextSteps` drops an unused argument; CLAUDE.md names `label-tip` and
`next-steps`. No behaviour change.

Files: `components/molecules/field.tsx`, `lib/next-steps.ts`,
`components/organisms/editor/next-steps.tsx`, `CLAUDE.md`.

## 2026-12-18 — Editor: smaller checklist, calmer zoom, cleaner screen-reader text

- "What next?" shows only the current step (plus progress); "Show all steps"
  opens the full list. It covers much less of the map.
- Selecting a pin from the Shapes list zooms to 4× (it has no size to fit, so it
  used to hit the 20× limit); other shapes zoom at most 8× (was 20×).
- A field's help text is now its accessible description (`aria-describedby`),
  not part of its name, so screen readers say "Label", then the help.

Files: `components/organisms/editor/next-steps.tsx`,
`components/organisms/editor/canvas.tsx`, `components/molecules/label-tip.tsx`.

## 2026-12-18 — Editor: review fixes for hover tips and the "What next?" list

- Hover tips: the help text is now also read out to screen readers, the label
  is no longer an extra Tab stop, and long labels truncate again (`Tip` takes a
  `className` for its wrapper).
- "What next?": "Connect your pictures" and "Choose where visitors begin" only
  appear with more than one picture; "Save" is ticked only after a save in this
  session; "Try it as a visitor" survives a reload (per tab); the collapsed pill
  is hidden on phones like the list.
- Label truncation is opt-in (`LabelTip truncate`, used only for template fields
  and shared-media slots); other labels wrap in their 64px column as before.

Files: `components/molecules/label-tip.tsx`, `components/molecules/tooltip.tsx`,
`components/organisms/editor/next-steps.tsx`,
`components/templates/editor/editor.tsx`, `lib/next-steps.ts`,
`tests/next-steps.test.mts`.

## 2026-12-18 — Editor: hover tips on the reference-image placement

X, Y, Width, Height, Rotation, Skew and Fit in the reference panel now explain
themselves on hover. `LabelTip` takes an `align` so tips in the right-hand
column open leftwards and stay inside the panel.

Files: `components/organisms/editor/reference-panel.tsx`,
`components/molecules/label-tip.tsx`.

## 2026-12-18 — Editor: hover tips on the Project tab

Title, Start scene, scene Title and URL name, Show plots, Plot names, Built on,
Levels and the turning view's Steps now explain themselves on hover, like the
Shapes and Unit data panels.

Files: `project-panel.tsx`, `plot-look.tsx`, `template-section.tsx`,
`orbit-field.tsx`.

## 2026-12-18 — Editor: hover tips in the Unit data panel

Is a, Entity, every template field, Shared media and each media slot now have
the same dotted-underline tips as the Shapes panel. A field shows its
template's own `help` text when the manifest has one, else a plain line from
its kind (options / number with unit and limits).

Files: `components/organisms/editor/unit-data.tsx`.

## 2026-12-18 — Editor: hover tips on the right-panel fields

ID, Label, Category, Opens scene, Outline / Line width, Description, Details,
Image and External link now explain themselves: the label has a dotted
underline, and hovering it (or tabbing to it) shows what the field does.
`Field` takes a `help` prop; other labels use the new `LabelTip`. Tooltip detail
text now wraps (max 14rem) instead of running on one line.

Files: `components/molecules/label-tip.tsx` (new), `field.tsx`, `tooltip.tsx`,
`components/organisms/editor/shape-panel.tsx`.

## 2026-12-18 — Editor: "What next?" checklist

A small card over the canvas lists the steps of making a map (mark the places,
name them, colour them, connect pictures, choose the start picture, preview,
save). Steps tick themselves from the project; the current one explains itself
and has a button that starts it (picks the tool, opens the Project panel,
previews, saves). Collapse it, or hide it with ✕; bring it back from Help →
"What next? checklist" or ⌘K. Visible by default, the choice is kept in the
browser. Why: the first-visit guide and shortcuts sheet say what the tools are,
but not what to do next in the user's own project.

Found while testing in the browser and fixed: the card used `animate-rise`, which
shifts it 50% left (use `animate-fade`); tooltips now size to their text (`w-max`)
instead of the 64px label column.

Files: `lib/next-steps.ts` (pure), `tests/next-steps.test.mts`,
`components/organisms/editor/next-steps.tsx`, `top-bar.tsx`, `editor.tsx`.

## 2026-12-18 — Tests for the geometry and the importers (`npm test`)

First automated tests: 138, using Node's built-in `node:test` (no new
package). `tests/loader.mjs` is a small module hook so Node can load the app's
own TypeScript (extensionless imports, the `@/` alias, `server-only`).
`tests/xlsx.mts` builds real .xlsx files for the reader.

- `geometry`: centroid, bounding box, point in polygon, simplify.
- `affine` / `warp`: fitting, inverting, composing, placement round trip,
  rotation / scale about a point, perspective and mesh fits.
- `ids` / `copy-floors`: id patterns, reading order, floor numbers, copying
  outlines to other floors (keeps details, never touches the source).
- `progress`: every check of the Progress dialog.
- `sheet`: csv and xlsx, several sheets, notes pages, bad names.
- `areas-import` and `draft-import`: what each sheet changes, rows it
  refuses, merging without wiping, and that importing twice changes nothing.

The tests found two things, both fixed: a **pin with no points crashed the
Progress dialog** (`lib/progress.ts`), and the spreadsheet reader returned
**rows shorter than the header** when trailing cells were empty (now padded,
`lib/sheet.ts`). `tsconfig.json` includes `tests/**/*.mts`, so they are
type-checked. Not covered: the React components, `lib/trace.ts` (image
tracing, browser only), the stores and the API routes.

## 2026-12-18 — Scene settings fit in the left panel

On a laptop-height window the Scene settings were pushed below the fold by a
tall scene list and two long help blocks (Video, Turning building). The scene
list is now at most 28 % of the window height (was 40 %), and Video and
Turning building have their own **Video & turning view** section, closed
unless the scene already has a video or orbit. Title, URL name, image size and
Replace image / Delete now show without scrolling at 630 px tall.

Files: `components/organisms/editor/project-panel.tsx`.

## 2026-12-18 — Area details from a spreadsheet (the new-project-data.xlsx format)

**Import ▾ → Area details from a spreadsheet…** reads a workbook with
**Areas / Columns / Options / Scenes** sheets (`data/new-project-data.xlsx`)
and fills it onto the outlines already drawn, as one undo step, after a
preview that lists what changes and every row it skips. It replaces the
`npm run import-excel` the workbook's own instructions named (that script
doesn't exist).

- Areas rows are found by **Scene + Area ID** (outlines are never added).
  Name → label; Description, Image, Enquire URL, Opens (→ link) fill the
  shape; every other column goes on the details card (`info`) with its unit.
- **Columns** says filter / range / card; **Options** gives each filter value
  its label and colour. The first filter column filled on a row (Status in the
  sample) sets the outline's category, so legend and colours follow; the
  other filter values appear on the card.
- **Scenes**: "Rename to" renames a scene (links and start scene follow),
  Title sets its title. The sheet can be imported again: a scene already
  renamed is found by its new name, and the result is the same.
- Not kept, and listed in the dialog: Arabic (AR) columns and Button text
  (the editor's data model has one language and no button text). Contract
  (POC) projects are refused: their unit data is edited in the Inspector.
- `lib/sheet.ts` gained `readWorkbook` (all sheets); new read-only
  `POST /api/sheet` (also runs hosted: it writes nothing).

Files: `lib/areas-import.ts` (pure), `lib/sheet.ts`, `app/api/sheet/route.ts`,
`components/organisms/editor/area-sheet-dialog.tsx`, `top-bar.tsx`, `editor.tsx`.

## 2026-12-18 — UI polish: template cards, wizard hint, 404, favicon, phone width

- **Template cards** (New project): the picture now fills its 16:9 box
  whatever its own shape, so all four cards are the same height (the Orbit
  tower card used to be taller).
- **New project form:** next to **Next** it says how many required fields are
  still empty on the step (navigation stays free).
- **Quick add** (Hierarchy step): the number box has a tooltip saying it is
  how many to add at once.
- **404 page** (`app/not-found.tsx`) and a **favicon** (`app/icon.svg`): the
  site had neither.
- **Editor on a phone:** the top bar no longer runs off the screen. Below 768 px
  the Labels switch, Import, Help, Progress, Preview and New project are hidden;
  below 640 px also the logo, Undo / Redo and dividers. Save and the panel
  toggles stay. The tool hint shows only its name (its gestures are mouse ones).

Files: `components/organisms/new-project/{template-card,project-form,hierarchy-editor}.tsx`,
`components/organisms/editor/{top-bar,canvas}.tsx`, `app/not-found.tsx`, `app/icon.svg`.

## 2026-12-18 — Spreadsheet import reads every sheet; Progress finds more problems

**Import.** A workbook's first sheet was always read, so a file that starts
with a "How to use" page (`data/new-project-data.xlsx`) imported its
instructions as if they were rows, and other sheets (`azure-marina-units.xlsx`
has Units, Layouts, Towers) were silently ignored. `readSheet` now lists every
sheet and reads the one asked for, else the first that looks like a table
(skips "How to use" / "Read me" pages). The New project import shows a Sheet
picker when a file has several. Sheet / relationship tags are parsed by
attribute, not by their order.

**Progress** (the check panel, `lib/progress.ts`) now also reports: scenes
sharing a URL name, shapes sharing an id in one scene, points outside the
picture, areas / lines with too few points, shapes in a category that doesn't
exist, scenes with no image, and (as a "check") ids used on several scenes.

Files: `lib/sheet.ts`, `app/api/drafts/[id]/sheet/route.ts`,
`components/organisms/new-project/sheet-import.tsx`, `lib/progress.ts`.

## 2026-12-18 — Template selector back on new projects

The redesign had dropped the Template choice, so typing a name and pressing
Create made a blank project without asking. Both places now have a
**Template** selector (Blank or a registered template) next to the name: the
Projects dialog and the New project page. With a template, **Continue** starts
its form with the name filled in. The dialog's template button is
"Templates and drafts…" again.

Files: `components/organisms/editor/project-switcher.tsx`,
`components/organisms/new-project/new-project-form.tsx` (was
`blank-project.tsx`), `components/organisms/new-project/draft-actions.tsx`,
`app/editor/new/page.tsx`, `README.md`.

## 2026-12-18 — Progress dashboard; same-named projects told apart

- **Progress** (top bar, ⌘K): what is left to do before publishing, with a jump
  to each item. "Fix" (broken links, no start scene, untraced placeholders,
  template errors and required data) is separate from "check" (empty or
  unreachable scenes, areas with no category / link / details). The
  unreachable check is left out for template projects, which also reach scenes
  through floor lists the editor doesn't hold.
  In the browser-saved editor the project file checks are skipped (without the
  stored file they reported errors that aren't there).
- **Projects list**: each shows when it was edited, and its folder name when
  another project has the same title (also in the delete confirmation).

Files: `lib/progress.ts` (new), `components/organisms/editor/progress-dialog.tsx`
(new), `components/organisms/editor/top-bar.tsx`,
`components/organisms/editor/project-switcher.tsx`,
`components/templates/editor/editor.tsx`, `README.md`.

## 2026-12-18 — Copy outlines to other floors

Typical floors share one picture (the open project has 56 floor scenes on 5),
so a floor traced once can now be copied to the others.

- **Copy to other floors…** (right panel, or ⌘K): the selected shapes, or all of
  them. Floors with the same picture start ticked; one Undo reverses the copy.
- A unit the floor already has gets only the new outline (category, details and
  unit data stay). A missing one is added with the same category and look.
- Ids follow the floor (`mis-101` → `mis-201`); the floor numbers and what new
  ids start with can be changed in the dialog. Turning buildings are left out.

Files: `lib/copy-floors.ts` (new), `components/organisms/editor/copy-floors-dialog.tsx`
(new), `components/organisms/editor/shape-panel.tsx`,
`components/templates/editor/editor.tsx`, `README.md`.

## 2026-12-18 — New font and larger small text

The typography was not liked: Inter, with much of the interface at 10–12px.

- Font is now **Plus Jakarta Sans** (Figtree was tried first); ids and code use **Geist Mono**.
- Small text is 1px larger everywhere (13px in panels, 12px hints).

The Shapes list now shortens the label before the id, and the top bar is more
compact below 1280px so Save stays on screen (`top-bar.tsx`, `shape-panel.tsx`).

Files: `app/layout.tsx`, `app/globals.css`, and the components that set 10 or
11px text.

## 2026-12-18 — Creating a project is easy to find, and done in steps

Making a project was hidden in a closed section at the bottom of the Project
tab, and the template form was one long page.

- Top bar: **New project** button, and the project's name opens **Projects**
  (new, open, delete, GIS import). The Project tab has a button to it too.
- New project page: a blank project from a name, or a template started with one
  click; template cards are shorter ("What you'll need" has the details).
- The template form is in steps with Back / Next: required details, the
  structure, shared media, optional extras, then **Review and create**.
- **How it works**: four steps shown on the first visit, and under **Help**
  with the shortcuts and documentation.
- Removed the unused `new-template-card.tsx` (now a link on the page).

Files: `components/organisms/editor/` (`top-bar.tsx`, `projects-dialog.tsx`,
`guide-dialog.tsx`, `project-switcher.tsx`, `project-panel.tsx`),
`components/templates/editor/editor.tsx`, `components/organisms/new-project/`
(`project-form.tsx`, `template-card.tsx`, `blank-project.tsx`,
`draft-actions.tsx`), `app/editor/new/page.tsx`,
`app/documentation/page.tsx`, `README.md`.

## 2026-12-18 — Viewer makeover, form placeholders, one set of button styles

Viewer:
- **Find**: search the places on a view and jump to other views.
- Legend filters are chips that are plainly on or off, with a count each.
- On phones the details card is a bottom sheet and the breadcrumb shows where
  you are; a pin name that would cover another becomes a dot.
- Shape names show on keyboard focus too; a one-line hint until the first touch.
- Fixed: the details card could stay half faded (its fade-in ran twice in dev).

Forms: every text field in the New project form and the editor has an example
as its placeholder.

Actions: `components/atoms/styles.ts` now says which button to use when
(primary, secondary, ghost, danger, link, icon, and large ones for visitors);
hand-styled buttons use these.

Files: `components/organisms/viewer/` (`scene-viewer.tsx`, `shape-layer.tsx`,
`details-card.tsx`, `viewer-search.tsx`), `components/atoms/styles.ts`,
`app/globals.css`, `components/organisms/editor/` (`project-panel.tsx`,
`shape-panel.tsx`, `tool-panels.tsx`, `orbit-field.tsx`, `plot-look.tsx`,
`project-switcher.tsx`, `reference-panel.tsx`),
`components/organisms/new-project/` (`form-ui.ts`, `field-input.tsx`,
`hierarchy-editor.tsx`, `shared-media.tsx`),
`components/templates/editor/editor.tsx`.

## 2026-12-18 — New project form makeover

- A section list beside the form shows what is left in each part, with a
  progress bar; click a section to go to it.
- "Still to do" items are buttons: they scroll to the field, open the card it
  is in and put the cursor there.
- "Required" shows only after a field has been visited, or once a "Still to do"
  item is clicked, so a new form isn't all red.
- Files can be dragged onto an upload area; upload errors no longer replace the
  file rules.
- Labels are tied to their fields, fields are outlined, the yes / no tick sits
  by its label, and the screens use the editor's type and focus ring.
- Starting or deleting a draft now says so when it fails.

Files: `components/organisms/new-project/` (`form-ui.ts`, `project-form.tsx`,
`field-input.tsx`, `file-slot.tsx`, `hierarchy-editor.tsx`,
`shared-media.tsx`, `draft-actions.tsx`),
`components/templates/new-project-shell.tsx`.

## 2026-12-18 — Editor makeover: search, clearer menus, forms

Borrowed from Figma and Linear, to make the editor easier to find things in.

- **⌘K / Ctrl K** (and a Search box in the top bar) finds scenes, shapes of the
  open scene, tools and actions.
- **?** (and a keyboard button) opens a sheet of all shortcuts, written with ⌘
  on a Mac.
- **⌘D / Ctrl D** duplicates the selected shapes (one undo step).
- A reload keeps the open scene (`?scene=` in the address).
- Top bar: "Align SVG" and "Facilities" are now under **Import**; "JSON" is now
  **File**. Menus close on Escape and on a click outside. Saved / Unsaved shows
  at every width. Docs and README use the new names.
- One **Add scene** menu (image or turning video) instead of two buttons.
- Tool tooltips say what each tool does; the hint over the canvas is a row of
  short key → result chips. The turn-building bar moved to the top left, clear
  of the tool bar.
- Forms: a number field says when text isn't a number instead of dropping it;
  id pattern, id list and order fields are labelled; the shapes search says
  when nothing matches.

Files: `components/molecules/` (`menu.tsx`, `tooltip.tsx`),
`components/organisms/editor/` (`command-palette.tsx`, `shortcuts-dialog.tsx`,
`top-bar.tsx`, `tool-panels.tsx`, `floating-tools.tsx`, `canvas.tsx`,
`project-panel.tsx`, `shape-panel.tsx`, `unit-data.tsx`, `plot-look.tsx`,
`scene-facilities.tsx`), `components/templates/editor/editor.tsx`,
`lib/use-mod-key.ts`, `lib/types.ts`, `app/documentation/page.tsx`,
`app/api/import-facilities/route.ts`, `README.md`.

## 2026-12-18 — The audit's five "Fix first" items

- "Back to editor" (and the editor hint on an empty scene) showed to every
  visitor of `/scene/<id>`; now only under `npm run dev`.
- Deleting a building, shared media or uploaded file in the New project form
  took one click with no undo. It now takes two, and the button says what
  goes ("Delete building and 3 inside?"). New `ConfirmButton` molecule.
- Dropdowns announce the highlighted option to screen readers.
- Error messages in the editor stay until dismissed.
- Scene list: a search box above 8 scenes; scenes sharing a title show their
  id, in the list and in the "Start scene" / "Opens scene" dropdowns.

Files: `app/scene/[id]/page.tsx`, `components/molecules/confirm-button.tsx`,
`components/molecules/select.tsx`, `components/organisms/new-project/`
(`hierarchy-editor.tsx`, `shared-media.tsx`, `file-slot.tsx`),
`components/organisms/editor/` (`project-panel.tsx`, `shape-panel.tsx`),
`components/templates/editor/editor.tsx`, `lib/scene-tree.ts`,
`docs/ui-audit.md`.

## 2026-12-18 — UI audit, and the skill used for it

Installed Vercel's `web-design-guidelines` skill in the project (rules bundled
with it, pinned to one upstream commit) and audited the UI against it, to plan
work on consistency and ease of use. Findings only; no UI code changed.

Files: `.claude/skills/web-design-guidelines/`, `skills-lock.json`,
`docs/ui-audit.md`.

## 2026-12-17 — New project: choose the starting view

Making a project with several items at the top that have their own view
(four city views on Façade video) was refused ("The project needs one
starting view…") with no way to pick one. The form now shows **Starting
view** (side column, above Make the project) when there are several: the map
opens on the chosen one (else the first), and the others become markers on
it, linking to them, put in a row at the top left to move in the editor
(listed under To do). Stored in the draft as `start`. Tested: the four-city
case builds a valid project starting on the chosen view.

Files: `lib/draft.ts` (`start`, `viewItems`, `topViews`, `SCENE_USES`),
`lib/project-init.ts`, `components/organisms/new-project/project-form.tsx`.

## 2026-12-17 — Choose the template when creating a project; bins always shown

Project tab → **Projects: new, open, delete** (was "Switch or import
project"): the New project form now has a **Template** choice (Blank, or a
registered template). With a template, **Continue** saves unsaved changes,
starts its form (a draft) with the typed name filled in and opens it; Blank
works as before. The bin next to each waiting project is always shown (it was
only visible on hover), and a note says the open project isn't listed (open
another one to delete it). The button to the New project screen is now
"Templates and drafts…". `POST /api/drafts` takes an optional `name`.

Files: `components/organisms/editor/project-switcher.tsx`,
`components/organisms/editor/project-panel.tsx`, `app/api/drafts/route.ts`, `README.md`.

## 2026-12-17 — Make the project from a draft

**Make the project** in the form (once nothing is left to do) turns the
draft into a project in the POC site's format (contract v1), all from the
template:
- project, branding and settings fields go where their `target` says; every
  level's choice / number fields become the category and value definitions;
- an item whose files include its view (a file used as `scene-image`,
  `scene-video` or `orbit-video`) is a scene, under the nearest scene above;
  each item is an entity, and an outline or marker on the scene above with
  its data, its `entity` and a link to its scene. Outlines aren't traced
  yet: they start as small labelled squares in a row at the top left;
- scenes colour by the first coloured choice and filter on the data;
- shared media become `resources` / `use`; a rule naming one building's
  media goes onto that building with the project's rules beside it, so every
  unit gets what the form showed (tested); a unit's card lists the slots
  that resolve for it;
- the gallery and brochure go to the project.

The draft's files are copied into the project's own folder
(`public/projects/<slug>/`, same layout); the file is checked by the
contract, then written to `data/projects/<slug>/project.json`. A slug whose
file or folder exists gets -2, -3…, so nothing is overwritten; a failure
removes what was half-made. The draft is marked as made (its uploads stay
until it is deleted); the form lists what's left to do in the editor (trace,
set up an orbit…) and offers **Open in the editor**, which files the open
project away as switching does. Refused with the reasons when the project
would have several starting views or none.

Files: `lib/project-init.ts`, `lib/store/project-create.ts`,
`app/api/drafts/[id]/create/route.ts`,
`components/organisms/new-project/make-project.tsx` (new); `lib/draft.ts`,
`components/organisms/new-project/project-form.tsx`,
`app/documentation/page.tsx`, `README.md`, `CLAUDE.md`.

## 2026-12-17 — New project form: spreadsheet import and shared media

**From a spreadsheet** in the form's hierarchy: a blank sheet to download
(a column per level, then per field; a field named like its level becomes
"Floor number"), and an import of the filled .xlsx / .csv. Rows are placed by
their level columns: an item with the same name in the same place is
updated, otherwise added with the usual stable id; choices match by label or
value, numbers accept "1,250"; only filled cells change anything. The form
shows what will be added / updated and each problem (row and cell) before
**Apply**, which runs against the draft as it is then. The server only reads
the file (`lib/sheet.ts`); matching is `lib/draft-import.ts`.

**Shared media**: per kind the template declares (unit plan, photos, VR
tour), items made once with a name, what they belong to (the project or a
building…) and their files, given by rules: every unit, or units where a
choice matches. An item's card can pick another (a building's choice goes to
all its units); it shows what the rules give it. Stored as the contract's own
`resources` / `use` and resolved with its `pickResource`, so the form shows
what the viewer will. Checks: every unit has its required media, no ties
between rules, no media of the wrong kind or from another building, none
without files; the per-kind line shows how many units are covered.

Also: an upload first saves pending changes (an item added a moment ago
exists on the server); the form tracks its latest draft in a ref, so that
save can't miss a change; labels in sentences keep capitals ("enter VR") and
counts are plural.

Files: `lib/draft-import.ts`, `app/api/drafts/[id]/sheet/route.ts`,
`components/organisms/new-project/{shared-media,sheet-import}.tsx` (new);
`lib/draft.ts`, `app/api/drafts/[id]/files/route.ts`,
`components/organisms/new-project/{project-form,hierarchy-editor,file-slot}.tsx`,
`app/documentation/page.tsx`, `README.md`, `CLAUDE.md`.

## 2026-12-17 — New project form, saved as a draft

A template's page now has **Start filling it in**: it makes a draft and opens
`/editor/drafts/<id>`, a form generated from the template. Project fields by
section, branding and settings (every field kind: text, long text, link,
email, phone, colour, number, choice, several choices, label · value rows,
JSON, yes / no); the project's files; then the hierarchy: add the template's
levels (several at once; optional levels can be skipped), each item with its
name, its level's data and its files. Item ids are made once from the first
name under the parent's id (`building-a-floor-3`) and don't change on rename,
since outlines and client data join on them.

Uploads go to `public/drafts/<draft>/` and are checked against the
template's rules (format read from the file's bytes, size, minimum pixels,
aspect) in the browser and on the server; a reusable file can be picked for
several items. Every change is saved shortly after (`data/drafts/<id>.json`);
a save from an older copy (a second tab) is refused instead of overwriting.
The side list shows what is still missing (`checkDraft`, the check creation
will use). Drafts are listed on the New project screen with a two-click
delete (draft and its files). All dev only; drafts and their uploads are
git-ignored. Creating the project from a draft is the next step.

Files: `lib/draft.ts`, `lib/store/draft-store.ts`, `app/api/drafts/route.ts`,
`app/api/drafts/[id]/route.ts`, `app/api/drafts/[id]/files/route.ts`,
`app/editor/drafts/[id]/page.tsx`,
`components/organisms/new-project/{project-form,field-input,file-slot,hierarchy-editor,draft-actions,draft-list}.tsx` (new);
`app/editor/new/page.tsx`, `app/editor/new/[template]/page.tsx`,
`components/templates/new-project-shell.tsx`, `.gitignore`, `next.config.ts`,
`app/documentation/page.tsx`, `README.md`, `CLAUDE.md`.

## 2026-12-17 — New project screen: pick a template

`/editor/new` (also **Projects ▾ → New project from a template…**, which saves
unsaved changes first, as switching projects does) shows one card per
registered template from the registry: cover picture, name, version,
description, hierarchy and features, all from its manifest; draft templates
aren't offered. A separate "Create new template" card leads to
`/editor/templates/new`, which explains how a template is registered today
(the wizard comes later). A template's card opens `/editor/new/<template>`:
everything a project on it needs, by section (project information, contact,
sales, branding), its hierarchy with each level's data (choices with their
colours, units, limits), the files to provide with their rules (formats,
size, minimum pixels, aspect, several files, reusable) and the kinds of shared
media; the list to send a client. The form to fill it in is the next step.

The registry loader moved to `lib/templates/registry.ts` (server), shared by
`/api/templates` and the new pages. In the templates, the client-file entries
split per slot now each have their own description (and the photo minimum is
1920 px, as its description says).

Files: `app/editor/new/page.tsx`, `app/editor/new/[template]/page.tsx`,
`app/editor/templates/new/page.tsx`, `components/templates/new-project-shell.tsx`,
`components/organisms/new-project/{template-card,new-template-card,template-requirements}.tsx`,
`lib/templates/registry.ts` (new), `app/api/templates/route.ts`,
`components/organisms/editor/project-switcher.tsx`, `templates/{floors-first,orbit-tower}/template.json`,
`next.config.ts`, `app/documentation/page.tsx`, `README.md`, `CLAUDE.md`.

## 2026-12-17 — Delete projects saved as files; POC imports bring every file

**Projects ▾** (Project tab → Switch or import project) shows the bin on
hover in the files editor too, not only in the browser one: after a
confirmation it deletes a waiting project's file or folder in `data/projects/`
(new `POST /api/projects { action: "delete", name }`, dev only). The open
project can't be deleted, nor anything outside `data/projects/`; its images
and videos stay in `public/` (other projects may use them).

`npm run import-poc` copies every file a POC project uses (card photos,
galleries, unit plans, VR tours, brochures, any root-relative file path and
its assets), not only those the editor draws on, so an imported project is
complete here and the POC site's `npm run project:pull` gets all of it back.
The four imported POCs were re-imported (files unchanged, 157 more media
files, `public/projects/` now 267 MB, none over 40 MB). Two files the POC
projects name are missing in the POC repo too: `/projects/uae/plans/villa-layout-6bed.webp`
and `/projects/maserati-island/videos/island-film.mp4`.

Files: `app/api/projects/route.ts`, `components/organisms/editor/project-switcher.tsx`,
`scripts/import-poc.mts`, `public/projects/`, `README.md`.

## 2026-12-17 — Templates belong to the editor; template format 1.1

Templates (`templates/<id>/template.json`) are now this repo's own: the POC
site only reads the project contract and renders the project configured
here. Their schema and checks moved to `lib/templates/manifest.ts` (from the
POC repo's `contract/template.ts`, which is gone, as are its `templates/` and
template checks); `npm run contract:sync` copies only `contract/` again.

Format 1.1, for creating projects from a template: project, branding and
settings fields, each with a `target` (where its value goes in the project
file: `about.tagline`, `contact.email`, `theme.brand`, `paymentPlans`…) and
more kinds (text, long text, URL, email, phone, colour, number, select,
multi-select, label · value rows, JSON, yes/no); category options with
colours and value units / prefixes for unit data; upload rules on client files
(largest size, smallest width / height, aspect, several files, reusable, what
the file becomes: a scene image, video, orbit video, the gallery, the
brochure or shared media of a kind); the kinds of shared media and the levels
they may belong to; `status` (draft / registered), `cover`, `example`. The
checks reject a project field without a target, a choice without options,
non-unit-data at a level, a file making an undeclared kind of media and a
media kind scoped to an unknown level. A 1.0 manifest stays valid.

The four templates are at 1.1.0, filled from their POCs' own data (options and
colours, units, brand colour, cover picture, upload rules from their specs,
mixed "unit media" split into one file entry per slot). New
`npm run templates:check` checks each template and its example project (the
imported POC): all four pass. Verdes by Haven has no template, as before.

Files: `lib/templates/manifest.ts` (new), `scripts/templates-check.mts` (new),
`templates/*/template.json`, `templates/README.md`, `scripts/contract-sync.mjs`,
`contract/` (synced: `template.ts`, `template.schema.json` gone),
`lib/template-data.ts`, `lib/use-templates.ts`, `app/api/templates/route.ts`,
`components/organisms/editor/{template-section,unit-data}.tsx`, `package.json`,
`app/documentation/page.tsx`, `README.md`, `CLAUDE.md`.

## 2026-12-17 — Template panels: pick a POC project's template, edit unit data by it

The POC repo's templates are copied into `templates/` by `npm run contract:sync`
(with the contract) and served by the new read-only `GET /api/templates`.
For a project in the POC site's format, the Project tab gets **Template** (pick
the one it's built on, each shown with how well it fits; its levels, data and
media; written into the file as `template`), **Files to ask the client for**
and **Checks**: the contract and template checks on the file as Save would
write it (the stored file plus unsaved edits), problems linked to their
outlines, and required data missing per level. The Inspector gets a
**… data** section for an outline: its level's fields as the template
defines them (category options from the project, limits checked, values an
entity gives shown as inherited) and its shared media slots (what each gets
and from where, with an override). Everything comes from the manifest; no
template is named in code.

The adapter now carries a contract project's unit data (`shape.data`) and
template, entities and shared media (`project.contract`) and writes back only
what changed; the colour category stays the shape's `category` alone, and the
category / value definitions are read-only, so a second save from the same tab
can't undo the first. Also merged `development` (turning buildings): their
frame-by-frame outlines (`keys`) are kept in a POC file's `editor` field, and
a turning scene without a measured building now shows. Checked: all four POC
projects and the v1 example still save unchanged; edits to a colour category,
another category and a value write only those; saving twice keeps both;
slot overrides resolve and clear; in the browser, Coral Bay fits "Floors
first" with no problems, and clearing a unit's area shows in Checks and saves
as exactly that change.

Files: `templates/` (copied), `scripts/contract-sync.mjs`, `app/api/templates/route.ts`,
`lib/template-data.ts`, `lib/use-templates.ts`,
`components/organisms/editor/template-section.tsx`, `components/organisms/editor/unit-data.tsx` (new),
`lib/contract-adapter.ts`, `lib/types.ts` (`Shape.data`, `Project.contract`),
`components/organisms/editor/project-panel.tsx`, `components/organisms/editor/shape-panel.tsx`,
`components/templates/editor/editor.tsx`, `next.config.ts`, `README.md`, `CLAUDE.md`.

## 2026-12-17 — Preview a project in the POC site's viewer

`GET /api/projects/<id>` serves one stored project (`current` = the open one);
with `?format=contract` in the POC site's format: a POC project exactly as
stored, an editor project converted for viewing (`toPreviewContract`: its
categories become a colour category, pin categories marker categories, hidden
shapes left out). The POC site's new dev-only `/preview/<id>` reads it, so a
save here shows there on reload. Checked: the four imported POC projects come
back byte for byte, five of the six editor projects convert into valid
contract files (the sixth is the hand-made Maserati copy's 2-point outline).

Files: `app/api/projects/[id]/route.ts` (new), `lib/contract-adapter.ts`
(`toPreviewContract`), `lib/store/file-store.ts` (`raw`), `next.config.ts`,
`app/documentation/page.tsx`, `README.md`, `CLAUDE.md`.

## 2026-12-17 — The four POC projects, imported next to the hand-made copies

UAE, Coral Bay Residences, Lumen Ridge and Maserati Island from the POC repo
(`interactive-map-poc/data/pocs/<slug>/project.json`, branch `contract-v1`),
imported with `npm run import-poc` as `data/projects/poc-<slug>/project.json`,
byte for byte the POC's files, with the images and videos the editor draws on
in `public/projects/<slug>/` (165 MB, mostly Lumen Ridge's façade clips and
Maserati's orbit video; same paths as on the POC site). Open them from
Projects ▾. The hand-made copies (`data/project.json`, `data/projects/*.json`)
stay for now and are removed once work on them is finished; their titles are
the same, so the hosted editor's one-time copy of the site's projects (which
skips titles a browser already has) offers whichever it finds first.

Files: `data/projects/poc-{uae,coral-bay,lumen-ridge,maserati-island}/project.json`,
`public/projects/`.

## 2026-12-17 — The editor opens and saves POC projects in their own format

The POC site's format is now a versioned **project contract**, owned by the POC
repo. A copy lives in `contract/` (`npm run contract:sync` copies it,
`-- --check` compares; never edited here), and `zod` is a direct dependency.
`lib/contract-adapter.ts` converts both ways: the editor sees a contract
project as scenes and shapes, and on Save only what was edited is written
back, by scene and shape id, so everything the editor doesn't show (unit data,
cards, media, filters, films…) stays as it was. Editor-only data (reference
images, styles, lines, shape colours, its own categories) goes into the
contract's `editor` field. Checked on the four POC projects (open and save
unchanged: byte for byte the same file) and on the six editor projects (to the
contract and back: identical).

The file store reads and writes either format, keeping a contract file's own
indentation, and switching projects copies files as they are. `getProject()`
goes through it, so the site's pages work with a POC project open too.
`npm run import-poc -- <POC project.json>` checks a POC project against the
contract, writes it unchanged to `data/projects/<name>/project.json` and copies
the images and videos the editor draws on. The generators' command-line mode
refuses a contract-format open project instead of failing or overwriting it.

Files: `contract/` (copied), `scripts/contract-sync.mjs`, `scripts/import-poc.mts`,
`lib/contract-adapter.ts` (new), `lib/store/file-store.ts`,
`lib/store/project-store.ts`, `lib/project.ts`, `app/api/projects/route.ts`,
`scripts/{plots,areas,lines,amenities}-from-reference.mjs`, `package.json`,
`tsconfig.json` (`allowImportingTsExtensions`), `README.md`, `CLAUDE.md`.

## 2026-12-17 — Save is refused when the project changed since the tab opened it

An editor tab that was opened before the project changed (another tab saved, a
script rewrote `data/project.json`, or the project was switched) used to write
its old copy back on Save, losing the newer data. Now every read of the open
project comes with a version (a hash of the file) and Save sends the version
the tab started from (`If-Match`); if the file has changed, the save is refused
with a message to download your version and reload, and nothing is written.
Saves without a version (scripts, curl) still work as before.

Projects are now read and written through one interface, `ProjectStore`, with
a file implementation (`FileStore`) used by `/api/project` and
`/api/projects`, so a backend can replace it later without touching the
editor. A project filed away by *Projects ▾* now gets its own folder,
`data/projects/<name>/project.json` (room for its assets later); the existing
`data/projects/<name>.json` files keep working and are saved where they are.
Files are written to a temp file and renamed, so a reader never sees half a
file.

Files: `lib/store/project-store.ts`, `lib/store/file-store.ts` (new),
`app/api/project/route.ts`, `app/api/projects/route.ts`, `app/editor/page.tsx`,
`components/templates/editor/files-editor.tsx`,
`components/templates/editor/editor.tsx` (Save), `next.config.ts` (folder
projects ship with `/api/projects`), `app/documentation/page.tsx`, `CLAUDE.md`.
## 2026-12-17 — Maserati Island is the open project

Opened Maserati Island in the editor, so it is now `data/project.json` (what the
viewer shows) and UAE waits in `data/projects/`. Includes the units drawn frame
by frame on the turning Mistral scene (`mistral-2`, A-001–A-008).

Files: `data/project.json`, `data/projects/maserati-island.json` → `data/projects/uae.json`.

## 2026-12-17 — Draw floors and units on a turning building in the editor

A scene can be made a turning building from a video (drone orbit, 360° render
of a villa / block): *Add scene (turning video)* or *Scene → Turning building*.
The video's first frame becomes the scene image; the number of steps comes from
its length and can be changed. Before, orbit scenes only worked with a building
measured outside the editor (`orbit.tower` + unit `slot`s), and could not be
made or drawn on here.

Shapes on a turning scene are now drawn frame by frame: drawing, dragging or
nudging an outline saves it as that frame's (`shape.keys`); frames in between
move smoothly from one drawn outline to the next; *Hide from here* / *Show from
here* hide a unit where it turns out of view; a shape shows from its first
drawn frame on (not before, so per-frame outlines don't pile up on frame 1).
Several shapes drawn for one unit, each on its own stretch of frames, can be
merged with *Combine into one turning shape* (multi-selection in the
Inspector): one ID, the same look on every frame (`combineTurning`). The Inspector shows the frame's
state and the drawn frames, and the turn bar ticks them. The viewer draws them
the same way. `orbit.tower` is now optional; measured units still work.

Files: `lib/types.ts` (`Shape.keys`, `ShapeKey`, optional `Orbit.tower`),
`lib/orbit-shapes.ts`, `lib/scene-image.ts` (`uploadOrbitVideo`),
`components/organisms/editor/orbit-field.tsx`, `orbit-keys.tsx` (new),
`shape-panel.tsx`, `project-panel.tsx`, `components/molecules/orbit-turn.tsx`,
`components/templates/editor/editor.tsx`, `README.md`.

## 2026-12-16 — Hosted editor: switching projects no longer loses the site's project

On a first visit the hosted editor showed the site's own project (UAE) without
storing it in the browser. Opening another project from the list only saved the
open one if it had unsaved changes, so UAE disappeared and Al Metlaa took its
place; it looked as if UAE had been renamed. Now the site's project is stored
on the first visit, and the one-time copy of the site's projects includes it.
That copy runs once more in browsers that already had it, which brings UAE back
where it was lost; titles a browser already has are skipped.

Files: `lib/browser-store.ts`, `components/templates/editor/browser-editor.tsx`.

## 2026-12-16 — Hosted editor starts with all the site's projects; "Back to editor" on the live site

The hosted editor keeps projects in the browser, and each web address has its
own storage, so on the new Vercel address it only offered the open project
(UAE). Now, the first time a browser opens it, the site's other projects
(`data/projects/`) are copied into that browser's project list (once; titles it
already has are skipped). `GET /api/projects?name=` serves one of them
read-only, and the files ship with that route on Vercel.

The scene pages showed "Back to editor" only under `npm run dev`; the hosted
editor exists too, so they now always show it.

Files: `app/api/projects/route.ts`, `next.config.ts`, `lib/browser-store.ts`,
`components/templates/editor/browser-editor.tsx`, `app/scene/[id]/page.tsx`,
`components/organisms/viewer/interactive-map.tsx`, `CLAUDE.md`.

## 2026-12-16 — Tell Vercel this is a Next.js app

The Vercel project was created from `main` while it held only a README, so its
Framework Preset was "Other" and every deployment served NOT_FOUND. `vercel.json`
now sets `"framework": "nextjs"`, which overrides that setting for every
deployment.

Files: `vercel.json`.

## 2026-12-16 — Deploy from the `development` branch

The site is deployed on Vercel from `development` (its production branch), not
`main`. `development` now carries all the work that was on `dev`.

Files: `HISTORY.md`.

## 2026-12-16 — UAE is the open project

Opened UAE in the editor, so it is now `data/project.json` (what the viewer
shows) and Al Metlaa waits in `data/projects/`. Neither project's content changed.

Files: `data/project.json`, `data/projects/uae.json` → `data/projects/al-metlaa.json`.

## 2026-12-16 — Replace the projects with the ones built in the hosted editor

Removed every project in the repo (Almetlaa, Azure Marina Residences, Azure
Marina editor build, New project), their plot details and the scene images only
they used. In their place are the six projects built in the hosted editor
(dev preview on Vercel), copied out of that browser's storage: Al Metlaa (now
the open project, `data/project.json`), Coral Bay Residences, Lumen Ridge,
Maserati Island, UAE and Verdes by Haven (`data/projects/`). Their images and
videos, stored in the browser as `local:` references, are now files in
`public/scenes/<project>/` and the projects point at those paths. Their plot
details stay inside each project (`details`), as the hosted editor saved them.
`public/media/` stays: `scripts/build-azure-marina.mjs` and
`scripts/fetch-assets.mjs` still use it.

Files: `data/project.json`, `data/projects/*`, `data/plot-details/*` (removed),
`public/scenes/*`.

## 2026-12-15 — Orbit scenes: turn a building by dragging

A scene can now be a drone orbit round a building (`scene.orbit`): visitors drag
to turn it through the video's frames, and units with a `slot` (a floor between
two angles round the building, or across a boxy building's faces) are placed on
the building in every frame, those facing away hidden. Same format as the POC
site's orbit scenes; the building model (`lib/orbit.mjs`) is copied from there.
In the editor, an orbit scene shows its settings in place of *Video*, and a
slotted unit's panel says where it sits on the building. The hosted editor
stores the orbit video in the browser like other files.

Files: `lib/types.ts` (`Shape.slot`, `Scene.orbit`), `lib/orbit.mjs`,
`lib/orbit-shapes.ts`, `lib/use-orbit-drag.ts`, `lib/browser-store.ts`,
`components/molecules/orbit-turn.tsx`, `orbit-video.tsx`,
`components/organisms/editor/orbit-field.tsx`, `canvas.tsx`, `project-panel.tsx`,
`shape-panel.tsx`, `viewer/scene-viewer.tsx`, `templates/editor/editor.tsx`.

## 2026-12-11 — Scenes can play a looping video

A scene can now have an optional `video` (MP4 / WebM): it plays muted, on a loop,
over the scene image in the editor canvas and in the viewer / preview, with the
areas drawn on top. Made for façade clips from a fixed camera (the POC site's
Lumen Ridge towers), where the image is the clip's first frame and the areas
are traced on it. *Scene settings → Video* adds, replaces or removes it; the
hosted editor stores it in the browser like images, and backups include it.

Files: `lib/types.ts` (`Scene.video`), `lib/browser-store.ts` (videos counted
with a project's stored files), `lib/scene-image.ts` (`uploadVideo`),
`app/api/upload/route.ts` (accepts .mp4 / .webm), `components/atoms/scene-video.tsx`,
`components/organisms/editor/scene-video-field.tsx`, `project-panel.tsx`,
`canvas.tsx`, `viewer/scene-viewer.tsx`, README.

## 2026-12-04 — Azure Marina: real photos for the master plan and towers

The master plan and the four tower scenes were drawn illustrations; they now use
real, free-licensed photos from Wikimedia Commons. `fetch-assets.mjs` can pin an
exact `File:` title; the build script places the 4 building outlines on the Dubai
Marina skyline and 8 floor bands per tower photo (slanted to follow each building).
Old drawn master plan / tower images and the master plan trace image were removed.
Floor plans and layouts stay drawn (no usable free real ones exist). Pin spots
are indicative. Credits are in `licenses/asset-sources.csv`.

Also removed committed scene images no project references (cluster1, al-metlaa, icons, screenshots, 2048 / dubai / Unsplash pictures) and the unused hero / aerial / interior photos (and their fetch entries and credits).

Files: `scripts/fetch-assets.mjs`, `scripts/build-azure-marina.mjs`,
`docs/azure-marina.md`, `licenses/asset-sources.csv`, `public/media/masterplan/`,
`public/media/buildings/`, `data/projects/azure-marina-residences.json`.

## 2026-12-04 — "Azure Marina (editor build)": a project made in the editor, tested with Playwright
Built through the editor UI itself (Playwright-driven, not generated): new project,
all 37 scenes added from images (master plan, 4 tower elevations, 32 floor plans),
12 categories with colours / built-in icons, 4 tower polygons (3 drawn, 1 wand),
5 amenity pins, a promenade line, 4 × 8 floor bands, 192 unit polygons, 36 scene links,
then `data/azure-marina-units.xlsx` uploaded in *Plot details* (plots matched by
label and renamed to hotspot IDs `A-03-01…06`, status categories added, 192 rows
saved; 192 units match). It is now the open project; the full 37-scene generated project is filed
as `data/projects/azure-marina-residences.json` (open it from Project → Switch).
Files: `data/project.json`, `data/plot-details/azure-marina-editor-build.json`,
`public/scenes/eb-*.webp`. No source code changed.

## 2026-12-04 — Azure Marina Residences demo project (assets, data, Excel)
A complete, fictional property explorer built from the ICTReD-style brief:
master plan → 4 towers → 8 floors each (32 floor plans) → 6 units per floor
(192 units, 12 layout types). Original artwork is drawn by
`scripts/build-azure-marina.mjs` (SVG → sharp) from one geometry model, so
images, shapes and records agree; it also writes the project JSON, the unit
details JSON (keyed by hotspot ID, e.g. `A-03-05`) and `data/azure-marina-units.xlsx`.
`scripts/fetch-assets.mjs` downloads 11 free-licensed photos from Wikimedia
Commons (no API key) into `public/media/` and records creator / source / licence
in `licenses/asset-sources.csv`. The plot-details Excel upload now accepts
apartment typologies (Studio … Penthouse) besides villas. Docs:
`docs/azure-marina.md`. `exceljs` added as a dev dependency (generator only).
Files: `scripts/build-azure-marina.mjs`, `scripts/fetch-assets.mjs`,
`lib/plot-details.ts`, `data/**`, `public/media/**`, `licenses/`, `package.json`.

## 2026-12-04 — Shape labels no longer squeezed to one letter
Labels on the editor canvas were boxed to their shape, but the max width was
`w * k` percent of an already shape-sized box, so they collapsed to a sliver
showing only the first letter ("N"). The max width is now the shape's width
(`k * 100%` before the zoom cancel), so the ID shows in full and only ellipsizes
when it truly doesn't fit. Files: `components/organisms/editor/canvas.tsx`.

## 2026-12-04 — Dropdowns open next to their field
The browser's native `<select>` popup could open far from the field (bottom
right of the window, oversized). Replaced all seven with a new `Select`
molecule: a button that opens a listbox positioned under the field (flips above
near the bottom edge), with a tick on the current value and arrow / Home / End /
Enter / Escape keys. Files: `components/molecules/select.tsx` (new),
`shape-panel.tsx`, `tool-panels.tsx`, `plot-look.tsx`, `project-panel.tsx`,
`templates/editor/editor.tsx`.

## 2026-12-04 — Canvas labels stay inside their shapes
Shape labels (Labels switch / Number tool) were fixed-size pills centred on the
shape, so on small or closely packed plots they ran into each other. Each label
now sits in a box matching its shape's bounds and ellipsizes when the shape is
narrower than the text; zooming in reveals the full ID. Files: `components/organisms/editor/canvas.tsx`.

## 2026-12-04 — Top bar extracted into its own organism
The editor's top bar (brand, panel toggles, project / scene name and saved
chip, Labels switch, Align SVG, Facilities, undo / redo, JSON menu, preview,
save) moved out of `editor.tsx` into `components/organisms/editor/top-bar.tsx`.
It owns its hidden SVG file input and a small `PanelToggle`; the editor passes
state and callbacks, and the JSON menu's 17 handlers travel as one `jsonMenu`
object (`ComponentProps<typeof JsonMenu>`) instead of 17 props. `editor.tsx`
1,281 → 1,203 lines. Behaviour unchanged: the 43-step Playwright run and the
axe scan pass as before.
Files: `components/organisms/editor/top-bar.tsx` (new),
`components/templates/editor/editor.tsx`.

## 2026-12-04 — Playwright testing fixes + atomic-design folder structure
**Testing.** Drove the editor, viewer and docs in real Chromium with Playwright
(43 steps: load, scenes, tabs, sections, dialogs + focus trap, drawing, inspector,
tools, JSON, save / reload, missing-image error, responsive widths, viewer) and
scanned every page with axe. Fixed what it found: selected-row text below WCAG AA
contrast (now `text-action-focus`); the docs page (version pill and code-label
contrast, no `<h1>`, scrollable code blocks not keyboard-focusable); the
"Getting started" hint outside any landmark; field hints inside the `<label>`
(accessible name read "ID Unique in the scene…" — now `aria-describedby`);
preview button `aria-label` not matching its visible text; the inspector title
("4 Pt") and its Outline row; **narrow windows** (side panels now start closed
below 1100 / 800 px, the top bar compacts, so the canvas stays usable); `/preview`
loading and empty states now in a `<main>`.
**Structure.** `components/` is now atomic design — `atoms/` (styles, spinner,
skeleton, badge, kbd, hint, close-button, switch, pin-icon, copy-button),
`molecules/` (field, section, empty-state, panel-tabs, tooltip, toast, notice,
step, check-row, file-picker, slider, block, panel-header, error-state,
busy-note, doc-blocks), `organisms/` (`editor/`, `viewer/`, `common/` with modal
and dialog-shell), `templates/` (editor + wrappers, docs-shell, editor-skeleton).
Mixed files were split (feedback, fields, dialog, tool-ui, section); `uploadImage`
/ `slugify` moved to `lib/scene-image.ts`, `use-history` to `lib/`. All imports
rewritten (the embed paths are now `@/components/organisms/viewer/…`). ESLint
`no-restricted-imports` enforces the layering (a layer imports only from below).
Reuse: one `CloseButton`, `Kbd`, `Switch`, `Badge`, `Toast`, `BusyNote` instead of
copies; `FloatingTools` pulled out of the 1,250-line editor; link styles use the
`LINK` constants. CLAUDE.md, README and the docs page describe the new layout.

## 2026-12-04 — Consistency pass over every screen
Audited all editor panels, dialogs, popovers and the viewer / docs / examples
and brought them onto the same recipes. New shared pieces: `LINK`, `LINK_MUTED`
and `HINT` (components/ui.ts); `tool-ui.tsx` (`PanelHeader`, `Block`, `Hint`,
`Slider`, floating `PANEL`); `CheckRow` now also does radios and tints the
chosen one. Redone with them: the Wand, Auto-detect, Number and Generate panels
(icon header, numbered / lettered blocks, option rows instead of bare radios and
checkboxes, a labelled-slider grid), the Place-the-reference panel, Edit JSON
(now a `DialogShell` dialog inside `Modal`, so it traps focus and closes on
Escape), the icon picker popover and the JSON menu. Swept the whole app:
`border-black/…` → hairline tokens, text-[13px] → text-xs in the editor, every
underlined text button → one blue "link" style. Viewer details card: icon close
button, blue primary / outlined secondary buttons, tuned legend and tooltip.
Files: `components/ui.ts`, `components/editor/{tool-ui,dialog,tool-panels,
reference-panel,json-editor,icon-picker,editor,shape-panel,project-panel,canvas,
reference-pane}.tsx`, `components/viewer/{details-card,scene-viewer}.tsx`.

## 2026-12-04 — Import, plot details and scene facilities dialogs redesigned
The three GIS / plot dialogs were long unstructured forms with native file
inputs. They now share one system (`components/editor/dialog.tsx`):
`DialogShell` (icon + title + one-line context, scrolling body, footer with
status and buttons, a sliding progress bar while working; Escape / backdrop /
✕ close it except mid-import), `FilePicker` (drop-zone cards: dashed when empty,
green with file name and size once filled, red with the reason when wrong;
click, keyboard or drop), `Notice` (error / success / warning / info),
`Step` (numbered groups) and `CheckRow`. Import: name + 2×2 grid of files +
"carry over plots" + "N of 4 files added" counter. Plot details: three numbered
steps, a "What we found" panel with coloured counts, collapsible error list,
the row count on the save button. Same logic and API calls as before.
Files: `components/editor/dialog.tsx` (new), `import-facilities.tsx`,
`plot-details.tsx`, `scene-facilities.tsx`, `app/globals.css`.

## 2026-12-04 — Project tab cleaned up
The Project tab still had the old layout: Plot look ran flush against the panel
edge in its old styling, and the project switcher was a cramped card inside the
panel. Now: Project (title, start scene), Plot look (collapsed, with a proper
segmented control), Categories, and "Switch or import project" (collapsed) as
sections. The switcher is a list with an Open link and a hover-only delete
button per project, an inline "New project name + Create" row, and an "Import
from GIS files" button. Start scene is disabled with a hint when there are no
scenes; dropdown text no longer runs into its arrow.
Files: `components/editor/project-switcher.tsx`, `plot-look.tsx`,
`project-panel.tsx`, `app/globals.css`.

## 2026-12-04 — Editor redesign: blue accent, scene thumbnails, grouped sections
The black-only look read as harsh and flat, so the editor now follows how
Figma's own editor is organised (researched; Figma's UI3 write-up and user
feedback argued against floating panels that waste canvas, so panels stay
docked): one blue (#0872c9, white text passes AA) for selection, focus and the
primary action; light-blue selected rows; scene list with thumbnails and shape
counts (list scrolls, capped height); collapsible titled sections (`Section`)
instead of one long form — Scene, Tracing & plot data, Project, Categories on
the left; Identity, Appearance, Link & content, Advanced in the inspector; shape
list with a type icon in the shape's colour; real empty states (`EmptyState`);
top bar with icons (Align SVG, Facilities, Labels) and a Saved / Unsaved chip;
dotted canvas background; lighter tool hint pill; inputs get a soft blue focus
ring.
Files: `components/editor/section.tsx` (new), `project-panel.tsx`,
`shape-panel.tsx`, `editor.tsx`, `canvas.tsx`, `components/ui.ts`,
`app/globals.css`.

## 2026-12-04 — Animations, error handling, loaders and accessibility
Loaders: shared `Spinner` / `Skeleton` / `ErrorState` / `EditorSkeleton`
(`components/feedback.tsx`); the hosted editor shows a skeleton of its frame
while the project opens and a proper error card with Retry if browser storage
fails; Save shows a spinner and "Saving…"; "Add scene" shows a spinner while
uploading; the viewer's image fades in and shows a Retry card if the image
fails (the editor canvas does the same — it used to stay blank on a 404).
Errors: `app/error.tsx` (uses Next 16's `retry` prop) and `app/global-error.tsx`;
Save now also catches network failures and says the changes are still there;
the map client's load error uses the same card.
Motion: toast slides in with an icon and a dismiss button, dialogs pop in
(`DIALOG` + `animate-pop`), skeleton shimmer; every animation is switched off
under `prefers-reduced-motion` (rule now global, not just the editor).
Accessibility: dialogs trap focus, close on Escape and give focus back
(`Modal`); tabs use roving tabindex + arrow/Home/End and are tied to their
panels; `header` / `aside` / canvas `region` landmarks and a "Skip to map
canvas" link; the toast is a live region (assertive for errors); labels for the
search box and colour pickers; `aria-current` on the scene list and
`aria-pressed` on the shapes list; visible focus ring on text fields.
Not added: route-level `loading.tsx` — in headless Chromium it kept the
fallback on screen; the editor page loads local data in milliseconds anyway.
Not done: drawing and moving shapes by keyboard (shapes can still be selected
and edited from the Shapes list).
Files: `components/feedback.tsx` (new), `app/error.tsx`, `app/global-error.tsx`
(new), `components/editor/{modal,tabs,editor,canvas,browser-editor,project-panel,
shape-panel,project-switcher}.tsx`, `components/viewer/{scene-viewer,
interactive-map.client}.tsx`, `components/ui.ts`, `app/globals.css`.

## 2026-12-04 — Editor layout and type tuned to Figma's own UI
The editor looked scattered, so panels now follow Figma's editor conventions:
12px / 11px Inter with medium and semibold weights, label-left / control-right
property rows (`ROW`), flat sections divided by hairlines (`SECTION`,
`SECTION_TITLE`) instead of nested cards, soft-fill 28px inputs that get a 1px
black border on focus, 6px-radius buttons (pills dropped inside the tool),
Figma-style segmented controls (soft track, raised white thumb), text tabs, 28px
list rows with a neutral selected state, a dark floating tool bar with a white
active tool, and a 272px left panel. Single-line `Field`s now put the label on
the left; multi-line ones stay stacked.
Files: `components/ui.ts`, `app/globals.css`, `components/editor/fields.tsx`,
`tabs.tsx`, `editor.tsx`, `project-panel.tsx`, `shape-panel.tsx`.

## 2026-12-04 — Figma look from getdesign.md/figma (replaces the Linear dark theme)
Switched from the Linear dark theme to the Figma design system: white
surfaces, off-white panels (#f7f7f5), black ink, black primary action,
1px #e6e6e6 hairlines, pill buttons, 8px inputs, 12px cards/panels, very light
shadows on floating panels and dialogs. Mostly the tokens in `app/globals.css`
(`color-scheme: light`), plus the recipes in `components/ui.ts`; the white
tints added for dark mode were turned back into black tints. Inter kept in
place of figmaSans. Status colours back to the light-theme values.
Files: `app/globals.css`, `components/ui.ts`, editor / docs / examples
components that carry hover and divider tints.

## 2026-12-04 — Dark theme from getdesign.md/linear.app
Moved the whole app to the Linear design system: near-black canvas (#010102), a
surface ladder (#0f1011 / #141516 / #18191a), 1px hairlines (#23252a), light
text (#f7f8f8 / #d0d6e0 / #8a8f98), lavender accent (#5e6ad2, hover #828fff),
8px buttons/inputs, 12px cards/panels, no drop shadows. Done mostly by
re-pointing the colour tokens in `app/globals.css` (+ `color-scheme: dark`),
then swapping hard-coded light classes (`bg-white` → `bg-surface`,
`bg-black/N` and `border-black/N` → white tints, scrims darker). Fonts stay
Inter (a suggested substitute for Linear's own). Status colours lightened for
contrast on dark.
Files: `app/globals.css`, `components/ui.ts`, editor / docs / examples / viewer
components that used white or black tints (`editor.tsx`, `canvas.tsx`,
`shape-panel.tsx`, `project-panel.tsx`, `tool-panels.tsx`, dialogs, `docs-shell.tsx`, …).

## 2026-12-04 — Restyle: Figma + Linear look
Dropped the Apple-style look (pills, frosted glass, big radii) for a flat
editor look: neutral panels, 1px hairlines, 6–8px radii, solid surfaces, one
blue accent, medium-weight labels. Done in the tokens and shared recipes, then
the remaining hard-coded pills / blurs were swapped. Dark mode not done yet.
Files: `app/globals.css`, `components/ui.ts`, and radius / blur class swaps in
`components/editor/*`, `components/viewer/*`, `components/docs/*`, `app/*`.

## 2026-12-04 — Alignment warning and review mode

- **Alignment warning:** after Auto-align the editor now says when the result can't be trusted — the reference landed mostly outside the image, it was matched by edges only (the pictures didn't correlate), or the similarity is low — and points to matching points. `placementWarning()` in `lib/auto-align.ts`, used by `editor.tsx` (shown as a red message). A good match keeps the normal message.
- **Review mode:** when generated shapes are waiting to be added, the banner has a Review row: "Compare on reference" (switches to the Overlay view) and "Nudge all" arrows that shift every pending shape by 0.1% (Shift = 0.5%) before you add them, to fix small offsets.

## 2026-12-04 — End-to-end test with sample data; bug fixes

- **Sample data:** `data/samples/` (master plan, reference with labelled plots, villa plan, plot-details CSV, generator script, README). Ran the whole flow in the browser editor: add scene → reference → auto-align → generate 12 plots → draw polygon / pin / line → link scenes → categories → plot details import → save → viewer (details card + scene link).
- **Fixed:** "Place the reference first" showed forever when the reference fits exactly on top (default transform) — new `trace.placed` flag (`lib/types.ts`, `editor.tsx`); the "N plots found — Add / Discard" banner rendered as a giant circle in side-by-side mode; dialogs opened from a side panel were trapped under the toolbar (new `modal.tsx` portal for Plot details, Facilities, GIS import); re-picking the same fixed spreadsheet did nothing (file inputs now reset on click); duplicate file name and stale `file:` styles in the file pickers; uploaded images are copied into the browser store so editing the original file can't break them (`lib/browser-store.ts`); tooltips hidden from screen readers; "1 plots" plural.

## 2026-12-04 — Editor UI refresh (Apple-style design language)

- **UI:** one blue accent (`#0066cc`) for every interactive element, parchment /
  white surfaces, near-black ink, hairline borders, no card shadows. Pill
  buttons and segmented controls, rounded inputs with a blue focus ring, frosted
  toolbar, pill toasts / banners, press-scale (0.96) on buttons, slim scrollbars.
  Selection outline on the canvas is now the same blue.
- Tokens live in `app/globals.css` (`@theme`, `.apple-ui`, `.frosted`); class
  recipes in `components/ui.ts` (new `SEGMENTED` / `SEGMENT` / `SEGMENT_ON`).
- Follow-up: tightened spacing (smaller buttons, inputs, panel gaps, dialog padding).
- UX restructure (Figma / Photopea style): vertical icon tool rail beside the canvas (tooltips show name + shortcut; replaces the duplicated tool buttons in the toolbar and sub-bar); top bar shows project / scene; the sub-bar is now a context strip (active tool, hint, area count); the Export group moved into the JSON menu (added "Download paths as JSON"). Files: `editor.tsx`, `tool-panels.tsx`.
- Side panels collapse: toggle buttons in the top bar, shortcuts `[` (project panel) and `]` (shapes panel).
- Redesigned from a Claude Design canvas: floating bottom tool bar (replaces the tool rail), white top bar (project / scene, save status, Labels switch, ghost buttons, icon undo/redo), light canvas, dark tool-hint chip top-left, context strip only in reference mode, scene list active row tinted blue. Files: `editor.tsx`, `canvas.tsx`, `reference-pane.tsx`, `project-panel.tsx`, `ui.ts` (new `GHOST`).
- Tabbed side panels: left = Scenes (list + scene settings) | Project (project, look, categories); right = Inspector | Shapes. Selecting a shape opens the Inspector, deselecting returns to the list. New `components/editor/tabs.tsx`; edits in `project-panel.tsx`, `shape-panel.tsx`.
- Proper icons: added `lucide-react` (pure JS) and replaced the hand-drawn SVGs and text glyphs (✎ ⬇ ⧉ ✕ ▾ ⤢ ↶ ↷ ✓ →, emoji) in the tool bar, top bar, JSON menu, zoom controls, dialogs and panels.
- Colour tokens everywhere: every stray Tailwind palette colour (neutral, sky, red, emerald, amber, violet) in the editor, viewer chrome and docs now uses the design tokens (`ink`, `ink-48`, `parchment`, `tile`, `hairline`, `action`); new status tokens `danger` / `success` / `warning` in `app/globals.css`, used only for errors, success and warnings. The on-image markers on the canvas (amber, fuchsia, lime) stay, because they must stand out against any photo.
- Typography, tooltips and motion: Inter (next/font) with tight tracking, 13px editor base, tabular numbers; new `Tip` tooltip (name + shortcut, hover delay, keyboard focus) on the tool bar, top bar and zoom controls; panels collapse with a width animation; dialogs fade + pop, toasts/banners/tool bar slide in, tab content fades; all motion off for `prefers-reduced-motion`. Files: `layout.tsx`, `globals.css`, `components/editor/tooltip.tsx`, `editor.tsx` and the dialogs/panels.
- Header + QA pass: full-width header with the "Map Editor" name and logo mark; solid dialog panels (`DIALOG` in `ui.ts`) instead of see-through; one 13px text size across editor panels; section headings use the label style; viewer zoom / back controls use icons; copy that mentioned the old `JSON ▾` button updated.
- Second QA pass (reference mode, dialogs, tools): buttons never wrap their label; native file pickers styled as pills; "1 plot" plural fixed; reference panel solid white on a parchment column (was muddy on dark); tool bar centred over the whole canvas area (not one pane); tool hint chip moved above the tool bar (was hidden behind panels), toasts above it; tool panels leave room for the tool bar; reference captions use the dark pill style; sub-bar labels no longer wrap.
- Fixed the hydration warning when moving from `/editor?browser` to `/editor` in one tab: the dev editor now resets the storage mode (`components/editor/files-editor.tsx`, used by `app/editor/page.tsx`). Checked the Wand tool in the dev editor (nothing saved).
- **Files:** `app/globals.css`, `components/ui.ts`, `components/editor/*.tsx`.

## 2026-11-19 — Add the project's data spreadsheet for reference

- **Data:** `data/new-project-data.xlsx` added, copied from
  `interactive-al-metlaa-poc/data/`, so the team can see our data. Sheets:
  Areas (one row per clickable area: status, zone type, typology, area,
  price…), Columns, Options (filter values + colours), Scenes. It is the
  website project's `import-excel` format; nothing in this repo reads it.

## 2026-11-19 — Publish the "New project" map; hosted editor opens with it

- **Data:** `data/project.json` is now the "New project" map (12 scenes,
  categories incl. status categories, 2 297 plot details), imported from a
  hosted-editor backup and edited in the editor.
- **Images:** the backup's browser-stored images (`local:…` links, which only
  work in the browser that made them) were saved to `public/scenes/`
  (`city*.jpg/webp`, `building1.jpg`, `floorplan1–3.jpg`, `villa1.jpg`,
  `ncr.webp`, `andrew-stutesman-…-1-.jpg`, `india.jpg`) and the project now
  points at `/scenes/<file>`.
- **Hosted editor:** on a browser with nothing saved yet, `/editor` now opens
  the deployed `data/project.json` instead of an empty project
  (`app/editor/page.tsx`, `components/editor/browser-editor.tsx`,
  `lib/browser-store.ts` `openedProject(starter)`). Browsers that already
  have a saved project keep opening theirs.
- **Known issue:** the plot details are keyed `C3-001`-style, but the shapes
  are named `c1-A-001`-style, so no details show on the map yet.
- **Docs:** `CLAUDE.md` — no Claude co-author lines in commits; keep this file.
