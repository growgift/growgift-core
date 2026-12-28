-- Separate brokerage accounts for children. Safe to run more than once.
ALTER TABLE brokerage.onboarding_applications ADD COLUMN IF NOT EXISTS "CustodianUserId" uuid;
ALTER TABLE brokerage.redemption_purchases ADD COLUMN IF NOT EXISTS "BeneficiaryChildId" uuid;
