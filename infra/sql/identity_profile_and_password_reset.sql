-- Personal details and password reset on identity.users. Safe to run more than once.
ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS "FirstName" character varying(60);
ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS "FamilyName" character varying(60);
ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS "Phone" character varying(30);
ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS "DateOfBirth" date;
ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS "PasswordResetTokenHash" character varying(64);
ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS "PasswordResetExpiresAtUtc" timestamp with time zone;
ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS "PasswordChangedAtUtc" timestamp with time zone;
