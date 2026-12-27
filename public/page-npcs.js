// Page-scoped NPC behavior. This module is intentionally isolated from the app startup.
// Each host owns its state machine, timers and animation loop; sprites are embedded in its HTML.
const spriteNode = document.getElementById("page-npc-sprites");
let embeddedSprites = {};
try {
  embeddedSprites = JSON.parse(spriteNode?.textContent || "{}");
} catch (error) {
  console.warn("Embedded NPC sprites could not be read:", error);
}

const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
const random = (min, max) => min + Math.random() * (max - min);
const pick = (items) => items[Math.floor(Math.random() * items.length)];
const DIRECTIONS = { down: 0, up: 1, left: 2, right: 3 };
const OBSTACLE_SELECTOR = [
  "h1", "h2", "h3", "p", "button", "a", "article", ".card",
  ".shortcut-card", ".home-territory", ".territory-map", ".daily-card",
  ".exploration-node", ".collection-item", ".profile-card", ".progress-card",
  ".achievement-card", ".forest-chapter-card", ".game-question", ".game-options"
].join(",");

function mount(host) {
  if (host.dataset.npcMounted === "1") return;

  const config = {
    family: host.dataset.npcFamily || "orc",
    variant: Number(host.dataset.npcVariant || 1),
    name: host.dataset.npcName || "همراه",
    lines: (host.dataset.npcLines || "سلام! آماده‌ای؟").split("||").filter(Boolean),
    angry: (host.dataset.npcAngry || "اوه! آروم‌تر!").split("||").filter(Boolean)
  };
  const sprite = (state) => {
    const key = `${config.family}${config.variant}_${state}`;
    const encoded = embeddedSprites[key]?.replace(/\s+/g, "");
    return encoded ? `url("data:image/png;base64,${encoded}")` : "none";
  };

  host.dataset.npcMounted = "1";
  const actor = document.createElement("button");
  actor.type = "button";
  actor.className = "page-npc";
  actor.setAttribute("aria-label", `${config.name}؛ برای تعامل لمس کن`);
  const bubble = document.createElement("span");
  bubble.className = "page-npc-bubble";
  bubble.hidden = true;
  actor.append(bubble);
  host.append(actor);

  const points = [];
  let x = 0, y = 0, target = null, lastTarget = null, walkSpeed = 31;
  let mode = "idle", direction = DIRECTIONS.down;
  let modeUntil = 0, nextDecision = 0, nextSpeech = 0, nextHop = 0;
  let animationFrame = 0, previousFrame = 0, bubbleUntil = 0;
  let hurtUntil = 0, hopUntil = 0, lastLine = "";
  let observer = null;

  const bounds = () => host.getBoundingClientRect();
  const isVisible = () => !document.hidden &&
    host.isConnected && host.getClientRects().length > 0 &&
    bounds().width > 0 && bounds().height > 0;

  function setPose(pose, facing = direction) {
    const changed = mode !== pose || direction !== facing;
    mode = pose;
    direction = facing;
    actor.dataset.state = pose;
    actor.style.backgroundImage = sprite(pose === "hurt" ? "hurt" : pose);
    actor.style.backgroundPosition = `0% ${direction * 100 / 3}%`;
    if (changed) actor.classList.toggle("is-angry", pose === "hurt");
  }

  function say(line, duration = 2600) {
    if (!line) return;
    bubble.textContent = line;
    bubble.hidden = false;
    bubbleUntil = performance.now() + duration;
  }

  function rebuildPoints() {
    const rect = bounds();
    points.length = 0;
    if (rect.width < 120 || rect.height < 120) return;

    // Measure real page content once per layout change. Test the NPC's full
    // footprint, not just its center, so it doesn't walk through text/cards.
    const obstacles = [...(host.parentElement || host).querySelectorAll(OBSTACLE_SELECTOR)]
      .filter((element) => !element.closest(".page-npc-host") && element.getClientRects().length)
      .map((element) => {
        const box = element.getBoundingClientRect();
        return {
          left: box.left - rect.left - 30,
          right: box.right - rect.left + 30,
          top: box.top - rect.top - 28,
          bottom: box.bottom - rect.top + 26
        };
      });

    const add = (px, py, force = false) => {
      const marginX = 28, marginTop = 48, marginBottom = 34;
      if (px < marginX || py < marginTop || px > rect.width - marginX || py > rect.height - marginBottom) return;
      if (!force && obstacles.some((box) =>
        px > box.left && px < box.right && py > box.top && py < box.bottom
      )) return;
      if (!points.some((point) => Math.hypot(point.x - px, point.y - py) < 42)) {
        points.push({ x: px, y: py });
      }
    };

    // Start with the same kind of perimeter routes used in the reference:
    // roam beside and below the main content rather than across the reading area.
    const stepY = Math.max(62, Math.min(92, rect.height / 7));
    for (let py = 58; py <= rect.height - 38; py += stepY) {
      add(32, py);
      add(rect.width - 32, py);
      add(rect.width * .12, py);
      add(rect.width * .88, py);
    }
    for (let px = 32; px <= rect.width - 28; px += Math.max(58, rect.width / 7)) {
      add(px, rect.height - 38);
    }

    // Some pages have cards that cover almost the entire viewport. Search a
    // coarse grid for any genuinely free floor space before using safe margins.
    if (points.length < 3) {
      const step = 58;
      for (let py = 58; py <= rect.height - 38; py += step) {
        for (let px = 30; px <= rect.width - 30; px += step) add(px, py);
      }
    }

    // Last-resort perimeter points keep the NPC alive on very dense pages.
    // These are constrained to the outer 8%/bottom strip, never the center.
    if (!points.length) {
      for (const py of [Math.max(58, rect.height * .18), rect.height * .5, rect.height - 38]) {
        add(30, py, true);
        add(rect.width - 30, py, true);
      }
      for (const px of [rect.width * .2, rect.width * .5, rect.width * .8]) {
        add(px, rect.height - 38, true);
      }
    }
  }

  function chooseDestination() {
    if (!points.length) rebuildPoints();
    const available = points.filter((point) =>
      Math.hypot(point.x - x, point.y - y) > 82 &&
      (!lastTarget || Math.hypot(point.x - lastTarget.x, point.y - lastTarget.y) > 70)
    );
    // Prefer a route with some distance, but keep a random element so movement
    // doesn't become a fixed patrol between two points.
    if (!available.length) {
      target = null;
      return false;
    }
    const ranked = available
      .map((point) => ({ point, distance: Math.hypot(point.x - x, point.y - y) }))
      .sort((a, b) => b.distance - a.distance)
      .slice(0, Math.min(5, available.length));
    target = pick(ranked).point;
    lastTarget = target;
    return true;
  }

  function faceToward(dx, dy) {
    return Math.abs(dx) > Math.abs(dy)
      ? (dx < 0 ? DIRECTIONS.left : DIRECTIONS.right)
      : (dy < 0 ? DIRECTIONS.up : DIRECTIONS.down);
  }

  function beginPause(now, duration = random(2600, 6200)) {
    target = null;
    setPose("idle", direction);
    modeUntil = now + duration;
    nextDecision = modeUntil;
  }

  function beginWalk(now) {
    if (reducedMotion || !chooseDestination()) {
      beginPause(now, random(3500, 7000));
      return;
    }
    const dx = target.x - x, dy = target.y - y;
    walkSpeed = random(32, 43);
    setPose("walk", faceToward(dx, dy));
    // Give long routes enough time to finish; don't cut every walk off at a
    // fixed timeout and leave the character stranded halfway.
    modeUntil = now + Math.max(10000, Math.hypot(dx, dy) / walkSpeed * 1000 + 3500);
  }

  function decide(now) {
    const roll = Math.random();
    if (roll < .22) {
      // A short idle/look-around beat, like the reference characters pausing
      // before deciding where to wander next.
      setPose("idle", pick([direction, DIRECTIONS.down, DIRECTIONS.left, DIRECTIONS.right]));
      modeUntil = now + random(1200, 2600);
      nextDecision = modeUntil;
      return;
    }
    if (roll < .34) {
      setPose("idle", pick(Object.values(DIRECTIONS)));
      modeUntil = now + random(700, 1500);
      nextDecision = modeUntil;
      return;
    }
    beginWalk(now);
  }

  function update(now, delta) {
    if (mode === "hurt") {
      if (now >= hurtUntil) beginPause(now, random(2600, 4800));
      return;
    }

    if (mode === "walk" && target) {
      const dx = target.x - x;
      const dy = target.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance < 4 || now >= modeUntil) {
        const arrived = distance < 4;
        if (arrived) {
          x = target.x;
          y = target.y;
        }
        beginPause(now, arrived ? random(2800, 6200) : random(1800, 3200));
      } else {
        const step = Math.min(distance, walkSpeed * delta);
        x += dx / distance * step;
        y += dy / distance * step;
        const facing = faceToward(dx, dy);
        if (direction !== facing) setPose("walk", facing);
      }
    } else if (now >= nextDecision) {
      decide(now);
    }

    if (now >= nextSpeech) {
      if (Math.random() < .58) {
        let line = pick(config.lines);
        if (config.lines.length > 1) {
          for (let attempt = 0; attempt < 4 && line === lastLine; attempt++) line = pick(config.lines);
        }
        lastLine = line;
        say(line, random(2200, 3400));
      }
      nextSpeech = now + random(19000, 33000);
    }

    if (!reducedMotion && now >= nextHop) {
      actor.classList.add("is-hop");
      hopUntil = now + 480;
      nextHop = now + random(32000, 52000);
    }
    if (hopUntil && now >= hopUntil) {
      actor.classList.remove("is-hop");
      hopUntil = 0;
    }
    if (!bubble.hidden && now >= bubbleUntil) bubble.hidden = true;
  }

  function draw() {
    actor.style.left = `${x}px`;
    actor.style.top = `${y}px`;
  }

  function tick(now) {
    animationFrame = 0;
    if (!isVisible()) {
      previousFrame = 0;
      return;
    }
    const delta = previousFrame ? Math.min(.05, (now - previousFrame) / 1000) : .016;
    previousFrame = now;
    update(now, delta);
    draw();
    animationFrame = requestAnimationFrame(tick);
  }

  function start() {
    if (!animationFrame && isVisible()) {
      previousFrame = 0;
      animationFrame = requestAnimationFrame(tick);
    }
  }

  function stop() {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    previousFrame = 0;
  }

  function onResize() {
    rebuildPoints();
    if (target) {
      const stillValid = points.some((point) => Math.hypot(point.x - target.x, point.y - target.y) < 8);
      if (!stillValid) beginPause(performance.now(), random(1800, 3200));
    }
    const rect = bounds();
    x = Math.min(Math.max(x, 30), Math.max(30, rect.width - 30));
    y = Math.min(Math.max(y, 48), Math.max(48, rect.height - 34));
    draw();
  }

  actor.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const now = performance.now();
    target = null;
    setPose("hurt", DIRECTIONS.down);
    say(pick(config.angry), 2800);
    hurtUntil = now + 720;
    modeUntil = hurtUntil;
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
    } catch { /* Telegram integration is optional. */ }
  });

  const rect = bounds();
  x = Math.max(34, Math.min(rect.width - 34, rect.width * (Math.random() < .5 ? .12 : .88)));
  y = Math.max(52, rect.height - random(70, 115));
  rebuildPoints();
  if (points.length) {
    const start = pick(points);
    x = start.x;
    y = start.y;
  }
  setPose("idle", DIRECTIONS.down);
  beginPause(performance.now(), random(2200, 4800));
  nextSpeech = performance.now() + random(5500, 9500);
  nextHop = performance.now() + random(26000, 42000);
  draw();

  window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());

  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && isVisible()) start();
      else stop();
    }, { threshold: 0.01 });
    observer.observe(host);
  } else {
    start();
  }

}

function boot() {
  document.querySelectorAll(".page-npc-host[data-page-npc]").forEach((host) => {
    try {
      mount(host);
    } catch (error) {
      console.warn("Page NPC skipped:", error);
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
