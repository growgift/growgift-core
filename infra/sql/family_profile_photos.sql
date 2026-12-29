-- Family members' pictures. Safe to run more than once.
CREATE TABLE IF NOT EXISTS family.profile_photos (
    "PersonId" uuid NOT NULL PRIMARY KEY,
    "FamilyId" uuid NOT NULL,
    "Data" bytea NOT NULL,
    "UploadedAtUtc" timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_profile_photos_family ON family.profile_photos ("FamilyId");
ALTER TABLE family.profile_photos OWNER TO family_svc;
