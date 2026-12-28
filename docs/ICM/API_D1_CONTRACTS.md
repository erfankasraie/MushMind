# API & D1 Contract Intelligence

## Current source-of-truth boundaries
- API runtime implementation: `src/index.js`.
- Frontend API callers: `public/` and `src/frontend.js`.
- D1 schema evolution: ordered SQL files in `migrations/`.
- Database binding/configuration: `wrangler.jsonc`.
- Executable validation: `tests/`, `npm test`, `npm run check`.

## Automated extraction
`scripts/icm-contract-impact.mjs` builds a read-only report from the current checkout:
1. Finds API route guards based on `url.pathname` in `src/index.js`.
2. Associates each route block with table names referenced by SQL-like statements (`FROM`, `JOIN`, `INSERT INTO`, `UPDATE`, `DELETE FROM`, `REFERENCES`).
3. Reads migration DDL to identify created, altered, dropped and indexed tables.
4. For migrations changed in the PR, lists API route blocks that reference those tables.
5. For a change to `src/index.js`, lists the route inventory and D1 tables that require contract review.

Run locally with `npm run icm:contracts`; pass `--base origin/main --head HEAD` to compare a branch with main. CI publishes the report in the PR job summary.

## Human review contract
For every API change:
- Check frontend callers and request/response compatibility.
- Check browser-session, Telegram Mini App, Telegram Widget/OIDC and same-origin authorization paths as applicable.
- Check player ownership constraints and input validation.
- Check status codes, error shapes, caching and idempotency.

For every D1 change:
- Check migration ordering, backfill/default behavior and rollback/recovery plan.
- Check foreign keys, indexes, uniqueness constraints and query predicates.
- Check all API consumers listed by ICM plus indirect helper queries.
- Preserve player data and avoid applying production migrations from analysis workflows.

## Known limitations
This is deliberately static and heuristic, not a full SQL parser or runtime trace. It may miss SQL assembled in helpers, dynamic identifiers, indirect D1 access and route logic delegated outside a route block; shared helper calls may also cause over-attribution. It never queries D1, applies migrations, modifies production data or deploys Workers. Source code, schema and tests remain authoritative.
