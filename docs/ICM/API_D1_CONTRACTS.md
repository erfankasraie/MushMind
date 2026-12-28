# API & D1 Contract Intelligence

## Current source-of-truth boundaries
- API runtime implementation: `src/index.js`.
- Frontend API callers: tracked browser HTML/JS under `public/` and `src/frontend.js` when present.
- D1 schema evolution: ordered SQL files in `migrations/`.
- Database binding/configuration: `wrangler.jsonc`.
- Executable validation: `tests/`, `npm test`, `npm run check`.

## Automated extraction
- `scripts/icm-contract-impact.mjs` inventories static `url.pathname` route guards, associates route blocks with SQL-like table references and maps changed migration DDL tables to candidate route consumers.
- `scripts/icm-frontend-contract-impact.mjs` scans tracked browser HTML/JS for literal `/api/...` strings, records file/line and a nearby function name, then maps endpoint paths to backend route guards and route-level table references.
- Frontend changes list their API dependencies. Backend or migration changes list likely affected frontend callers and routes.
- CI appends all reports to the GitHub Actions PR job summary.

Run locally with `npm run icm:contracts -- --base origin/main --head HEAD` and `npm run icm:frontend-contracts -- --base origin/main --head HEAD`.

## Human review contract
For every API change, check frontend callers and request/response compatibility, browser-session and Telegram authentication paths, player ownership, input validation, status codes, error shapes, caching and idempotency.

For every D1 change, check migration ordering, backfill/default behavior, recovery plan, foreign keys, indexes, uniqueness, query predicates and indirect helper queries. Preserve player data and never apply production migrations from analysis workflows.

## Known limitations
These tools are static heuristics, not AST/type analysis or runtime traces. They may miss endpoint paths assembled from constants or concatenation, indirect wrapper calls, computed route identifiers, SQL assembled in helpers and indirect D1 access. Route prefix matching can over- or under-attribute consumers; nearby function names are hints, not a call graph. Inspect source and tests before relying on a report. The analyzers do not call the API, query D1, apply migrations, modify production data or deploy Workers.

## Ownership and shared helpers

- Explicit API contract owners, frontend entry points and domain-module owners live in `docs/ICM/CONTRACT_OWNERSHIP.json`.
- `scripts/icm-ownership-impact.mjs` compares the registry with extracted backend route guards, resolves imported helper symbols to their owning modules, traces candidate helper calls from route blocks and lists shared helpers consumed by multiple routes.
- Update the registry in the same change whenever an endpoint, domain module or helper responsibility moves. An unassigned route is a review gap, not an automatically inferred owner.
- The call graph is approximate static analysis. It is not a full JavaScript AST/call graph; inspect dynamic dispatch, callbacks, aliases and helpers called through shared abstractions manually.

- Browser caller extraction only treats literal `/api/...` strings passed directly as the first argument to `api()`, `fetch()` or `territoryRequest()` as call sites. String comparisons, comments and the frontend Worker `/api/` forwarding guard are not browser API callers.
- The ownership analyzer scopes direct route helper references to brace-delimited route blocks to reduce bleed-over between adjacent route branches; shared authentication guards that sit outside route branches still require explicit review.
