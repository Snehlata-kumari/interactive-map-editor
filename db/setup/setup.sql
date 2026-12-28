-- Map editor: creates every table in an EMPTY database (PostgreSQL 16).
-- Made from db/migrations/0001 to 0010. Tables only: no accounts or projects.
-- Run it once. On a database that already has these tables it stops and changes nothing.

BEGIN;

-- Where the app records what has run, so `npm run db:migrate` doesn't run these again.
CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());

-- ===== 0001_sign_in.sql =====
-- Sign-in: Better Auth's tables (generated for 1.7), plus role / disabled and invitations.
create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null, "role" text not null, "disabled" boolean not null);

create table "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);

create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");

create table invites (email text primary key, role text not null default 'member', invited_by text references "user" (id) on delete set null, created_at timestamptz not null default now());

INSERT INTO schema_migrations (name) VALUES ('0001_sign_in.sql');

-- ===== 0002_rate_limit.sql =====
-- Better Auth's count of sign-in attempts, shared by all server instances.
create table "rateLimit" ("id" text not null primary key, "key" text not null unique, "count" integer not null, "lastRequest" bigint not null);

INSERT INTO schema_migrations (name) VALUES ('0002_rate_limit.sql');

-- ===== 0003_two_step.sql =====
-- Two-step sign-in (Better Auth twoFactor plugin).
alter table "user" add column "twoFactorEnabled" boolean default false;
create table "twoFactor" ("id" text not null primary key, "secret" text not null, "backupCodes" text not null, "userId" text not null references "user" ("id") on delete cascade, "verified" boolean, "failedVerificationCount" integer, "lockedUntil" timestamptz);
create index "twoFactor_secret_idx" on "twoFactor" ("secret");
create index "twoFactor_userId_idx" on "twoFactor" ("userId");

INSERT INTO schema_migrations (name) VALUES ('0003_two_step.sql');

-- ===== 0004_projects.sql =====
-- Server projects, who else may open them, and their uploaded files.
create table projects (
  id text primary key,
  owner_id text not null references "user" (id),
  title text not null,
  data jsonb not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text references "user" (id) on delete set null,
  deleted_at timestamptz
);
create index projects_owner_idx on projects (owner_id);

create table project_members (
  project_id text not null references projects (id) on delete cascade,
  user_id text not null references "user" (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  primary key (project_id, user_id)
);
create index project_members_user_idx on project_members (user_id);

-- Added by email before they have an account; becomes a member when they sign in.
create table project_invites (
  project_id text not null references projects (id) on delete cascade,
  email text not null,
  role text not null check (role in ('editor', 'viewer')),
  primary key (project_id, email)
);

create table assets (
  id text primary key,
  project_id text not null references projects (id) on delete cascade,
  path text not null,
  type text not null,
  bytes bigint not null,
  created_by text references "user" (id) on delete set null,
  created_at timestamptz not null default now()
);
create index assets_project_idx on assets (project_id);

INSERT INTO schema_migrations (name) VALUES ('0004_projects.sql');

-- ===== 0005_drafts.sql =====
-- New projects being filled in from a template on the server, their uploads, and
-- the full template data a made project keeps beside what the editor shows.
create table drafts (
  id text primary key,
  owner_id text not null references "user" (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index drafts_owner_idx on drafts (owner_id);

-- A file is a project's, or a draft's until the project is made from it.
alter table assets alter column project_id drop not null;
alter table assets add column draft_id text references drafts (id) on delete cascade;
alter table assets add constraint assets_one_owner check ((project_id is null) <> (draft_id is null));
create index assets_draft_idx on assets (draft_id);

-- Never changed once written: an import adds another, so undo still finds the old one.
create table project_bases (
  id text primary key,
  project_id text not null references projects (id) on delete cascade,
  data jsonb not null
);
create index project_bases_project_idx on project_bases (project_id);

INSERT INTO schema_migrations (name) VALUES ('0005_drafts.sql');

-- ===== 0006_publish.sql =====
-- View on POC for server projects. The key gives the page its address and is
-- kept when publishing stops, so publishing again brings the same address back.
alter table projects add column publish_key text;
alter table projects add column published_at timestamptz;

INSERT INTO schema_migrations (name) VALUES ('0006_publish.sql');

-- ===== 0007_keep_key_order.sql =====
-- jsonb reorders an object's keys, and their order is what visitors see (the
-- groups of pins, the filters). json keeps a document as it was written.
alter table projects alter column data type json using data::json;
alter table drafts alter column data type json using data::json;
alter table project_bases alter column data type json using data::json;

INSERT INTO schema_migrations (name) VALUES ('0007_keep_key_order.sql');

-- ===== 0008_versions.sql =====
-- Publishing for server projects: each publish is a kept version, the project
-- points at the one visitors get, and a preview link shows the saved draft.
alter table projects add column slug text unique;
alter table projects add column published_version_id text;
alter table projects drop column published_at;

create table project_versions (
  id text primary key,
  project_id text not null references projects (id) on delete cascade,
  number integer not null,
  -- The project in the application's format, as published. json keeps key order.
  document json not null,
  -- The draft's version it was made from, to tell whether there is something new.
  draft_version integer not null,
  note text,
  published_by text references "user" (id) on delete set null,
  published_at timestamptz not null default now(),
  unique (project_id, number)
);

create table preview_links (
  token_hash text primary key,
  project_id text not null references projects (id) on delete cascade,
  expires_at timestamptz not null,
  created_by text references "user" (id) on delete set null
);
create index preview_links_project_idx on preview_links (project_id);

INSERT INTO schema_migrations (name) VALUES ('0008_versions.sql');

-- ===== 0009_unit_data.sql =====
-- Unit data changed without the editor. It is laid over the published project
-- when it is read, so a new price shows without publishing. A null column means
-- "as published".
create table unit_data (
  project_id text not null references projects (id) on delete cascade,
  -- The outline's id, or the client's own reference of the unit (unitRef).
  hotspot_id text not null,
  status text,
  price double precision,
  area double precision,
  extra json,
  source text not null check (source in ('manual', 'sheet', 'api')),
  updated_by text references "user" (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (project_id, hotspot_id)
);
-- Counts changes, so a reader can tell there is something new.
alter table projects add column units_rev integer not null default 0;

INSERT INTO schema_migrations (name) VALUES ('0009_unit_data.sql');

-- ===== 0010_activity_keys_limits.sql =====
-- Who did what, API keys for client systems, and counts for rate limits.
-- No foreign keys: the record of a deleted project or person stays.
create table activity (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id text,
  user_name text not null,
  project_id text,
  project_title text,
  action text not null,
  detail text
);
create index activity_project_idx on activity (project_id, at desc);
create index activity_at_idx on activity (at desc);

-- Only the key's hash is kept, so a key is shown once.
create table api_keys (
  id text primary key,
  project_id text not null references projects (id) on delete cascade,
  name text not null,
  key_hash text not null unique,
  created_by text references "user" (id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index api_keys_project_idx on api_keys (project_id);

create table tool_limits (
  key text primary key,
  count integer not null,
  until timestamptz not null
);

INSERT INTO schema_migrations (name) VALUES ('0010_activity_keys_limits.sql');

COMMIT;
