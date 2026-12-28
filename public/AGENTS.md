# Frontend, Web Game and Static Asset Guidance

Read root AGENTS.md and docs/ICM/SYSTEM_MAP.md first.

- public/ is the Vite root; vite.config.js sets publicDir false. Do not assume every file is copied automatically. Inspect/update the explicit asset-copy pipeline when adding build-time assets.
- public/main.js and public/index.html coordinate the main app. Preserve navigation, page behavior, auth flows and API contracts.
- Browser code is a presentation/input client. Never calculate authoritative rewards, correct answers, ownership or progression.
- Frontend API traffic passes through src/frontend.js and API service binding to backend Worker mushmind. Do not create an alternate unauthenticated backend path.
- Educational book content is Markdown under public/books/; preserve RTL and right-to-left reading flow.
- NPC behavior/personality lives in page NPC modules; preserve page-specific hosts, layer ordering, movement bounds and asset paths.
- Keep pixel art crisp and test touch/mobile layouts, Telegram safe areas and page visibility behavior.
- When changing assets or Vite plugins, inspect emitted dist/ files and run npm run build:frontend plus relevant asset tests.
- Avoid loading large source asset inboxes at runtime; publish only curated, licensed, optimized assets.
