# ICM — MushMind Project Intelligence

ICM means Interpretable Context Methodology. It is an editable project-intelligence layer: a small, human-readable set of maps, context routes and workflow contracts that helps contributors and agents understand the existing system before changing it.

ICM overlays the implementation; it does not replace it. Source code is authoritative for runtime behavior, migrations for schema evolution, product/design documents for product decisions, and tests for executable behavioral contracts.

## Outcomes
1. Locate the owner of a feature or behavior quickly.
2. Understand runtime and data dependencies before editing.
3. Load task-specific context rather than treating the entire repository as one prompt.
4. Identify likely blast radius before implementation.
5. Make validation, security review and release expectations explicit.
6. Keep context maintainable and verifiable against the repository.

## Components
- System Map: runtime topology, module ownership, data and build boundaries — SYSTEM_MAP.md.
- Context Management: root/scoped AGENTS.md and CONTEXT_INDEX.md.
- Pipeline: stage contracts from task intake to release — PIPELINE.md.
- Change Impact Analysis: impact dimensions and PR path/import report — CHANGE_IMPACT.md and scripts/icm-impact.mjs.
- API/D1 contract intelligence — scripts/icm-contract-impact.mjs and API_D1_CONTRACTS.md.
- Frontend-to-API caller mapping — scripts/icm-frontend-contract-impact.mjs.
- Contract ownership and shared-helper dependency map — docs/ICM/CONTRACT_OWNERSHIP.json and scripts/icm-ownership-impact.mjs.

## How to use
- Starting a task: read root AGENTS.md, this page, then only the areas named by CONTEXT_INDEX.md.
- Changing a domain: inspect implementation, tests and canonical design/schema documents.
- Cross-cutting change: complete the relevant CHANGE_IMPACT.md checklist and record affected Workers, API contracts, migrations, assets and user flows.
- Structural change: update the relevant map/index in the same PR.
- If context is stale: trust current code and tests, correct the ICM document and note the discrepancy.

## Authority and conflict resolution
1. Runtime behavior: current source code plus executable tests.
2. Database evolution: applied migration history and current schema.
3. Product decisions: docs/GAME_DESIGN.md and domain design docs.
4. Build/deployment: package.json, vite.config.js and Wrangler configs.
5. ICM: navigation, ownership hints, dependency summaries and process contracts only.

ICM must never silently override a source-of-truth artifact.

## Current baseline
MushMind is a JavaScript ES-module project. Browser experience is built from public/ with Vite. Backend API and Telegram integration run in src/index.js on Worker mushmind. Static frontend assets are served by mushmind-web. The frontend Worker uses a service binding to call the backend; the backend binds D1 database mushdb.

This first ICM layer changes no application runtime behavior, database schema, game rules or deployment configuration.

The ownership analyzer uses a reviewed registry, scopes direct helper references to route blocks, and only counts browser endpoint literals when passed directly to known request functions. Treat indirect wrappers and dynamic URL construction as manual-review items.
