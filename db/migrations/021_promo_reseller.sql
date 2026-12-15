CREATE TABLE promo_codes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT false,
 discount_type text NOT NULL CHECK (discount_type IN ('fixed','percent')), discount_value integer NOT NULL CHECK (discount_value > 0),
 max_discount_rp bigint, min_order_rp bigint NOT NULL DEFAULT 0, starts_at timestamptz, ends_at timestamptz,
 quota integer CHECK (quota > 0), per_user_limit integer CHECK (per_user_limit > 0), new_user_only boolean NOT NULL DEFAULT false,
 product_id uuid REFERENCES products(id), variant_id uuid REFERENCES product_variants(id), created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (discount_type <> 'percent' OR discount_value <= 100), CHECK (max_discount_rp IS NULL OR max_discount_rp > 0),
 CHECK (min_order_rp >= 0), CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);
CREATE TABLE resellers (
 user_id uuid PRIMARY KEY REFERENCES users(id), code text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reseller_game_rules (
 reseller_id uuid NOT NULL REFERENCES resellers(user_id), product_id uuid NOT NULL REFERENCES products(id),
 purchase_margin_rp bigint NOT NULL CHECK (purchase_margin_rp >= 0), referral_discount_rp bigint NOT NULL DEFAULT 0 CHECK (referral_discount_rp >= 0),
 commission_rp bigint NOT NULL DEFAULT 0 CHECK (commission_rp >= 0), PRIMARY KEY(reseller_id,product_id)
);
CREATE TABLE promo_margin_guards (product_id uuid PRIMARY KEY REFERENCES products(id), minimum_margin_rp bigint NOT NULL DEFAULT 0 CHECK (minimum_margin_rp >= 0));
CREATE TABLE order_incentives (
 order_id uuid PRIMARY KEY REFERENCES orders(id), promo_id uuid REFERENCES promo_codes(id), reseller_id uuid REFERENCES resellers(user_id),
 list_price_rp bigint NOT NULL, discount_rp bigint NOT NULL, commission_rp bigint NOT NULL DEFAULT 0,
 CHECK ((promo_id IS NOT NULL)::integer + (reseller_id IS NOT NULL)::integer <= 1)
);
CREATE INDEX order_incentives_reseller_idx ON order_incentives(reseller_id);
ALTER TABLE wallet_ledger_entries DROP CONSTRAINT wallet_ledger_entry_type_check;
ALTER TABLE wallet_ledger_entries ADD CONSTRAINT wallet_ledger_entry_type_check CHECK (entry_type IN ('topup','purchase','refund','admin_adjustment','commission','withdrawal','withdrawal_refund'));
CREATE TABLE reseller_withdrawals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reseller_id uuid NOT NULL REFERENCES resellers(user_id), amount_rp bigint NOT NULL CHECK (amount_rp > 0),
 destination_type text NOT NULL CHECK (destination_type IN ('bank','ewallet')), provider text NOT NULL, account_name text NOT NULL, account_number text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected')), transfer_reference text, admin_note text,
 handled_by uuid REFERENCES admin_users(id), created_at timestamptz NOT NULL DEFAULT now(), handled_at timestamptz
);
ALTER TABLE wallet_settings ADD COLUMN min_withdrawal_rp bigint NOT NULL DEFAULT 10000 CHECK (min_withdrawal_rp > 0);
