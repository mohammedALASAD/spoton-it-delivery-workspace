# AI Usage

## Tools Used

| Tool | Used? | Notes |
| --- | --- | --- |
| ChatGPT | No | |
| Claude (Claude Code) | Yes | Primary AI tool used throughout the challenge |
| Codex | No | |
| ChatGPT | Yes | used for quick questions and explain things |
| Cursor | No | |

---

## Summary

I used Claude Code (Anthropic's CLI tool) as an AI pair programmer throughout this challenge. My approach was to use it for code generation while I handled requirement analysis, testing, debugging, and decision-making myself.

The workflow was collaborative: I read the README carefully to understand what needed to be built, investigated the starter codebase to understand its structure, then worked with Claude to implement each layer. After each piece was generated, I ran the app, tested the behavior manually, and debugged issues that came up. I also reviewed the generated code section by section to understand what it does and why — because I knew I would need to explain it.

---

## What I Did Myself

- **Read and analyzed the requirements** from the README before any code was written
- **Investigated the starter project** — understood the existing auth system, the app shell, and what the placeholder files contained
- **Directed what to build** — decided the feature order, the database structure approach, and which creative feature to implement (Release Readiness Board)
- **Set up and ran the environment** — started Docker, ran the backend and frontend, encountered and resolved a missing database error by creating the `spoton_challenge` database manually
- **Debugged Docker issues** — the backend failed on startup because Docker Desktop was not running; identified and fixed this myself
- **Tested every feature end-to-end** — created work items, moved them through all status stages, added QA checks, marked them passed, created a release, linked items, and deployed
- **Verified business rules worked** — confirmed the QA gate blocked the transition when checks were not passed, confirmed score points were awarded correctly, confirmed duplicate scoring was prevented
- **Reviewed the code** to understand the controller/service/DTO pattern, the `VALID_TRANSITIONS` map, the `awardOnce` deduplication logic, and the database schema relationships
- **Wrote this documentation** — DECISIONS.md, AI_USAGE.md, PROMPT_LOG.md

---

## Main Areas AI Helped With

- **Architecture:** Suggested the 3-layer NestJS pattern (controller/service/DTO) and how to wire the database module globally
- **Backend:** Generated the service logic for workflow transitions, the QA readiness gate, and the release deployment flow
- **Frontend:** Generated the React pages with forms, filters, status badges, and the Release Readiness Board UI
- **Database:** Helped design the schema — tables, foreign keys, cascade rules, and the partial unique index for score deduplication
- **Debugging:** Helped identify that the `VALID_TRANSITIONS` TypeScript error required a `as string` cast, and that the transition button text was clipping due to missing `whiteSpace: 'nowrap'`

---

## What I Reviewed Manually

- **Workflow transition map** — verified that the allowed transitions matched the README requirements exactly (e.g. `qa → in_progress` is allowed as a backward move, `in_progress → ready_for_release` is not)
- **QA gate logic** — read through `assertQaPassed()` to confirm it correctly handles both the zero-checks case and the partially-passed case
- **Score deduplication** — understood that the unique index on `(user_id, action, entity_id)` at the database level is more reliable than application-level checks, and confirmed that the silent `try/catch` in `awardOnce` is the right approach
- **Release deployment** — verified that deploying a release marks all linked work items as `released` and that a deployed release cannot be deployed again
- **Frontend states** — checked that loading, empty, and error states are handled on every page, not just the happy path
- **SQL parameterization** — confirmed all queries use `$1, $2` placeholders instead of string interpolation to prevent SQL injection

---

## What AI Got Wrong or What I Adjusted

- **TypeScript type error:** The generated code had `VALID_TRANSITIONS[item.status]` which TypeScript rejected because `status` was typed as `unknown`. I identified the issue and applied the fix (`item.status as string`).
- **Button text clipping:** The "ready for release" transition button showed as `...` because the text was too long. I noticed this while testing and added `whiteSpace: 'nowrap'` to fix it.
- **Missing database:** The backend crashed on first run because the `spoton_challenge` PostgreSQL database did not exist. I diagnosed the error from the logs and created the database manually using `psql`.
- **Loading text:** The transition button showed `'...'` while loading which was confusing. I changed it to `'Moving...'` for clarity.

---

## Commands Run

```bash
# Install all dependencies
npm run install:all

# Start PostgreSQL via Docker
docker compose up -d postgres

# Create the database (required on first run)
PGPASSWORD=postgres psql -h localhost -U postgres -c "CREATE DATABASE spoton_challenge;"

# Start backend API
npm run dev:api

# Start frontend (separate terminal)
npm run dev:web
```

---

## Known Limitations

- No automated tests written — manual end-to-end testing was performed instead
- No pagination on the work items list — all items load at once
- No role-based access control — any authenticated user can edit any work item
- IDs use a timestamp + random string format instead of UUID v4
- Schema is auto-applied on startup using `IF NOT EXISTS` rather than a proper migration runner
- No real-time updates — the page must be refreshed manually to see changes made by other users
