-- Work Items
CREATE TABLE IF NOT EXISTS work_items (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type        TEXT NOT NULL DEFAULT 'feature',
  status      TEXT NOT NULL DEFAULT 'backlog',
  priority    TEXT NOT NULL DEFAULT 'medium',
  assignee    TEXT,
  due_date    DATE,
  created_by  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- QA Checks
CREATE TABLE IF NOT EXISTS qa_checks (
  id              TEXT PRIMARY KEY,
  work_item_id    TEXT NOT NULL REFERENCES work_items(id) ON DELETE CASCADE,
  test_title      TEXT NOT NULL,
  expected_result TEXT NOT NULL,
  actual_result   TEXT,
  status          TEXT NOT NULL DEFAULT 'pending',
  tester          TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Releases
CREATE TABLE IF NOT EXISTS releases (
  id                TEXT PRIMARY KEY,
  version           TEXT NOT NULL UNIQUE,
  release_date      DATE NOT NULL,
  summary           TEXT NOT NULL DEFAULT '',
  deployment_status TEXT NOT NULL DEFAULT 'draft',
  created_by        TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Release ↔ Work Item join table
CREATE TABLE IF NOT EXISTS release_work_items (
  release_id   TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  work_item_id TEXT NOT NULL REFERENCES work_items(id) ON DELETE CASCADE,
  linked_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (release_id, work_item_id)
);

-- Score Events
CREATE TABLE IF NOT EXISTS score_events (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  action     TEXT NOT NULL,
  entity_id  TEXT,
  points     INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate score for same action+entity
CREATE UNIQUE INDEX IF NOT EXISTS score_events_dedup
  ON score_events (user_id, action, entity_id)
  WHERE entity_id IS NOT NULL;

-- Work Item status history
CREATE TABLE IF NOT EXISTS work_item_history (
  id           TEXT PRIMARY KEY,
  work_item_id TEXT NOT NULL REFERENCES work_items(id) ON DELETE CASCADE,
  from_status  TEXT,
  to_status    TEXT NOT NULL,
  changed_by   TEXT NOT NULL,
  changed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
