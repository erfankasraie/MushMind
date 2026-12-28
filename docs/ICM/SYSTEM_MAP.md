# MushMind System Map

This is a navigation map, not a substitute for inspecting implementation. Verify paths and bindings before relying on it.

## Runtime topology

    Player (browser / Telegram Mini App)
       |
       v
    Frontend Worker: mushmind-web
       |-- serves Vite dist/ static assets
       |
       +-- API service binding
               |
               v
          Backend Worker: mushmind
             |-- D1 binding DB -> mushdb
             |-- Telegram Login / Mini App auth / bot webhook

- Frontend Worker config: wrangler.frontend.jsonc; entry src/frontend.js; assets from dist/; service binding API -> mushmind.
- Backend Worker config: wrangler.jsonc; entry src/index.js; D1 binding DB -> mushdb.
- Build: vite.config.js uses public/ as root and emits dist/. It also validates/decodes NPC sprite sources and copies selected Web Game art and magic-book assets.
- Deployment scripts are separate: deploy:backend and deploy:frontend; npm run deploy runs both.

## Repository ownership map

| Path | Responsibility | Main consumers |
|---|---|---|
| src/index.js | Backend Worker entry, routing, auth, API orchestration, Telegram webhook | D1, Telegram, backend domain modules |
| src/frontend.js | Frontend Worker entry, static asset and API request boundary | dist/, API service binding |
| src/quiz.js | Quiz domain logic | Backend routes, quiz tests |
| src/puzzles.js | Puzzle domain logic | Backend routes, puzzle tests |
| src/progression.js | Player progression and reward rules | Backend routes, progression tests, D1 |
| src/path-progression.js | Learning stage/path progression | Backend routes, path tests, D1 |
| src/learning-path.js | Learning content/path helpers | Learning routes and tests |
| public/index.html | Main app document and page shells | Browser runtime and styles |
| public/main.js | Main browser app, navigation and page behavior | Backend API, styles and assets |
| public/styles.css | Global visual system | Web app pages |
| public/web-game-scenes.css and web-game-exploration.css | Web Game scene presentation | Main app and scene markup |
| public/learning-adventure.css | Learning path/game presentation | Learning pages |
| public/territory.html, territory.js, territory.css | Territory sandbox experience | Backend territory API, canvas/UI assets |
| public/ambient-npcs.js, page-npcs.js, npc-personalities.js and related CSS | Page-specific NPC behavior and personality | Page hosts, sprite assets |
| public/books/ | Markdown educational book source content | Vite copy, book reader |
| public/assets/, public/art/, public/npc-sprites/ | Game art, boss art, UI art and NPC sprite sources | Vite build and frontend Worker |
| migrations/ | Ordered D1 schema/data migrations | D1 and Wrangler migration commands |
| tests/ | Node test suite | Domain modules, Worker and build behavior |
| docs/GAME_DESIGN.md | Canonical product/game design decisions | Product and feature implementation |
| docs/territory/TECHNICAL_DESIGN.md | Territory technical boundaries and roadmap | Territory implementation |
| docs/npc-system-stage-1.md | NPC decisions and asset pipeline | NPC runtime and Vite plugin |
| .github/workflows/validate.yml | PR/push validation | npm scripts, Node 22 |

## Request flow
1. Browser or Telegram Mini App loads static content from mushmind-web.
2. Frontend Worker serves built assets and forwards API traffic through API service binding to mushmind.
3. Backend routes authenticate browser sessions or Telegram Mini App initData as appropriate.
4. Backend validates request intent and game rules, reads/writes D1, and returns client-safe data.
5. Browser renders state; it is never authoritative for identity, rewards, answer correctness, inventory or progression.

Inspect src/frontend.js, src/index.js and both Wrangler configs before changing routing, auth or service bindings.

## Data and content boundaries
- D1: player identity/profile, sessions, quiz and progression state, rewards, collections, territory persistence and other player-specific mutable state.
- Repository Markdown: educational book content under public/books/; do not duplicate book bodies into D1.
- Static assets: shipped through Vite dist/. Since vite.config.js sets publicDir false, inspect explicit copy/transform behavior; not every source file is automatically copied.
- Secrets: local .dev.vars or Cloudflare secrets; never source-controlled.

## Validation graph
- npm test -> node --test (tests/*.test.js).
- npm run check -> backend syntax check, Vite frontend build, Wrangler dry-run for both Worker configs.
- npm run db:check -> local D1 migrations only.
- npm run deploy -> backend deploy followed by frontend deploy.
- CI runs npm test, local D1 migration validation and npm run check.

## Cautions
- Frontend-only changes may require mushmind-web; backend changes require mushmind; shared contracts/config may require both. Confirm Cloudflare build path filters before release.
- Successful build/dry-run is not proof of live runtime correctness.
- Production D1 migrations are a separate operational action.
- Territory design may describe proposed models; distinguish proposed architecture from shipped behavior.
- NPC sprite source files are Base64-encoded PNG payloads and are decoded into actual PNG outputs during frontend build.

## Contract ownership and shared helper map

The reviewed endpoint-to-domain ownership registry is `docs/ICM/CONTRACT_OWNERSHIP.json`. It records the responsible domain, Worker boundary and known browser caller files. `scripts/icm-ownership-impact.mjs` checks route coverage and reports shared backend helper consumers. Update the registry alongside route or module ownership changes; source code remains authoritative.
