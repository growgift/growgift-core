-- Lets the account holder have jars of their own (automatic investing). The Family service also runs this at start-up.
-- Run after family_jars.sql and family_goals_lessons.sql. Safe to run more than once.
DO $$ DECLARE r record; BEGIN
    FOR r IN SELECT conrelid::regclass AS t, conname FROM pg_constraint
             WHERE contype = 'f' AND confrelid = 'family.children'::regclass
               AND conrelid IN ('family.jar_choices'::regclass, 'family.jar_goals'::regclass, 'family.jar_goal_photos'::regclass)
    LOOP EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.t, r.conname); END LOOP;
END $$;
