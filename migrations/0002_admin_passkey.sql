-- A single slot makes first enrollment atomic, even across concurrent requests.
CREATE TABLE admin_passkey (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  email TEXT NOT NULL CHECK (email = 'austin@designxdevelop.com'),
  credential_id TEXT NOT NULL UNIQUE,
  user_handle TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL
);

CREATE TABLE admin_challenges (
  id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('enroll', 'login')),
  user_handle TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX admin_challenge_expiry ON admin_challenges(expires);

CREATE TABLE admin_sessions (
  token_hash TEXT PRIMARY KEY,
  credential_id TEXT NOT NULL REFERENCES admin_passkey(credential_id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX admin_session_expiry ON admin_sessions(expires);
