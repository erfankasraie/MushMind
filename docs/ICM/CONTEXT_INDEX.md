# Context Index — Task-to-Source Routing

Load the smallest relevant set of context, then inspect implementation and tests. These are routing hints, not permission to skip code review.

| Task | Read first | Inspect | Validate |
|---|---|---|---|
| Product direction, game loop, economy, learning design | docs/GAME_DESIGN.md | Relevant feature modules and UI | Related tests and acceptance criteria |
| Backend API, routing, auth, Telegram, webhook | src/AGENTS.md | src/index.js, src/frontend.js, Wrangler configs | tests/worker.test.js, backend check, authorized API smoke |
| Quiz, puzzle, answers, timers | docs/GAME_DESIGN.md | src/quiz.js, src/puzzles.js, quiz/puzzle routes | tests/quiz.test.js, tests/puzzles.test.js |
| XP, coins, rewards, achievements | docs/GAME_DESIGN.md | src/progression.js, routes and migrations | tests/progression.test.js, idempotency/security review |
| Learning books, stages, chapter unlocks | docs/GAME_DESIGN.md | src/learning-path.js, src/path-progression.js, public/books/ | learning books/content/path/progression tests |
| Territory sandbox, collectibles, persistence | docs/territory/TECHNICAL_DESIGN.md | public/territory.*, backend territory routes, D1 migrations | Worker and territory tests, persistence/reward review |
| NPCs, dialogue, movement, sprites | docs/npc-system-stage-1.md | public/page-npcs.js, ambient-npcs.js, npc-personalities.js, NPC CSS, vite.config.js | tests/npc-assets.test.js, inspect build output |
| Web Game scenes and visual assets | docs/GAME_DESIGN.md, public/AGENTS.md | public/main.js, scene CSS, vite.config.js, curated assets | frontend build, page-flow and mobile checks |
| D1 schema/data migration | migrations/AGENTS.md and domain design | Ordered migrations, source queries, Wrangler D1 config | local migration validation, FK/order/data-preservation review |
| CI, build, Worker deploy, observability | docs/ICM/PIPELINE.md | package.json, workflow, Vite and both Wrangler configs | tests, check; deployment verification only if requested |
| Tests and regression coverage | tests/AGENTS.md | Existing tests and implementation under test | npm test and relevant focused tests |
| Cross-cutting feature | SYSTEM_MAP.md and CHANGE_IMPACT.md | All affected domains and consumers | Full suite, contracts, security and Worker impact |

## Canonical sources
- Product/game decisions: docs/GAME_DESIGN.md
- Territory design: docs/territory/TECHNICAL_DESIGN.md
- NPC implementation decisions: docs/npc-system-stage-1.md
- Schema history: migrations/*.sql in migration order
- API/runtime truth: current source code and tests
- Build/deploy truth: package.json, vite.config.js, Wrangler configs and Cloudflare deployment settings

## Maintenance
When a domain module, route, D1 table family, test suite, asset pipeline or Worker is added, add its owner and dependencies here and to SYSTEM_MAP.md in the same change. Remove stale entries when ownership moves.
