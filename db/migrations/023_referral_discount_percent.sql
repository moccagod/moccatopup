ALTER TABLE reseller_game_rules ADD COLUMN referral_discount_percent integer NOT NULL DEFAULT 0 CHECK (referral_discount_percent BETWEEN 0 AND 100);
