-- The three investment jars. Safe to run more than once. Deploy together with the new Family service.
CREATE TABLE IF NOT EXISTS family.jar_choices (
    "ChildId" uuid NOT NULL REFERENCES family.children ("Id") ON DELETE CASCADE,
    "Jar" character varying(16) NOT NULL,
    "Symbol" character varying(12) NOT NULL,
    PRIMARY KEY ("ChildId", "Jar")
);
CREATE TABLE IF NOT EXISTS family.jar_investments (
    "Id" uuid NOT NULL PRIMARY KEY,
    "BatchId" uuid NOT NULL,
    "ChildId" uuid NOT NULL,
    "Jar" character varying(16) NOT NULL,
    "Symbol" character varying(12) NOT NULL,
    "AmountAud" numeric(18,4) NOT NULL,
    "State" character varying(16) NOT NULL,
    "OrderRef" character varying(100),
    "CreatedAtUtc" timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_jar_investments_batch ON family.jar_investments ("BatchId");
CREATE INDEX IF NOT EXISTS ix_jar_investments_child ON family.jar_investments ("ChildId");
ALTER TABLE family.jar_choices OWNER TO family_svc;
ALTER TABLE family.jar_investments OWNER TO family_svc;

-- The jars used to be named after lock periods. Money already in them carries over.
UPDATE family.jar_entries SET "Jar" = 'Shares' WHERE "Jar" = 'ShortTerm';
UPDATE family.jar_entries SET "Jar" = 'Indices' WHERE "Jar" = 'MediumTerm';
UPDATE family.jar_entries SET "Jar" = 'Etfs' WHERE "Jar" = 'LongTerm';
