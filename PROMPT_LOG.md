# Prompt Log

AI tool used: Claude Code (claude.ai/code)

---

## 2026-06-19 — Claude Code

### Goal
Understand the starter project structure before building anything.

### Prompt
"What is this project? Is there anything to run? Help me understand the starter codebase."

### Output Summary
Claude read the README, inspected the folder structure, identified the existing auth system, the placeholder IT Workspace files, and the Docker Compose setup. Explained what was already built and what needed to be implemented.

### Files Changed
- None (investigation only)

### Manual Review
I read through the README myself and confirmed which levels I wanted to target. Decided to aim for all 5 levels given the 2-day timeframe.

---

## 2026-06-19 — Claude Code

### Goal
Design and implement the PostgreSQL database schema for all modules.

### Prompt
"Let's start building the IT Delivery Workspace. I need the database schema for work items, QA checks, releases, score events, and work item history."

### Output Summary
Generated `schema.sql` with six tables: `work_items`, `qa_checks`, `releases`, `release_work_items`, `score_events`, `work_item_history`. Added foreign key constraints, CASCADE deletes, and a partial unique index on `score_events` for deduplication.

### Files Changed
- `backend-nest/src/database/schema.sql`
- `backend-nest/src/main.ts` (auto-apply schema on startup)

### Manual Review
Verified the table relationships made sense — `qa_checks` references `work_items`, `release_work_items` is a proper junction table with a composite primary key, and the unique index only applies when `entity_id IS NOT NULL` (partial index) to allow generic score events without an entity.

---

## 2026-06-19 — Claude Code

### Goal
Implement the Work Items backend — controller, service, DTO.

### Prompt
"Implement the full Work Items backend: controller with CRUD + status transition endpoint, service with VALID_TRANSITIONS enforcement and QA gate, DTO with class-validator decorators."

### Output Summary
Generated `work-items.controller.ts`, `work-items.service.ts`, and `work-items.dto.ts`. The service included the `VALID_TRANSITIONS` map, the `assertQaPassed()` private method, dynamic update query building, and score integration via `ScoreService`.

### Files Changed
- `backend-nest/src/work-items/work-items.controller.ts`
- `backend-nest/src/work-items/work-items.service.ts`
- `backend-nest/src/work-items/work-items.dto.ts`

### Manual Review
Checked that the `VALID_TRANSITIONS` map exactly matched the README requirements. Verified the QA gate handled both the zero-checks case and the partially-passed case separately, with different error messages for each.

---

## 2026-06-19 — Claude Code

### Goal
Implement the QA Checks backend.

### Prompt
"Implement QA Checks as a nested resource under work items. Controller routes: GET/POST/PATCH/DELETE under /work-items/:workItemId/qa-checks. Service awards score when a check is marked passed."

### Output Summary
Generated the QA Checks controller with nested routing, service with dynamic update query, and DTO with `@IsIn(['pending', 'passed', 'failed'])` validation on the status field.

### Files Changed
- `backend-nest/src/qa-checks/qa-checks.controller.ts`
- `backend-nest/src/qa-checks/qa-checks.service.ts`
- `backend-nest/src/qa-checks/qa-checks.dto.ts`

### Manual Review
Confirmed that the `awardOnce` call in the update method only fires when `dto.status === 'passed'`, not on every update. Verified the nested URL structure made logical sense since QA checks cannot exist without a parent work item.

---

## 2026-06-19 — Claude Code

### Goal
Implement Releases backend including the Release Readiness Board.

### Prompt
"Implement Releases backend: CRUD, link ready work items to a release, deploy endpoint that marks linked items as released, readiness check endpoint that returns blockers per work item."

### Output Summary
Generated releases controller, service, and DTO. The `readinessCheck()` method inspects each linked work item and returns a structured list of blockers with reasons. The `deploy()` method validates the release is not already deployed and marks all linked items as `released`.

### Files Changed
- `backend-nest/src/releases/releases.controller.ts`
- `backend-nest/src/releases/releases.service.ts`
- `backend-nest/src/releases/releases.dto.ts`

### Manual Review
Verified that the deploy endpoint prevents a second deploy by checking `deploymentStatus !== 'deployed'` before proceeding. Confirmed that only `ready_for_release` items can be linked to a release — the service rejects others with a 400 error.

---

## 2026-06-19 — Claude Code

### Goal
Rewrite the Score service to use PostgreSQL instead of in-memory storage.

### Prompt
"Rewrite ScoreService to store events in the score_events PostgreSQL table. Add awardOnce method that uses the unique index for deduplication."

### Output Summary
Generated the updated `score.service.ts` with `summaryFor()` returning total and event history, `award()` for simple inserts, and `awardOnce()` using try/catch around INSERT to handle unique constraint violations silently.

### Files Changed
- `backend-nest/src/score/score.service.ts`

### Manual Review
Understood that the `try/catch` in `awardOnce` is intentionally silent — a unique constraint violation means the action was already scored, which is the expected case, not an error. Verified this is correct behavior.

---

## 2026-06-19 — Claude Code

### Goal
Implement the frontend — all pages for Work Items, Releases, and Score.

### Prompt
"Build the frontend pages: work items list with search/filters, work item detail with status transitions and QA checks, releases list, release detail with Release Readiness Board, score page. Use the existing app shell and CSS variables."

### Output Summary
Generated five page files using React hooks and the `api` client. Each page handles loading, error, and empty states. The Release Readiness Board shows blockers per item with reasons before allowing deploy.

### Files Changed
- `frontend-next/src/lib/api.ts`
- `frontend-next/src/app/pm/it-workspace/page.tsx`
- `frontend-next/src/app/pm/it-workspace/[id]/page.tsx`
- `frontend-next/src/app/pm/releases/page.tsx`
- `frontend-next/src/app/pm/releases/[id]/page.tsx`
- `frontend-next/src/app/pm/score/page.tsx`

### Manual Review
Tested every page in the browser. Found and fixed two UI issues myself:
1. The "ready for release" transition button text was clipping — fixed with `whiteSpace: 'nowrap'`
2. The loading state showed `'...'` which was confusing — changed to `'Moving...'`

Also fixed a TypeScript error where `form.type` was typed as `string` but needed to match the union type — added explicit generic to `useState` and cast the `onChange` values with `as WorkItem['type']`.

---

## 2026-06-19 — Claude Code

### Goal
Debug backend crash on startup.

### Prompt
(During testing) Backend crashed with: `database "spoton_challenge" does not exist`

### Output Summary
Claude identified that the database had not been created yet — Docker started PostgreSQL but only created the default `postgres` database. Provided the command to create it manually.

### Files Changed
- None (environment fix only)

### Manual Review
Ran the command myself, restarted the backend, confirmed it connected and applied the schema successfully.

### Command Run
```bash
PGPASSWORD=postgres psql -h localhost -U postgres -c "CREATE DATABASE spoton_challenge;"
```
