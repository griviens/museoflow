-- Conserva solo hash SHA-256 dei refresh ruotati per attribuire il riuso alla sessione.
CREATE TABLE refresh_token_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES auth_sessions(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_token_history_session_idx ON refresh_token_history(session_id);
