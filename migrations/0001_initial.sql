CREATE TABLE IF NOT EXISTS processes (
  id TEXT PRIMARY KEY, label TEXT NOT NULL, short_tag TEXT NOT NULL,
  official TEXT NOT NULL, person_a TEXT NOT NULL, person_b TEXT NOT NULL,
  my_rule TEXT NOT NULL, pitfall TEXT NOT NULL, sort_order INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS logs (
  id TEXT PRIMARY KEY, process_id TEXT NOT NULL, process_label TEXT NOT NULL,
  person_tag TEXT NOT NULL, status TEXT NOT NULL, fact TEXT NOT NULL,
  insight TEXT NOT NULL DEFAULT '', slot_start TEXT, slot_end TEXT,
  user_id TEXT NOT NULL DEFAULT 'demo-user', role TEXT NOT NULL DEFAULT 'member',
  created_at TEXT NOT NULL, helpful_count INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(process_id) REFERENCES processes(id)
);
CREATE INDEX IF NOT EXISTS logs_created_at ON logs(created_at);
CREATE INDEX IF NOT EXISTS logs_slot_user ON logs(slot_start, user_id);
CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, slot_start TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'missing', acknowledged_at TEXT,
  created_at TEXT NOT NULL, UNIQUE(user_id, slot_start)
);
CREATE INDEX IF NOT EXISTS alerts_created_user ON alerts(user_id, created_at);
CREATE TABLE IF NOT EXISTS app_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
