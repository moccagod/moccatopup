ALTER TABLE users ADD COLUMN phone text UNIQUE CHECK (phone ~ '^628[0-9]{8,12}$');
