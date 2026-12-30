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
