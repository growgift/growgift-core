-- Who has been shown the website tour. The Identity service also runs this at start-up in development.
CREATE TABLE IF NOT EXISTS identity.tour_views (
    "UserId" uuid NOT NULL PRIMARY KEY,
    "SeenAtUtc" timestamp with time zone NOT NULL
);
ALTER TABLE identity.tour_views OWNER TO identity_svc;
