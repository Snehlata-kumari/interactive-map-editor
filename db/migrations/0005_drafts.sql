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
