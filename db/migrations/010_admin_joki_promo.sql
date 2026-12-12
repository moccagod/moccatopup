ALTER TABLE joki_requests
  ADD COLUMN current_rank text,
  ADD COLUMN target_rank text,
  ADD COLUMN preferred_time text,
  ADD COLUMN quoted_price_rp bigint CHECK (quoted_price_rp >= 0),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE joki_requests
  ADD CONSTRAINT joki_requests_status_check
  CHECK (status IN ('new', 'contacted', 'quoted', 'in_progress', 'completed', 'cancelled'));

CREATE INDEX joki_requests_status_created_idx ON joki_requests(status, created_at DESC);
CREATE INDEX joki_requests_phone_created_idx ON joki_requests(contact_phone, created_at DESC);

ALTER TABLE promotions ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE site_banner (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  headline text NOT NULL DEFAULT 'Mocca Topup',
  body text NOT NULL DEFAULT 'Topup dan joki Mobile Legends di Mocca Topup.',
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO site_banner(id) VALUES(true);
