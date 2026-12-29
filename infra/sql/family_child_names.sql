-- A child's full names and nickname. Safe to run more than once.
ALTER TABLE family.children ADD COLUMN IF NOT EXISTS "FirstName" character varying(60);
ALTER TABLE family.children ADD COLUMN IF NOT EXISTS "FamilyName" character varying(60);
ALTER TABLE family.children ADD COLUMN IF NOT EXISTS "Nickname" character varying(60);
