# MushMind NPC System — Stage 1

## Decisions
- Spawn policy: each character starts at a randomized point inside a page-specific preferred zone. Once spawned, movement can roam across the full host bounds.
- Brain: hybrid utility/weighted behavior selection. Deterministic state transitions remain local and inexpensive; personality traits and mood modify action weights.
- Social behavior: sociability and current mood control spontaneous dialogue and responses to player interaction. NPC-to-NPC conversations are deferred because the current page structure mounts one companion per visible page host.
- Persistence: mood and behavior are session-local in this stage. No D1 writes or new backend services.

## Runtime modules
- `public/npc-personalities.js`: archetypes, temperament, mood sets, dialogue pools and page spawn zones.
- `public/page-npcs.js`: movement, mood transitions, weighted behavior selection, player interaction and animation state.
- `public/npc-sprites/*.png.b64`: source payloads separated from HTML. Vite validates and decodes these into actual PNG files during the frontend build.
- `vite.config.js`: emits 24 validated PNGs into `dist/npc-sprites`; Cloudflare Worker Static Assets serves them under `/npc-sprites/*.png`.

## Stage 1 behavior loop
1. Wait until the page host is visible and has usable dimensions.
2. Randomize the initial position inside that page/character spawn zone.
3. Choose between wandering, pausing, looking around, speaking or playing.
4. Re-evaluate mood periodically; mood and temperament affect movement, speech frequency and social response.
5. On player interaction, select a friendly or defensive response using the character sociability and current mood.

## Asset delivery verification
- `index.html` must not contain the `page-npc-sprites` JSON payload or inline PNG data URLs.
- The build must find exactly 24 source payloads and validate each PNG signature.
- The build must write 24 real PNG files to `dist/npc-sprites` before Wrangler deploys the frontend Worker.
- The test suite checks the source payload count, PNG signatures and build emission code.

## Next stage
- Add multi-character casts to scenes before implementing NPC-to-NPC conversations.
- Add event-specific memory and player relationship state only after the scene interaction model is defined.
