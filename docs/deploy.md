# Deploying the editor to Vercel

This guide takes the editor from this repo to a working site with accounts,
shared projects and publishing. Follow it in order.

## Status (26 Dec 2026)

### Done

| Item | Note |
|---|---|
| Code: accounts, shared projects, publishing, unit data, activity, API keys, cleanup, rate limits, backups | committed and pushed on `feature/server-projects` |
| Checks and production build | pass (256 tests) |
| Database migrations `0001`–`0010` | applied to the **local** database only |
| Email through Resend | one set-password email received in a real inbox, sent from the local app |
| Local testing | roles and access, projects, publishing, units, GIS import, backup and restore, password rules |

### Pending, in this order

| # | Step | Who | Details |
|---|---|---|---|
| 1 | Merge `feature/server-projects` into `development` with a pull request | developer | `development` is the production branch in Vercel; `main` only has a README and shares no history with it |
| 2 | Choose the Vercel plan | project owner | step 2: the free plan is for non-commercial use |
| 3 | Create the production database | project owner | step 3 |
| 4 | Create or reuse the Vercel project and a **private** Blob store | project owner | step 4. An earlier commit mentions a Blob store, so look in Vercel before creating one |
| 5 | Verify a sending domain in Resend | project owner + whoever runs DNS | step 7 |
| 6 | Set the environment variables | project owner | step 5 |
| 7 | Run the migrations on the production database | developer | step 6 |
| 8 | Deploy and go through the checks | developer | steps 8 and 10 |
| 9 | Connect the POC site | developer | step 9 |

### Needed from the project owner

- A Vercel account (company-owned) with access to the Git repository.
- A Postgres database, for example Neon, with its pooled connection string.
- A Resend account and a domain whose DNS records you can edit.
- The site's address.
- The email addresses of the admins, and the company domain allowed to sign up.
- The POC site's address, if preview links are wanted.
- Optional: a Google OAuth client; a client's units API address and token.

Secrets go into Vercel's settings or `.env.local`, never into Git, chats or tickets.

### Not yet tested

Run step 10 on the first deployment. None of this has run for real:

- Vercel itself, function limits and the daily cleanup job;
- Vercel Blob storage, including backup and restore from it;
- Google sign-in, two-step sign-in and the **People** screen;
- a real client's units API, and **Connect API** on screen in a shared project;
- the invitation and delete-account emails in a real inbox.

## 1. What you will have

