ALTER TABLE logs RENAME TO logs_legacy;
DROP INDEX IF EXISTS logs_created_at;
DROP INDEX IF EXISTS logs_slot_user;
CREATE TABLE logs (
  id TEXT PRIMARY KEY, process_id TEXT, process_label TEXT NOT NULL,
  person_tag TEXT NOT NULL, status TEXT NOT NULL, fact TEXT NOT NULL,
  insight TEXT NOT NULL DEFAULT '', slot_start TEXT, slot_end TEXT,
  user_id TEXT NOT NULL DEFAULT 'demo-user', role TEXT NOT NULL DEFAULT 'member',
  created_at TEXT NOT NULL, helpful_count INTEGER NOT NULL DEFAULT 0,
  todo_id TEXT, work_date TEXT,
  FOREIGN KEY(process_id) REFERENCES processes(id)
);
INSERT INTO logs (id,process_id,process_label,person_tag,status,fact,insight,slot_start,slot_end,user_id,role,created_at,helpful_count)
SELECT id,process_id,process_label,person_tag,status,fact,insight,slot_start,slot_end,user_id,role,created_at,helpful_count FROM logs_legacy;
DROP TABLE logs_legacy;
CREATE INDEX IF NOT EXISTS logs_created_at ON logs(created_at);
CREATE INDEX IF NOT EXISTS logs_slot_user ON logs(slot_start, user_id);
CREATE INDEX IF NOT EXISTS logs_work_date_user ON logs(work_date, user_id);

CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  work_date TEXT NOT NULL,
  process_id TEXT,
  task_label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY(process_id) REFERENCES processes(id)
);
CREATE INDEX IF NOT EXISTS todos_user_date ON todos(user_id, work_date, sort_order);
CREATE TABLE IF NOT EXISTS app_settings (
  user_id TEXT PRIMARY KEY,
  reminder_interval INTEGER NOT NULL DEFAULT 30,
  slot_interval INTEGER NOT NULL DEFAULT 30,
  updated_at TEXT NOT NULL
);
