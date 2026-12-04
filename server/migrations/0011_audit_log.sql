CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  fridge_id TEXT,
  actor_email TEXT,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  detail_json TEXT,
  created_at_s INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_log_fridge_time ON audit_log(fridge_id, created_at_s);
CREATE INDEX IF NOT EXISTS audit_log_time ON audit_log(created_at_s);
