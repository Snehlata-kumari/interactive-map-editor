# Database setup (Docker and pgAdmin)

You need Docker Desktop. This gives you an empty database with all the tables.

## 1. Start it

From the repo's root:

```bash
docker compose -f db/setup/docker-compose.yml up -d
```

The first start creates the tables from `setup.sql`.

## 2. Look at it in pgAdmin

Open <http://localhost:5050> (the first start takes about a minute) and sign in with
`dev@example.com` / `localdev`. Then **Add New Server**:

| Tab | Field | Value |
|---|---|---|
| General | Name | `map-editor` |
| Connection | Host name/address | `db` |
| Connection | Port | `5432` |
| Connection | Maintenance database | `mapeditor` |
| Connection | Username | `postgres` |
| Connection | Password | `localdev` |

The tables are under **Databases → mapeditor → Schemas → public → Tables**.

With pgAdmin installed on your computer instead, use host `localhost` and port `5434`.

## 3. Connect the app

Copy `.example.env` to `.env.local` and set:

```
DATABASE_URL=postgres://postgres:localdev@127.0.0.1:5434/mapeditor
BETTER_AUTH_SECRET=<the output of: openssl rand -base64 32>
BETTER_AUTH_URL=http://localhost:3001
ADMIN_EMAILS=<your email address>
```

Then:

```bash
npm install
npm run db:status   # should say "Pending: none"
npm run dev
```

Open <http://localhost:3001/sign-up> with the address from `ADMIN_EMAILS`. The link to set
your password is printed in the terminal (unless `RESEND_API_KEY` is set).

## Running the script by hand

For a database you made some other way: in pgAdmin, select the empty database, open
**Tools → Query Tool**, open `setup.sql` and press **Execute** (F5).

## Later changes

`setup.sql` covers migrations `0001` to `0010`. After pulling newer ones, run
`npm run db:migrate`.

## Port in use, or starting over

- If 5434 or 5050 is taken, set `DB_PORT` or `PGADMIN_PORT` before the start command,
  and use that port above.
- `docker compose -f db/setup/docker-compose.yml down -v` removes the database **and all
  its data**. The next start creates it fresh.
