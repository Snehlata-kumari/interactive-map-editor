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
