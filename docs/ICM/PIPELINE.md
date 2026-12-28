# ICM Pipeline — Stage Contracts

This pipeline is a review contract, not an automation framework and not a replacement for GitHub Actions.

## Stage 0 — Intake and classification
Inputs: user request, issue or PR.
Outputs: user-visible outcome, acceptance criteria, task class (frontend, backend, data/schema, content, infrastructure, security or cross-cutting), and constraints for compatibility, data preservation, auth, performance, mobile/Telegram and release.
Gate: identify the owning domain and relevant source-of-truth docs before editing.

## Stage 1 — Context and impact
- On pull requests, CI runs the path/import analyzer plus API/D1 and frontend-to-API contract analyzers against the PR base. Reports are appended to the GitHub Actions job summary.
- Frontend analysis connects literal browser endpoint references to statically extracted backend route guards and candidate D1 tables; backend/migration changes list likely frontend callers.
- Contract ownership registry assigns each known API contract to a domain owner; helper analysis reports shared backend helpers and their candidate route consumers.
- Treat all reports as heuristics: inspect imports, callers, contracts and runtime behavior; they do not replace human impact analysis.
- Follow CONTEXT_INDEX.md.
- Inspect current code, callers, consumers and tests; do not rely on the map alone.
- Complete relevant parts of CHANGE_IMPACT.md.
- Identify affected API contracts, D1 state, static assets/build output and Workers.
Output: concise implementation plan and impact list.
Gate: cross-domain or irreversible changes require explicit design agreement before implementation.

## Stage 2 — Implementation
- Preserve established architecture and behavior outside requested scope.
- Keep backend authority for auth, game rules, answers, inventory, rewards and progression.
- Keep educational book content in repository Markdown.
- Use additive migrations; never rewrite applied migrations.
- Keep browser rendering/input separate from backend rules/persistence.
- Update ICM maps/context routes when ownership or dependency boundaries change.
Gate: no secrets, accidental production writes or unreviewed compatibility breaks.

## Stage 3 — Verification
Run broad validation before review:
    npm test
    npm run check
When schema behavior changes, also run:
    npm run db:check

Targeted checks:
- API/auth: route tests and unauthorized/invalid-input cases.
- Rewards/progression: duplicate/replay/idempotency and server-authority cases.
- D1: fresh local apply, ordering, foreign keys and data preservation.
- Frontend/assets: inspect dist/, asset URLs, mobile layout and console errors.
- Worker routing: verify service binding and both Wrangler configs when affected.

Gate: report exact commands and outcomes. Static validation is not a live smoke test.

## Stage 4 — Review and security
Review scope, unintended side effects, authz on protected routes, server-side validation, input bounds, abuse paths, SQL parameterization, migration safety, idempotency, secret/private-data exposure, RTL, responsive layout and Telegram safe areas when relevant.
Gate: unresolved high-severity issues block release.

## Stage 5 — Release
1. Merge PR to main.
2. Confirm CI result.
3. Identify affected Workers using build path filters and deployment configuration.
4. Confirm each expected build/deployment succeeded on the intended commit.
5. Apply remote D1 migrations only with explicit authorization and after checking migration status.
6. Run live smoke tests for the changed user journey and report what was actually verified.
Gate: merge, CI, build, deploy, migration and runtime verification are distinct events.

## Stage 6 — Close the loop
Update canonical docs only when product/architecture decisions changed. Update System Map and Context Index when structure changed. Record verification and known gaps in the PR; never claim unverified behavior.
