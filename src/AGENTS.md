# Backend Worker Guidance

Read root AGENTS.md and docs/ICM/SYSTEM_MAP.md first.

- src/index.js is the backend Worker entry and central API/auth orchestration point. Trace route handlers and imported domain helpers before changing behavior.
- Keep quiz.js, puzzles.js, progression.js, path-progression.js and learning-path.js focused. Avoid duplicating game rules in route handlers or browser code.
- Backend is authoritative for identity, authorization, correct answers, XP/coins, rewards, inventory, progression and persistent territory changes.
- Preserve both auth paths: Telegram Mini App initData and long-lived browser OIDC session. Verify route-specific auth requirements.
- Use parameterized D1 queries. Validate client input and enforce ownership server-side.
- Retriable mutations and reward grants must be idempotent.
- Do not return correct answers or internal secrets before the game flow permits them.
- For API/domain behavior changes, add/update tests under tests/; run npm test and npm run check:backend.
- For schema changes, read migrations/AGENTS.md and the domain design doc.
- Do not deploy or apply remote migrations without explicit user authorization.
