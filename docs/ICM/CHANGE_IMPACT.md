# Change Impact Analysis

Use this before any change crossing a module boundary, changing a public contract, altering persistence or affecting a user-critical flow.

## Impact dimensions

| Dimension | Questions |
|---|---|
| Entry points | Which page, route, API endpoint, webhook, trigger or Worker receives the change? |
| Ownership | Which module owns the behavior? Are there duplicate implementations/shared helpers? |
| Callers/consumers | Which pages, modules, Workers, bots or external clients consume it? |
| Contracts | Does request/response shape, auth, error behavior, event payload or content schema change? |
| Persistence | Which D1 tables, indexes, constraints, migration order or existing records are affected? |
| Content | Does this touch Markdown books, quiz banks, asset manifests or product/design decisions? |
| Build/delivery | Does Vite output change? Which Worker build path filters match? Are assets copied/transformed/cached? |
| Security | Could identity, permissions, answers, rewards, inventory or private data become client-controlled/exposed? |
| Reliability | Are retries, duplicate requests, stale state, concurrency and partial failure safe? |
| UX/platform | RTL, mobile, Telegram safe areas, BackButton, haptics, low-power and accessibility? |
| Observability | Are errors diagnosable without logging secrets or sensitive user data? |
| Tests | Which tests prove intended behavior? Which integration/live checks remain? |

## Domain impact matrix

| Changed area | Likely downstream impact | Minimum review |
|---|---|---|
| src/index.js routing/auth | Both Workers' request flow, browser and Telegram clients, D1, webhook | Worker tests, auth boundaries, route smoke |
| src/quiz.js / src/puzzles.js | Sessions, question payloads, timers, scoring, boss/arena UX | Quiz/puzzle tests, answer secrecy and replay |
| src/progression.js / src/path-progression.js | XP/coins, stage locks, boss gates, achievements, player state | Progression tests, idempotency, compatibility |
| migrations/*.sql | Production D1 schema and every query touching changed tables | Local migration validation, FK checks, migration plan, remote approval |
| public/main.js / public/index.html | Navigation, all web pages, NPC hosts and API calls | Frontend build, page-flow and mobile checks |
| public/territory.* | Territory rendering/input, backend APIs, persistent state and rewards | Territory tests, stale revision, ownership/reward integrity |
| public/page-npcs.* / NPC personalities | Page lifecycle, DOM layers, movement, sprite loading, Vite output | NPC asset tests, inspect build output |
| public/books/* | Chapter content, reader pagination and stage prerequisites | Markdown/content tests and reader flow |
| vite.config.js / static assets | All frontend outputs, asset URLs, caching, frontend Worker | Build, emitted file count/signatures, frontend deploy |
| Wrangler configs / bindings | Domains, static assets, service binding, D1, observability, deployment | Wrangler dry-runs, deployed topology, live smoke |
| Product design docs | Future implementation assumptions and acceptance criteria | Cross-check active code and update context routes |

## Required impact note for cross-cutting PRs

    Affected domains:
    Entry points and consumers:
    API / data contracts:
    D1 tables and migration:
    Workers / build outputs:
    Security and idempotency:
    Tests and verification:
    Out-of-scope / not verified:

For local documentation-only changes, a full impact note is unnecessary.

## Risk classification
- Low: isolated copy/style/content change without shared contract or persistence impact.
- Medium: one domain module, page flow, asset pipeline or API response changes; bounded regression surface.
- High: auth, rewards/economy, progression locks, D1 schema, shared API contracts, Worker bindings, user data or multi-domain behavior.
- Critical: production data deletion/corruption risk, credential exposure, privilege escalation, irreversible external action or broad outage.

High and Critical changes require explicit security and compatibility review. Critical changes require a rollback/recovery plan before release.

## Confidence
Separate confirmed (directly inspected/verified), inferred (likely dependency requiring confirmation), and unknown (requires runtime observation or external configuration). Never present inferred/unknown as verified.
