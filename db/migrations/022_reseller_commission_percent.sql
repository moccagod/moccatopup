ALTER TABLE reseller_game_rules ADD COLUMN commission_percent integer NOT NULL DEFAULT 0 CHECK (commission_percent BETWEEN 0 AND 100);
