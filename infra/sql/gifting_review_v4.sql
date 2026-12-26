-- Review V4: the giver's name on a gift, and 36-month code validity for unclaimed gifts.
-- Safe to run more than once. Gifting also runs it at start-up.
ALTER TABLE gifting.gift_orders ADD COLUMN IF NOT EXISTS "GiverName" character varying(60);
UPDATE gifting.gifts g SET "ExpiresAtUtc" = o."CreatedAtUtc" + interval '36 months'
  FROM gifting.gift_orders o
 WHERE g."OrderId" = o."Id" AND g."Status" = 'Issued' AND g."ExpiresAtUtc" < o."CreatedAtUtc" + interval '36 months';
