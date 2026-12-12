ALTER TABLE wallet_accounts ADD COLUMN balance_rp bigint NOT NULL DEFAULT 0 CHECK (balance_rp >= 0);
ALTER TABLE wallet_topups ADD CONSTRAINT wallet_topups_status_check CHECK (status IN ('pending','paid','failed','expired'));
ALTER TABLE wallet_ledger_entries ADD CONSTRAINT wallet_ledger_entry_type_check CHECK (entry_type IN ('topup','purchase','refund','admin_adjustment'));
CREATE UNIQUE INDEX wallet_topup_payment_idx ON payments(wallet_topup_id) WHERE wallet_topup_id IS NOT NULL;
CREATE TABLE wallet_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  min_topup_rp bigint NOT NULL DEFAULT 10000 CHECK (min_topup_rp > 0),
  max_topup_rp bigint NOT NULL DEFAULT 1000000 CHECK (max_topup_rp >= min_topup_rp),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO wallet_settings(id) VALUES(true);
ALTER TABLE users ADD COLUMN display_name text CHECK (char_length(display_name) BETWEEN 2 AND 80);
