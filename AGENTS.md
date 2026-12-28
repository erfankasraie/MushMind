# MushMind — Agent Operating Guide

Read this file before changing code.

## Orient
- Start with docs/ICM/README.md, then docs/ICM/SYSTEM_MAP.md and docs/ICM/CONTEXT_INDEX.md.
- Read the canonical product/design document for the affected domain.
- Verify every ICM claim against current code, tests and configuration; this map is navigation, not runtime authority.

## Architecture boundaries
- Backend API, authentication, game rules and authoritative state: src/ on Cloudflare Worker mushmind.
- Browser UI, page behavior, styles and static assets: public/, built by Vite into dist/ and served by mushmind-web.
- Frontend API traffic reaches the backend through the API service binding in wrangler.frontend.jsonc.
- D1 schema evolution: new additive SQL files under migrations/. Never edit an applied migration.
- Educational book source content: Markdown under public/books/. D1 stores player state/progression, not duplicate book bodies.
- Tests: tests/ using Node's built-in test runner.
- Product decisions: docs/GAME_DESIGN.md and domain-specific design docs.

## Required workflow
1. Orient: inspect current source, callers, consumers and relevant canonical docs.
2. Impact: identify affected domains, routes/API contracts, D1 tables, assets/build outputs, tests and Workers.
3. Plan: preserve existing behavior/data; pause for important architecture forks.
4. Implement: keep rendering, input, domain rules, persistence and transport concerns separated.
5. Validate: run npm test and npm run check; run npm run db:check when schema behavior changes.
6. Review security: authentication, authorization, server authority, input bounds, idempotency, secret/data exposure.
7. Release: distinguish merge, CI, Worker builds/deployments, remote migrations and live smoke tests.

## Safety
- Never expose or commit secrets, session values or private user data.
- Never trust browser-supplied identity, reward totals, correct answers, ownership or progression.
- Do not deploy, mutate Cloudflare resources or apply remote D1 migrations without explicit user authorization.
- Do not rewrite Git history or force-push without explicit authorization.
- Preserve existing category IDs, API routes and stored data unless a reviewed compatibility plan says otherwise.

## Definition of done
Implementation, tests, build validation, docs and impact notes must agree. State exactly what was tested and what remains unverified. Update ICM when ownership, dependencies, commands, deployment boundaries or canonical docs change.

## Scoped guidance
- Backend: src/AGENTS.md
- Frontend/assets: public/AGENTS.md
- D1 migrations: migrations/AGENTS.md
- Tests: tests/AGENTS.md
