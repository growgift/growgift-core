-- Account closure requests. The Identity service also runs this at start-up.
CREATE TABLE IF NOT EXISTS identity.closure_requests (
    "UserId" uuid NOT NULL PRIMARY KEY,
    "Reason" character varying(1000),
    "RequestedAtUtc" timestamp with time zone NOT NULL
);
ALTER TABLE identity.closure_requests OWNER TO identity_svc;
