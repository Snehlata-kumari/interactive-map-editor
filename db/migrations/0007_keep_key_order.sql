-- jsonb reorders an object's keys, and their order is what visitors see (the
-- groups of pins, the filters). json keeps a document as it was written.
alter table projects alter column data type json using data::json;
alter table drafts alter column data type json using data::json;
alter table project_bases alter column data type json using data::json;
