-- Goal jars. The Family service also runs this at start-up in development.
-- Run it in one transaction: psql -1 -f family_goal_jars.sql
CREATE TABLE IF NOT EXISTS family.goal_jars (
    "Id" uuid NOT NULL PRIMARY KEY,
    "ChildId" uuid NOT NULL,
    "Jar" character varying(16) NOT NULL,
    "Symbol" character varying(12) NOT NULL,
    "Name" character varying(60) NOT NULL,
    "TargetAud" numeric(18,2),
    "WeeklyAud" numeric(18,2) NOT NULL,
    "NextWeeklyDate" date,
    "BalanceAud" numeric(18,2) NOT NULL,
    "PhotoAtUtc" timestamp with time zone,
    "CreatedAtUtc" timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_goal_jars_child ON family.goal_jars ("ChildId");
CREATE TABLE IF NOT EXISTS family.goal_jar_photos (
    "GoalId" uuid NOT NULL PRIMARY KEY REFERENCES family.goal_jars ("Id") ON DELETE CASCADE,
    "Data" bytea NOT NULL
);
ALTER TABLE family.jar_investments ADD COLUMN IF NOT EXISTS "GoalId" uuid;
-- Goals that sat on the three jars (those with an amount or a photo) become goal jars of their own, starting empty:
-- the money stays in the jar. Clearing the old fields afterwards means this runs only once for each.
CREATE TEMP TABLE moved_goals ON COMMIT DROP AS
    SELECT gen_random_uuid() AS "Id", g."ChildId", g."Jar",
           COALESCE(c."Symbol", CASE g."Jar" WHEN 'Shares' THEN 'AAPL' WHEN 'Indices' THEN 'VOO' ELSE 'VT' END) AS "Symbol",
           COALESCE(g."Name", 'My goal') AS "Name", g."TargetAud", g."PhotoAtUtc"
    FROM family.jar_goals g
    JOIN family.children k ON k."Id" = g."ChildId"
    LEFT JOIN family.jar_choices c ON c."ChildId" = g."ChildId" AND c."Jar" = g."Jar"
    WHERE g."TargetAud" IS NOT NULL OR g."PhotoAtUtc" IS NOT NULL;
INSERT INTO family.goal_jars ("Id", "ChildId", "Jar", "Symbol", "Name", "TargetAud", "WeeklyAud", "BalanceAud", "PhotoAtUtc", "CreatedAtUtc")
    SELECT "Id", "ChildId", "Jar", "Symbol", "Name", "TargetAud", 0, 0, "PhotoAtUtc", now() FROM moved_goals;
INSERT INTO family.goal_jar_photos ("GoalId", "Data")
    SELECT m."Id", p."Data" FROM moved_goals m JOIN family.jar_goal_photos p ON p."ChildId" = m."ChildId" AND p."Jar" = m."Jar";
DELETE FROM family.jar_goal_photos p USING moved_goals m WHERE p."ChildId" = m."ChildId" AND p."Jar" = m."Jar";
UPDATE family.jar_goals g SET "TargetAud" = NULL, "PhotoAtUtc" = NULL FROM moved_goals m WHERE g."ChildId" = m."ChildId" AND g."Jar" = m."Jar";
ALTER TABLE family.goal_jars OWNER TO family_svc;
ALTER TABLE family.goal_jar_photos OWNER TO family_svc;
