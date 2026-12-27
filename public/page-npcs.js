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
    const encoded = embeddedSprites[key]?.replace(/\\s+/g, "");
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
  let x = 0, y = 0, target = null;
  let mode = "idle", direction = DIRECTIONS.down;
  let modeUntil = 0, nextDecision = 0, nextSpeech = 0, nextHop = 0;
  let animationFrame = 0, previousFrame = 0, bubbleUntil = 0;
  let hurtUntil = 0, hopUntil = 0, lastLine = "";
  let observer = null, disposed = false;

  const bounds = () => host.getBoundingClientRect();
  const isVisible = () => !disposed && !document.hidden &&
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

    const obstacles = [...(host.parentElement || host).querySelectorAll(OBSTACLE_SELECTOR)]
      .filter((element) => !element.closest(".page-npc-host") && element.getClientRects().length)
      .map((element) => {
        const box = element.getBoundingClientRect();
        return {
          left: box.left - rect.left - 20,
          right: box.right - rect.left + 20,
          top: box.top - rect.top - 24,
          bottom: box.bottom - rect.top + 20
        };
      });

    const add = (px, py) => {
      if (px < 30 || py < 48 || px > rect.width - 30 || py > rect.height - 34) return;
      if (obstacles.some((box) => px > box.left && px < box.right && py > box.top && py < box.bottom)) return;
      if (!points.some((point) => Math.hypot(point.x - px, point.y - py) < 48)) {
        points.push({ x: px, y: py });
      }
    };

    // Prefer the page margins and lower corners; avoid crossing the main reading area.
    for (const py of [rect.height * .28, rect.height * .52, rect.height * .76, rect.height - 48]) {
      add(38, py);
      add(rect.width - 38, py);
    }
    for (const px of [rect.width * .12, rect.width * .88]) {
      add(px, rect.height - 48);
    }

    // If the page is dense, use the safest available lower-edge positions.
    if (!points.length) {
      add(36, rect.height - 42);
      add(rect.width - 36, rect.height - 42);
    }
  }

  function chooseDestination() {
    if (!points.length) rebuildPoints();
    const available = points.filter((point) => Math.hypot(point.x - x, point.y - y) > 65);
    target = available.length ? pick(available) : null;
    return Boolean(target);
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
    setPose("walk", faceToward(dx, dy));
    modeUntil = now + 14000;
  }

  function decide(now) {
    // A real pause always separates two walks. The NPC is not assigned a new
    // destination on every animation frame.
    const roll = Math.random();
    if (roll < .24) {
      setPose("idle", pick([direction, DIRECTIONS.down, DIRECTIONS.left, DIRECTIONS.right]));
      modeUntil = now + random(1100, 2600);
      nextDecision = modeUntil;
      return;
    }
    if (roll < .39) {
      setPose("idle", pick(Object.values(DIRECTIONS)));
      modeUntil = now + random(700, 1500);
      nextDecision = modeUntil;
      return;
    }
    beginWalk(now);
  }

  function update(now, delta) {
    if (mode === "hurt") {
      if (now >= hurtUntil) beginPause(now, random(2800, 5200));
      return;
    }

    if (mode === "walk" && target) {
      const dx = target.x - x;
      const dy = target.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance < 4 || now >= modeUntil) {
        beginPause(now, random(2800, 6500));
      } else {
        const speed = random(27, 35);
        const step = Math.min(distance, speed * delta);
        x += dx / distance * step;
        y += dy / distance * step;
        const facing = faceToward(dx, dy);
        if (direction !== facing) setPose("walk", facing);
      }
    } else if (now >= nextDecision) {
      decide(now);
    }

    if (now >= nextSpeech) {
      // Ambient chatter is occasional, not a metronome. Some cycles stay silent.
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
  setPose("idle", DIRECTIONS.down);
  beginPause(performance.now(), random(2200, 4800));
  nextSpeech = performance.now() + random(5500, 9500);
  nextHop = performance.now() + random(26000, 42000);
  draw();

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("scroll", onResize, { passive: true });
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

  // A page may be removed during SPA navigation; release its observer and loop.
  const removalObserver = new MutationObserver(() => {
    if (!host.isConnected) {
      disposed = true;
      stop();
      observer?.disconnect();
      removalObserver.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize);
    }
  });
  removalObserver.observe(document.body, { childList: true, subtree: true });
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
