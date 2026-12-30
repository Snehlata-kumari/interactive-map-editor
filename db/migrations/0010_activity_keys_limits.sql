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
