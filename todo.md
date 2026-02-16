# Assistant Feature Todo (Execution Order)

## 1. Prep
- [x] Install dependencies and verify project boots.
- [x] Confirm backend + frontend run locally.
- [x] Note: Node engine warning present (`node` expected `24`, local is `20.18.3`), but startup works.
- [x] Note: `pnpm --filter=shared run ch:reset` requires `golang-migrate` installed; not required for step 1 startup checks.

## 2. Backend Data Model
- [x] Add `conversations` model/table: `id`, `user_id`, `started_at`.
- [x] Add `messages` model/table: `id`, `conversation_id`, `sender`, `content`, `timestamp`.
- [x] Add sender enum (`user | assistant`) if needed by project conventions.
- [x] Create and apply migration.
- [x] Regenerate Prisma/client types (if required in this repo flow).

## 3. Backend API
- [x] Implement `GET /api/conversations` (list conversations for current project/user).
- [x] Implement `GET /api/conversations/:id` (full history ordered by timestamp).
- [x] Implement `POST /api/conversations` (create conversation + return id).
- [x] Implement `POST /api/conversations/:id/messages`:
- [x] Validate input and conversation ownership.
- [x] Store user message.
- [x] Call LLM provider.
- [x] Store assistant reply.
- [x] Return assistant reply payload.

## 4. Tracing
- [x] Add trace/span around each LLM call in message endpoint.
- [x] Include input prompt/user message in trace input.
- [x] Include assistant output/error in trace output.

## 5. Frontend Navigation + Route
- [x] Add “Assistant” entry to left sidebar.
- [x] Add page/route for assistant UI.

## 6. Frontend UI
- [x] Build conversations sidebar (list + active selection + “New Conversation”).
- [x] Build chat pane (message list, sender styling, timestamps).
- [x] Build message input (Enter to send, disabled/loading state).
- [x] Add optimistic user message append.
- [x] Append assistant response when API returns.
- [x] Add loading and error states.
- [x] Ensure responsive layout and keyboard accessibility.

## 7. Frontend Data Layer
- [x] Add API client/hooks for:
- [x] `GET /api/conversations`
- [x] `GET /api/conversations/:id`
- [x] `POST /api/conversations`
- [x] `POST /api/conversations/:id/messages`
- [x] Keep state transitions explicit (selected conversation, pending send, errors).

## 8. Tests
- [ ] Add backend tests:
- [ ] conversation listing
- [ ] history retrieval
- [ ] message posting + persistence
- [ ] Add frontend test:
- [ ] start conversation
- [ ] send message
- [ ] render response
- [ ] Run lint and fix issues (`pnpm run lint`, `pnpm run lint:fix` if needed).

## 9. Docs + Spec
- [ ] Update README with:
- [ ] migration steps
- [ ] how to run/access Assistant page
- [ ] example API calls
- [ ] Update OpenAPI/Swagger spec with new endpoints.

## 10. Final Interview Prep
- [ ] Prepare change summary (data model, API, UI, tests).
- [ ] List key files changed for walkthrough.
- [ ] Write trade-offs + future improvements (streaming, pagination, auth hardening, retries).
- [ ] Rehearse 45-min walkthrough and likely Q&A topics.
