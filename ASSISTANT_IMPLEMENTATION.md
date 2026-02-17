# Assistant Feature: Implementation, Runbook, and Walkthrough

This document summarizes the Assistant challenge implementation and how to run, test, and explain it.

## What Was Built

### Backend
- Data model:
  - `Conversation` (`id`, `user_id`, `started_at`)
  - `Message` (`id`, `conversation_id`, `sender`, `content`, `timestamp`)
  - `MessageSender` enum (`user`, `assistant`)
- API routes:
  - `GET /api/conversations`
  - `POST /api/conversations`
  - `GET /api/conversations/:id`
  - `POST /api/conversations/:id/messages`
- Behavior:
  - Authenticated user + project access validation
  - Conversation ownership enforcement
  - Message persistence (user + assistant)
  - LLM call via project connection
  - Internal tracing for LLM input/output/error

### Frontend
- Sidebar entry and route:
  - `/project/:projectId/assistant`
- Assistant page:
  - Conversation list + new conversation action
  - Message history with sender styles and timestamps
  - Input with Enter-to-send
  - Optimistic user message append
  - Assistant response append on API completion
  - Loading + error states

### Tests
- Backend tests:
  - `/Users/santimnv/code/langfuse/web/src/__tests__/assistant-conversations-api.servertest.ts`
  - Coverage: list conversations, history retrieval, message posting + persistence
- Frontend test:
  - `/Users/santimnv/code/langfuse/web/src/features/assistant/page/index.clienttest.tsx`
  - Coverage: start conversation, send message, render assistant response

## API Contract (Assistant)

Assistant endpoints are web-session authenticated internal routes:

- `GET /api/conversations?projectId=<projectId>`
  - Response: `{ conversations: [{ id, startedAt, messageCount }] }`
- `POST /api/conversations?projectId=<projectId>`
  - Response: `{ id }`
- `GET /api/conversations/:id?projectId=<projectId>`
  - Response: `{ id, startedAt, messages: [{ id, sender, content, timestamp }] }`
- `POST /api/conversations/:id/messages`
  - Body: `{ projectId, content, provider? }`
  - Response: `{ message: { id, conversationId, sender, content, timestamp } }`

Fern definition added at:
- `/Users/santimnv/code/langfuse/fern/apis/server/definition/assistant.yml`

## How To Run The Project

### Fastest full setup
```bash
pnpm run dx
```

This installs deps, prepares infra, resets DB/test DB/ClickHouse, seeds examples, and starts dev services.

### Manual setup
```bash
pnpm install
pnpm run infra:dev:up
pnpm db:migrate
pnpm db:seed:examples
pnpm run dev
```

Open Assistant in browser:
- `/project/<projectId>/assistant`

## How To Run Tests

### Assistant feature tests
```bash
pnpm --filter web test-client -- src/features/assistant/page/index.clienttest.tsx
pnpm --filter web test-sync -- src/__tests__/assistant-conversations-api.servertest.ts
```

Alternative backend command that runs only this path explicitly:
```bash
cd web
NODE_OPTIONS='--no-experimental-require-module' pnpm exec dotenv -e ../.env.test -e ../.env -- \
  jest --verbose --runInBand --config jest.config.mjs --selectProjects sync-server \
  --runTestsByPath src/__tests__/assistant-conversations-api.servertest.ts --forceExit
```

### Lint
```bash
pnpm run lint
pnpm --filter web run lint:fix
pnpm run lint
```

## Architecture Explanation

### High-level flow
1. User opens `/project/:projectId/assistant`.
2. Frontend fetches conversation list (`GET /api/conversations`).
3. User selects or creates a conversation.
4. Frontend sends message (`POST /api/conversations/:id/messages`) with optimistic UI update.
5. Backend persists user message, reconstructs history, calls LLM, persists assistant response.
6. Backend returns assistant message; frontend appends it and updates conversation count.

### Backend architecture (web app)
- Route handlers:
  - `/Users/santimnv/code/langfuse/web/src/app/api/conversations/route.ts`
  - `/Users/santimnv/code/langfuse/web/src/app/api/conversations/[id]/route.ts`
  - `/Users/santimnv/code/langfuse/web/src/app/api/conversations/[id]/messages/route.ts`
- Shared assistant server utilities:
  - `/Users/santimnv/code/langfuse/web/src/features/assistant/server/apiUtils.ts`
- Persistence:
  - Prisma models in `/Users/santimnv/code/langfuse/packages/shared/prisma/schema.prisma`

### Frontend architecture
- Assistant UI and state orchestration:
  - `/Users/santimnv/code/langfuse/web/src/features/assistant/page/index.tsx`
- API client hooks:
  - `/Users/santimnv/code/langfuse/web/src/features/assistant/page/api.ts`
- Route entry:
  - `/Users/santimnv/code/langfuse/web/src/pages/project/[projectId]/assistant.tsx`

### Tracing
- `POST /messages` wraps model calls in `instrumentAsync`.
- Captures:
  - project id + conversation id
  - user input + prompt/history payload
  - assistant output or error

## Walkthrough Notes (45 min)

### Suggested structure
1. Data model and why it is minimal (`Conversation` + `Message`).
2. API route contracts and auth/ownership checks.
3. LLM invocation path and tracing.
4. Frontend UX/state transitions (including optimistic update).
5. Test strategy and what each test validates.

### Key trade-offs
- Current message endpoint is request/response (non-streaming) for simplicity.
- Conversation list is not paginated yet.
- Message history loads whole conversation for correctness/simple API.

### Future improvements
- Streaming assistant tokens to UI (SSE/websocket).
- Pagination for conversation lists and long histories.
- Retry/backoff + provider-level timeout strategy.
- Better observability around per-provider latency and failure classes.

## Q&A Prep Notes

- Why store both user and assistant messages?
  - Enables complete replay/context and deterministic history retrieval.
- Why ownership check in message route?
  - Prevents cross-user message injection/read access.
- Why optimistic UI?
  - Faster perceived latency while preserving final persisted truth from backend.
- Why keep provider optional in message request?
  - Allows future provider routing/testing overrides without changing endpoint shape.
