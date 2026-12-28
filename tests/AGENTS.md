# Test Suite Guidance

Read root AGENTS.md and relevant domain guidance before adding/changing tests.

- Tests use Node's built-in test runner via npm test (node --test).
- Follow existing fixtures and style; avoid dependencies for simple tests.
- Test externally observable behavior and security boundaries, not only private implementation details.
- For rewards/progression, cover duplicate/replay requests, unauthorized access and boundary conditions.
- For API changes, cover success, invalid input, unauthenticated access and ownership checks as applicable.
- For content/build changes, verify source content and actual emitted artifacts, not just filenames in source.
- Never remove/weaken regression assertions to make a change pass.
- Prefer broad integration coverage for important user journeys while keeping fast domain tests useful.