| Part | Service | Needed for |
|---|---|---|
| The app | Vercel (Next.js) | everything |
| Database | Postgres, for example [Neon](https://neon.com) | accounts, shared projects |
| File store | Vercel Blob, **private** | project images, publishing, large uploads |
| Email | [Resend](https://resend.com) | creating accounts, resetting passwords, invitations |
| POC site | a second Vercel project | preview links, showing published projects |
| Google sign-in | Google Cloud Console | optional |

Without a database and sign-in settings the site still runs: the viewer works and
`/editor` keeps projects in each visitor's browser, with View on POC, Generate
and the GIS import switched off.

## 2. Before you start

- **Cost.** Vercel Blob and Neon have free plans that are enough to try this out
  ([Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing): 1 GB,
  [Neon](https://neon.com/docs/introduction/plans): 1 GB). Vercel's free Hobby plan is for
  [non-commercial use](https://vercel.com/docs/limits/fair-use-guidelines), so company or
  client work needs Pro. A published project keeps a second copy of its files.
- **Node 22.6 or newer** on the computer that runs the database migrations.
- The code committed and pushed. Vercel deploys what is in Git, not your folder.
- Checks passing:

```bash
npm install
npm run type-check && npm run lint && npm test && npm run check:structure
npm run build
```

### What becomes public

These need **no sign-in** on a deployed site, so put nothing confidential in them:

- everything in `public/`;
- the viewer (`/`, `/scene/<id>`), which shows `data/project.json`;
- every project in `data/projects/` and the open one, through
  `/api/projects/<name>`, `/api/project` and `/api/plot-details`;
- every published shared project, at `/api/projects/<address>`;
- a preview link or a View on POC page, to anyone who has its link;
- this API reference (`/api-docs.html`).

Shared projects are private to their members until someone publishes them.

**Left out of the deployment:** `.vercelignore` keeps the projects in this repo and their
pictures (`data/project.json`, `data/projects/`, `public/projects/`, `public/scenes/` and
the media only they use) off the site. They stay in Git and in `npm run dev`. So on the
deployed site `/` says there are no scenes yet, four template cards have no picture, and
**Bring in earlier work** doesn't list these projects. To show one of them publicly, remove its lines from `.vercelignore`.

## 3. Create the database

1. Create a Postgres database. Use a **separate one for production and for
   preview deployments**.
2. Copy the **pooled** connection string
   (`postgres://user:password@host/database?sslmode=require`).

## 4. Create the Vercel project

1. **Add New → Project**, import the Git repository. The framework is detected as
   Next.js (`vercel.json`); keep the default build settings.
2. **Settings → Environments → Production**: set the branch to `development`.
3. Choose a function region close to the database.
4. **Storage → Blob**: create a **private** store and connect it. This adds
   `BLOB_READ_WRITE_TOKEN`.

To try the Blob store from your computer first, put its `BLOB_READ_WRITE_TOKEN` and
`PUBLISH_TO=blob` in `.env.local`. Without the second, `npm run dev` keeps files on disk.
Pictures already uploaded on disk don't move by themselves.

## 5. Set the environment variables

**Settings → Environment Variables.** Set them for Production, and separately for
Preview if you use it.

| Variable | Required | Value |
|---|---|---|
| `DATABASE_URL` | yes | the pooled connection string |
| `BETTER_AUTH_SECRET` | yes | `openssl rand -base64 32`; different per environment |
| `BETTER_AUTH_URL` | yes | the site's exact address, `https://maps.example.com`, no trailing slash |
| `ADMIN_EMAILS` | yes | your address; comma-separated for more |
| `ALLOWED_EMAILS` | no | who may create an account: addresses or `@company.com` |
| `BLOB_READ_WRITE_TOKEN` | yes | added by connecting the Blob store |
| `RESEND_API_KEY` | yes | from Resend |
| `EMAIL_FROM` | yes | `Map Editor <no-reply@your-domain.com>`, on a domain verified in Resend |
| `POC_URL` | for preview links | the POC site's address |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | see step 7 |
| `CONTENTFUL_SPACE_ID`, `CONTENTFUL_DELIVERY_TOKEN`, `CONTENTFUL_ENVIRONMENT`, `CONTENTFUL_LOCALE` | no | plot details in the viewer |
| `UNITS_API_TOKEN_<HOST>` | no | a client's units API, see `.example.env` |
| `UNITS_API_HOSTS` | for **Update from the client's API** and **Connect API** | the hosts it may call, comma-separated |
| `CRON_SECRET` | yes | `openssl rand -base64 32`; without it the daily cleanup is refused |

Sign-in switches on only when `DATABASE_URL`, `BETTER_AUTH_SECRET` and
`BETTER_AUTH_URL` are all set. Sign-in requests from any other address are
refused, so a preview deployment on a changing URL can't sign people in: give
previews a fixed domain.

Never commit these values or paste them into chats or tickets.

## 6. Create the tables

The database you made in step 3 is empty. One command builds every table, and the
same command applies later changes. Migrations are **not** run by the build: run
it yourself against the target database, before the new code takes traffic:

```bash
export DATABASE_URL='<that environment's connection string>'
npm run db:status    # reads only: which database, what is pending
npm run db:migrate   # applies what is pending
npm run db:status    # should say "Pending: none"
unset DATABASE_URL
```

Check the `Database:` line it prints before migrating. A value given this way takes priority over `.env.local`. The first time it lists
every file as `Applied: 0001_sign_in.sql, …`; after that only new ones, or
`Nothing to apply`. Then `GET /api/health` shows `"pendingMigrations": 0`.

**How it works.** Each change is a SQL file in `db/migrations/`, numbered in order.
The command runs the files that aren't listed in the table `schema_migrations`,
each in its own transaction: a file that fails is rolled back and nothing after it
runs. Two runs at once take turns.

**A database on your own computer** (needs Docker):

```bash
docker run -d --name map-editor-db -e POSTGRES_PASSWORD=<a password> -e POSTGRES_DB=mapeditor \
  -p 127.0.0.1:5434:5432 -v map-editor-db:/var/lib/postgresql/data postgres:16-alpine
# .env.local: DATABASE_URL=postgres://postgres:<a password>@127.0.0.1:5434/mapeditor
npm run db:migrate
```

If you already have a `map-editor-db` container, start it with
`docker start map-editor-db`.

## Changing the database later

1. Add a new file in `db/migrations/` with the next number, such as
   `0011_project_tags.sql`. **Never edit a file that has already run**: it won't
   run again, so databases would differ.
2. Run `npm run db:migrate` on your local database and test.
3. Commit the file with the code that needs it.
4. For preview and then production, with that database's connection string:
   `npm run db:status`, take a copy (a Neon branch, or `npm run backup`),
   `npm run db:migrate`, then deploy.

Prefer changes the running code can live with, such as a new table or a new
optional column, because the old code keeps serving until the deploy finishes.
There is no "undo" migration: to go back, restore the copy.

## 7. Email and Google

**Email.** In Resend, add your domain, create the DNS records it shows, wait until
it is verified, then create an API key. Without email a deployed site can't
create accounts, so nobody can get in.

**Google (optional).** In
[Google Cloud Console](https://console.cloud.google.com/apis/credentials) create
an OAuth client of type *Web application* with the redirect address
`<site>/api/auth/callback/google`.

## 8. Deploy

Deploy from Vercel (or push to the connected branch). Redeploy after changing any
environment variable.

## 9. Connect the POC site (optional)

On the **POC site's** Vercel project set `EDITOR_URL` (this site's address) and
`PREVIEW=1`, then redeploy it. Turn off Vercel Deployment Protection for any
address you share with people outside your Vercel team.

## 10. Check the deployment

| Check | Expected |
|---|---|
| `GET /api/health` | `{"ok":true,"database":"ok","storage":"ok","pendingMigrations":0}` |
| `/sign-up` with an `ADMIN_EMAILS` address | an email arrives; the link sets a password |
| Sign in | lands on **Shared projects** |
| Create a project, add an image, **Save**, reload | the image is still there |
| Upload an image over 4 MB | it uploads (goes straight to Blob) |
| Share with a second address as **Can view** | they can open it and can't save |
| **Publish**, then **Open it there** | the POC page shows the project |
| Save a change without publishing | the published page stays as it was |
| **Restore** an earlier version | the published page shows it |
| **Units**: set a price | the published page shows it without publishing |
| Project list → **Bring in earlier work** → **Copy** | a shared project with its pictures |
| Project list → **More → Duplicate**, then **Activity** | a copy appears; the actions are listed |
| Units → **Add key**, then `GET /api/client/projects/<id>/units` with it | the units; 401 without it |
| Vercel → **Settings → Cron Jobs** → **Run** | 200 with what it removed |
| **Generate from reference** on a real map | areas are returned |
| **Import → Add facilities** (GIS) | facilities land on the image |
| Signed out, open `/projects` | redirected to sign in |
| Google button, if set | signs in and returns |
| **Help → Profile** → two-step sign-in | asks for a code next time |

The API reference is at `<site>/api-docs.html` (locally
`http://localhost:3001/api-docs.html`). Sign in first to try calls; they change
real data.

## Limits

- **Request size:** Vercel takes at most 4.5 MB per request. Larger files go
  straight to Blob, which is why the store is needed.
- **Long runs:** Generate and the GIS import may run up to 300 s
  (`maxDuration`). Check that your Vercel plan allows it. Numbered plots on a big
  map also need memory; if a run is cut off, raise the function memory or run it
  in `npm run dev`.
- **Read-only disk:** a deployed site can't write `data/` or `public/`. To change
  the public viewer, commit `data/project.json` and `public/scenes/`, take them out of
  `.vercelignore` and deploy.
- **Rate limits** per person and hour: Generate 40, GIS import 20, publish 30,
  duplicate 20, reading a client's units API 60. Each API key: 600 calls an hour.
  Over a limit, the answer is 429.

## Cleanup

`vercel.json` runs `/api/cron/cleanup` every day at 03:00 UTC. It deletes projects
that have been in the trash for 30 days (with their files), expired preview
links and sessions, and activity older than a year.

## Backups and restoring (optional)

Your database service's own history (Neon: restore to a point in time) is the
first line. It doesn't cover the files, and it lives in the same account. For a
copy of both:

```bash
DATABASE_URL='<connection string>' BLOB_READ_WRITE_TOKEN='<that store>' npm run backup -- ~/map-backups/2026-12-26
```

Without `BLOB_READ_WRITE_TOKEN` it copies `data/assets` and `data/published`
instead. The folder holds password hashes and two-step secrets: keep it private
and out of Git. Nothing runs it on its own: use it when you want a copy.

**Restore** only into a new, empty database (it refuses one with people or
projects in it):

```bash
DATABASE_URL='<the new database>' npm run db:migrate
DATABASE_URL='<the new database>' BLOB_READ_WRITE_TOKEN='<the store>' npm run restore -- ~/map-backups/2026-12-26
```

Then point the site at it. Everyone signs in again. Run a restore like this once
on a spare database before you need it.

## Updating and rolling back

1. Back up the database (or take a Neon branch).
2. Run `npm run db:migrate` against it.
3. Deploy, then repeat `GET /api/health`.

Vercel can promote an earlier deployment, but migrations only go forward. Older
code may not work with a newer schema: after `0007_keep_key_order.sql`, a build
from before it can't list shared projects. `0008_versions.sql` also needs
this code or newer. Restore the database backup together
with the older code. Never edit a migration that has run; add a new one.

## If something is wrong

| Symptom | Cause and fix |
|---|---|
| `database: "unreachable"` | wrong `DATABASE_URL`, or the database refuses the connection |
| `storage: "unset"` | no Blob store connected; connect it and redeploy |
| `pendingMigrations` above 0 | run step 6 |
| Sign-in answers 403 | `BETTER_AUTH_URL` differs from the address in the browser |
| "Switched off until sign-in is set up" | one of the three sign-in variables is missing |
| No email arrives | domain not verified, or wrong `EMAIL_FROM`; see Resend's logs |
| "Your account isn't allowed" | the account was disabled; an admin enables it in **Help → People** |
| Publishing or preview links answer 503 | the Blob store or `POC_URL` is missing |
| Publishing answers 422 | the project fails the contract's checks; the message names the field |
