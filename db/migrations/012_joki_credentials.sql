CREATE TABLE joki_credentials (
  request_id uuid PRIMARY KEY REFERENCES joki_requests(id) ON DELETE CASCADE,
  nonce bytea NOT NULL,
  ciphertext bytea NOT NULL,
  auth_tag bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX joki_requests_payment_status_idx ON joki_requests(payment_status, created_at DESC);
