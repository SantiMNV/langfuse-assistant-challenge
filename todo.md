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
- [ ] Implement `GET /api/conversations` (list conversations for current project/user).
- [ ] Implement `GET /api/conversations/:id` (full history ordered by timestamp).
- [ ] Implement `POST /api/conversations` (create conversation + return id).
- [ ] Implement `POST /api/conversations/:id/messages`:
- [ ] Validate input and conversation ownership.
- [ ] Store user message.
- [ ] Call LLM provider.
- [ ] Store assistant reply.
- [ ] Return assistant reply payload.

## 4. Tracing
- [ ] Add trace/span around each LLM call in message endpoint.
- [ ] Include input prompt/user message in trace input.
- [ ] Include assistant output/error in trace output.

## 5. Frontend Navigation + Route
- [ ] Add “Assistant” entry to left sidebar.
- [ ] Add page/route for assistant UI.

## 6. Frontend UI
- [ ] Build conversations sidebar (list + active selection + “New Conversation”).
- [ ] Build chat pane (message list, sender styling, timestamps).
- [ ] Build message input (Enter to send, disabled/loading state).
- [ ] Add optimistic user message append.
- [ ] Append assistant response when API returns.
- [ ] Add loading and error states.
- [ ] Ensure responsive layout and keyboard accessibility.

## 7. Frontend Data Layer
- [ ] Add API client/hooks for:
- [ ] `GET /api/conversations`
- [ ] `GET /api/conversations/:id`
- [ ] `POST /api/conversations`
- [ ] `POST /api/conversations/:id/messages`
- [ ] Keep state transitions explicit (selected conversation, pending send, errors).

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
