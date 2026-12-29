-- Who each investment was for. Safe to run more than once.
CREATE TABLE IF NOT EXISTS brokerage.family_investments (
    "UserId" uuid NOT NULL,
    "IdempotencyKey" character varying(64) NOT NULL,
    "MemberId" uuid NOT NULL,
    "MemberType" character varying(16) NOT NULL,
    "MemberName" character varying(254) NOT NULL,
    "Symbol" character varying(12) NOT NULL,
    "AmountAud" numeric(18,4) NOT NULL,
    "State" character varying(16) NOT NULL,
    "OrderRef" character varying(100),
    "CreatedAtUtc" timestamp with time zone NOT NULL,
    PRIMARY KEY ("UserId", "IdempotencyKey")
);
ALTER TABLE brokerage.family_investments OWNER TO brokerage_svc;
