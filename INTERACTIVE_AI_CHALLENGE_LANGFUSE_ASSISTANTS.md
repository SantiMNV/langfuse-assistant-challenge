# Interactive AI Challenge - Langfuse + “Assistants”

Langfuse is an open-source platform for engineering and monitoring large language model
(LLM) applications, providing trace visualization, analytics, and integration tools. This challenge
asks you to extend the Langfuse codebase by adding an “Assistant” chat interface—mimicking
a minimal ChatGPT experience—so candidates can demonstrate full-stack skills, from data
modeling and API design to React frontend implementation.
Timebox: ~5 hours

## 📦 1. Setup & Context

1. Repository: Clone the Langfuse monorepo:
   https://github.com/langfuse/langfuse
2. Local Installation: Follow existing docs to install dependencies, start backend &
   frontend, and load seed data (optional).

## ✨ 2. Feature Overview: “Assistants”

Add a new page under the left sidebar called Assistant. This page should:
- Present a ChatGPT-style chat interface.
- Use a single, predefined assistant configuration (e.g., "Default GPT").
- Store and retrieve conversation history from the database.

## 🔧 3. Tasks & Requirements

### A. Data Model & Backend

1. Database Schema:
   - No assistants table needed; assume one default assistant.
   - Create conversations table: id, user_id, started_at.
   - Create messages table: id, conversation_id, sender (user | assistant),
     content, timestamp.

2. Migrations: Add new SQL migrations or Prisma schema updates.
3. API Endpoints (Express controllers / routers):
   - GET /api/conversations (list all previous conversations for the
     project/user).
   - GET /api/conversations/:id (full message history for a conversation).
   - POST /api/conversations (start a new conversation and return its id).
   - POST /api/conversations/:id/messages (append a new user message,
     invoke LLM API, then store and return assistant’s reply).

4. External LLM Integration:
   - Use any public API (OpenAI, Gemini) via existing HTTP client.
   - On POST /messages, forward user input to the model and store both user and
     assistant messages.
5. Trace the inputs and outputs
   - Leverage the application’s trace API to trace the input and output of each call
6. Tests: Add backend tests for key endpoints: conversation listing, history retrieval,
   message posting and storage.

### B. Frontend (React / Next.js)

1. Sidebar Navigation:
   - Add a new entry “Assistant” alongside existing pages.
2. Conversation List Sidebar:
   - Fetch GET /api/conversations; display a list of past conversations (e.g., by
     start date).
   - Clicking a conversation loads its history.
   - Include a “New Conversation” button at the top.
3. Chat View:
   - Main pane: chat window showing messages in order, distinguishing user vs
     assistant.
   - Input box at the bottom to type and send a new message.
   - On send: POST /api/conversations/:id/messages, optimistically append
     user message, then append assistant’s reply when received.
   - Show loading indicator while waiting for assistant response.
4. State & API Layer:
   - Use existing React hooks or context for HTTP calls, loading and error states.
   - Follow the project’s styling conventions (CSS modules or Tailwind).
5. Styling & UX:
   - Responsive layout with sidebar + main pane.
   - Keyboard accessibility (focus input; Enter to send).
   - Display timestamps on messages.
6. Frontend Tests:
   - Add a basic UI test covering starting a conversation, sending a message, and
     rendering responses.

## 📄 4. Documentation

- README: Update or extend to cover:
  - Database migrations.
  - How to run and access the Assistant page.
  - Example API calls for creating conversations and sending messages.
- API Spec: Update any OpenAPI or Swagger definitions with these new endpoints.

## 🚚 5. Deliverables

- No code submission required, however be prepared to share and explain code during
  the technical interview
- Prepare a clear, well-written README that:
  - Summarizes the changes made (data model, API endpoints, frontend
    components).
  - Explains how to run the feature locally and test it.
  - Outlines any decisions, trade‐offs, and future improvements.
- 45‐Minute Walkthrough: Be ready to present and discuss your implementation in a
  45‐minute session, including:
  - Repo structure and key files you modified.
  - How the backend and frontend integrate.
  - Testing strategy and any challenges you encountered.
- 45‐Minute Q&A: Open discussion to cover:
  - Key design decisions and rationale
  - Error handling and edge-case considerations
  - Performance, scalability, and optimization thoughts
  - Suggestions for future features and improvements

## ✅ 6. Evaluation Criteria

- Fit & Patterns: Alignment with existing code conventions and architecture.
- Full‐Stack Integration: Smooth backend ↔ frontend communication.
- React Craftsmanship: Clean components; state management; error/loading UX.
- API Design & Testing: RESTful endpoints; validation; test coverage.
- Documentation & DX: Clarity of setup; ease of running & testing feature.
- UX Excellence: Accessibility; responsiveness; visual polish.
