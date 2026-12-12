CREATE TABLE joki_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  price_per_star_rp bigint NOT NULL CHECK (price_per_star_rp > 0),
  minimum_stars integer NOT NULL CHECK (minimum_stars > 0),
  active boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO joki_services(slug, name, price_per_star_rp, minimum_stars) VALUES
  ('master', 'Master', 2000, 5),
  ('grandmaster', 'Grandmaster', 3000, 5),
  ('epic', 'Epic', 4000, 5),
  ('legend', 'Legend', 5000, 5),
  ('mythic', 'Mythic', 11000, 3),
  ('mythical-honor', 'Mythical Honor', 13000, 3),
  ('mythical-glory', 'Mythical Glory', 18000, 3),
  ('mythical-immortal', 'Mythical Immortal', 23000, 5);

ALTER TABLE joki_requests
  ADD COLUMN service_id uuid REFERENCES joki_services(id),
  ADD COLUMN stars integer CHECK (stars BETWEEN 1 AND 500),
  ADD COLUMN amount_rp bigint CHECK (amount_rp > 0),
  ADD COLUMN payment_method text CHECK (payment_method IN ('midtrans', 'moccash')),
  ADD COLUMN payment_status text CHECK (payment_status IN ('pending', 'paid', 'failed', 'expired')),
  ADD COLUMN contact_email text,
  ADD COLUMN request_number text UNIQUE,
  ADD COLUMN user_id uuid REFERENCES users(id),
  ADD COLUMN access_token_hash text,
  ADD COLUMN request_key uuid UNIQUE,
  ADD COLUMN nickname text,
  ADD COLUMN preferred_role text,
  ADD COLUMN preferred_heroes text,
  ADD COLUMN login_method text;

CREATE TABLE joki_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES joki_requests(id),
  idempotency_key text NOT NULL UNIQUE,
  amount_rp bigint NOT NULL CHECK (amount_rp > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'expired')),
  checkout_url text,
  provider_reference text UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE joki_events (
  id bigserial PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES joki_requests(id),
  source text NOT NULL,
  event text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX joki_events_request_idx ON joki_events(request_id, created_at);
