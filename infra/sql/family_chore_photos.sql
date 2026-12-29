-- Photos of finished chores, and "sent back" chores. Safe to run more than once.
CREATE TABLE IF NOT EXISTS family.chore_photos (
    "TaskId" uuid NOT NULL PRIMARY KEY REFERENCES family.chore_tasks ("Id") ON DELETE CASCADE,
    "Data" bytea NOT NULL,
    "UploadedAtUtc" timestamp with time zone NOT NULL
);
ALTER TABLE family.chore_photos OWNER TO family_svc;
ALTER TABLE family.chore_tasks ADD COLUMN IF NOT EXISTS "SentBackAtUtc" timestamp with time zone;
