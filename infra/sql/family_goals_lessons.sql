-- Jar goals, their photos, and lesson progress. The Family service also runs this at start-up.
CREATE TABLE IF NOT EXISTS family.jar_goals (
    "ChildId" uuid NOT NULL REFERENCES family.children ("Id") ON DELETE CASCADE,
    "Jar" character varying(16) NOT NULL,
    "Name" character varying(60),
    "TargetAud" numeric(18,2),
    "WeeklyAud" numeric(18,2) NOT NULL,
    "NextWeeklyDate" date,
    "PhotoAtUtc" timestamp with time zone,
    PRIMARY KEY ("ChildId", "Jar")
);
CREATE TABLE IF NOT EXISTS family.jar_goal_photos (
    "ChildId" uuid NOT NULL REFERENCES family.children ("Id") ON DELETE CASCADE,
    "Jar" character varying(16) NOT NULL,
    "Data" bytea NOT NULL,
    PRIMARY KEY ("ChildId", "Jar")
);
CREATE TABLE IF NOT EXISTS family.lesson_progress (
    "ChildId" uuid NOT NULL REFERENCES family.children ("Id") ON DELETE CASCADE,
    "LessonId" character varying(40) NOT NULL,
    "CompletedAtUtc" timestamp with time zone NOT NULL,
    PRIMARY KEY ("ChildId", "LessonId")
);
ALTER TABLE family.jar_goals OWNER TO family_svc;
ALTER TABLE family.jar_goal_photos OWNER TO family_svc;
ALTER TABLE family.lesson_progress OWNER TO family_svc;
