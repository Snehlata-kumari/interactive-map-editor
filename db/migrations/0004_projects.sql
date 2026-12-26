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
