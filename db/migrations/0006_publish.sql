-- View on POC for server projects. The key gives the page its address and is
-- kept when publishing stops, so publishing again brings the same address back.
alter table projects add column publish_key text;
alter table projects add column published_at timestamptz;
