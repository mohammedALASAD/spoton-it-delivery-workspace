# Technical Decisions

## Summary

All five levels of the challenge are implemented and working end to end:

- **Level 1** — Work Items with authenticated CRUD, PostgreSQL persistence, list and detail pages
- **Level 2** — Workflow state machine with valid transitions, assignees, My Work filter, status history, search and filters
- **Level 3** — QA Checks with pass/fail/pending states, progress indicator, backend readiness gate
- **Level 4** — Release Notes with linked work items, deployment status transitions, automatic item release on deploy
- **Level 5** — Score system with idempotency, polished UI states, creative feature

**Creative Feature:** Release Readiness Board — shows exactly which work items block deployment and why, before the deploy button is enabled.

---

## Database Design

Six tables in PostgreSQL:

### `work_items`
Core table. Stores title, description, type, status, priority, assignee, due_date, created_by, and timestamps. Status defaults to `backlog`.

### `qa_checks`
Linked to `work_items` via `work_item_id` with `ON DELETE CASCADE` — if a work item is deleted, its QA checks are deleted automatically. Status defaults to `pending`.

### `releases`
Stores version (unique), release_date, summary, deployment_status, and timestamps. Version is unique to prevent duplicate releases.

### `release_work_items`
Junction table for the many-to-many relationship between releases and work items. The composite primary key `(release_id, work_item_id)` prevents a work item from being linked to the same release twice.

### `score_events`
Records every scoring action. Has a partial unique index on `(user_id, action, entity_id) WHERE entity_id IS NOT NULL` to prevent duplicate points for the same action on the same entity.

### `work_item_history`
Append-only log of every status transition — records from_status, to_status, changed_by, and timestamp. Also uses `ON DELETE CASCADE`.

### Schema Application
The schema is applied automatically on backend startup by reading `schema.sql` and running it through the PostgreSQL pool. All statements use `CREATE TABLE IF NOT EXISTS` and `CREATE UNIQUE INDEX IF NOT EXISTS`, so re-running is safe and no separate migration step is needed.

---

## API Design

All endpoints are protected by JWT authentication via `JwtAuthGuard`.

### Work Items
```
GET    /api/work-items                  list (supports ?status, ?priority, ?search, ?mine)
POST   /api/work-items                  create
GET    /api/work-items/:id              get one
PATCH  /api/work-items/:id              update fields
PATCH  /api/work-items/:id/status       transition status (enforces workflow rules)
DELETE /api/work-items/:id              delete
GET    /api/work-items/:id/history      status change log
```

### QA Checks (nested under work items)
```
GET    /api/work-items/:workItemId/qa-checks        list for a work item
POST   /api/work-items/:workItemId/qa-checks        create
PATCH  /api/work-items/:workItemId/qa-checks/:id    update (status, result, notes)
DELETE /api/work-items/:workItemId/qa-checks/:id    delete
```

QA checks are nested under work items in the URL because they cannot exist without a parent work item.

### Releases
```
GET    /api/releases                    list
POST   /api/releases                    create
GET    /api/releases/:id                get one (includes linked work items)
PATCH  /api/releases/:id                update (version, date, summary, work item links)
PATCH  /api/releases/:id/deploy         change deployment status
GET    /api/releases/:id/readiness      check if all linked items are ready to deploy
```

### Score
```
GET    /api/score/me                    current user's total points and event history
```

---

## Frontend Design

Built with Next.js App Router and React client components. Four main pages under `/pm/`:

- **`/pm/it-workspace`** — Work items list with search bar, status/priority filters, My Work checkbox, and create modal
- **`/pm/it-workspace/[id]`** — Work item detail with inline edit form, status transition buttons, QA checks list with pass/fail/pending toggles and progress bar
- **`/pm/releases`** — Releases list with create modal
- **`/pm/releases/[id]`** — Release detail with Release Readiness Board, linked items list, link items form, and deploy/schedule/rollback buttons
- **`/pm/score`** — Total points display, points guide table, and event history

All pages handle loading, empty, error, and success states explicitly.

---

## Workflow Rules

### Valid Status Transitions
Enforced in `WorkItemsService` using a `VALID_TRANSITIONS` map:

```
backlog          → planned
planned          → backlog, in_progress
in_progress      → planned, qa
qa               → in_progress, ready_for_release
ready_for_release → qa
released         → (no transitions allowed)
```

The transition endpoint rejects any move not in this map with a 400 error. The frontend also only shows valid next-state buttons, but the backend is the source of truth.

### QA Readiness Gate
Before any work item can move to `ready_for_release`, the backend checks:
1. At least one QA check exists (zero checks = not ready)
2. Every QA check has `status = passed` (any pending or failed = not ready)

If either condition fails, the transition is rejected with a descriptive error message.

### Release Deployment Rule
Before deploying a release:
- Only `ready_for_release` work items can be linked to a release
- The Release Readiness Board checks all linked items and surfaces any that are not in `ready_for_release` status
- The deploy button is disabled in the UI if any blocker exists
- When a release is deployed, all linked work items are automatically moved to `released` status

A release that is already `deployed` cannot be deployed again.

### Score Idempotency
Score deduplication is enforced at the database level using a partial unique index on `score_events (user_id, action, entity_id)`. The `awardOnce` method in `ScoreService` attempts an INSERT and silently catches the unique constraint violation if the same action was already scored for the same entity. This means clicking a button twice never awards double points — the database enforces this, not application-level checks.

---

## Tradeoffs

**Raw `pg` instead of an ORM:** The starter project had only the `pg` driver installed with no ORM. Adding TypeORM or Prisma would have required significant setup time. Raw SQL queries give full control and are straightforward to read and debug.

**No separate migration tool:** Auto-applying the schema on startup using `IF NOT EXISTS` is sufficient for a 2-day challenge. In production this would be replaced with a proper migration tool like Flyway or a custom migration runner.

**Text IDs instead of UUIDs:** IDs are generated as prefixed strings (e.g. `wi_`, `qa_`, `rel_`) using `Date.now()` + random suffix. This makes IDs easy to read and identify by type during debugging. In production, UUID v4 would be more appropriate.

**No role-based access control:** All authenticated users can access all work items. The challenge scope did not require per-user isolation beyond the "My Work" filter and score tracking.

---

## Unfinished Work

With more time, I would:

- Add automated backend tests covering workflow transition rules and QA gate logic
- Add pagination to the work items list for large datasets
- Add role-based permissions so only the creator or assignee can delete or edit a work item
- Add real-time updates (WebSocket or polling) so the list refreshes automatically when another user makes a change
- Replace text IDs with UUID v4
- Add a proper migration runner instead of auto-applying schema on startup
