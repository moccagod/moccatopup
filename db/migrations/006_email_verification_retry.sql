ALTER TABLE email_verifications ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX email_verifications_user_created_idx ON email_verifications(user_id, created_at DESC);
