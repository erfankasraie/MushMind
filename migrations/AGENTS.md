# D1 Migration Guidance

Read root AGENTS.md, the relevant domain design doc and migration history before changing schema.

- Add a new, monotonically ordered migration file; never edit a migration that may have been applied.
- Keep migrations additive and safe for existing player data. Prefer explicit backfills and constraints only after checking legacy rows.
- D1 is bound as DB to backend Worker mushmind; database name is mushdb. Confirm current Wrangler configuration rather than copying old IDs.
- Use npm run db:check for local validation. npm run db:status reads remote status; npm run db:remote mutates production and requires explicit user authorization.
- Review all source queries touching changed tables, indexes, constraints and foreign keys.
- Consider retries, duplicate requests, transaction boundaries and idempotency for state/reward writes.
- Never store educational Markdown book bodies in D1; they remain repository content under public/books/.
- Report whether a migration was authored, locally applied or remotely applied. These are different states.
