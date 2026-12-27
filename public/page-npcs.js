// Page-scoped NPC behavior. This module is intentionally isolated from the app startup.
// Each host owns its state machine, timers and animation loop; sprites are embedded in its HTML.
const SPRITE_STATES = ["idle", "walk", "run", "hurt"];
const spriteUrl = (family, variant, state) =>
  `url("/npc-sprites/${family}${variant}-${state}.png")`;

const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
const random = (min, max) => min + Math.random() * (max - min);
const pick = (items) => items[Math.floor(Math.random() * items.length)];
// Sprite-sheet rows follow the source art order: down, left, right, up.
const DIRECTIONS = { down: 0, left: 1, right: 2, up: 3 };
const PERSONALITIES = {
  orc1: { archetype: "guardian", sociability: 0.82, curiosity: 0.52, playfulness: 0.34, patience: 0.86, moods: ["cheerful", "curious", "calm"], dialogue: { cheerful: ["امروز حس می‌کنم یه اتفاق خوب در راهه!", "نگهبانی از این خونه با منه؛ البته استراحت هم جزو وظایفمه."], curious: ["اون گوشه رو دیدی؟ شاید چیزی قایم کرده باشن!", "هر روز یه راز تازه پیدا می‌شه."], calm: ["من همین‌جا مراقب اوضاع هستم.", "عجله نکن؛ ماجراجویی فرار نمی‌کنه."], interaction: ["اوه، اومدی پیش من؟ خوش اومدی رفیق!", "نگران نباش، هواتو دارم."] } },
  orc2: { archetype: "scout", sociability: 0.68, curiosity: 0.94, playfulness: 0.58, patience: 0.48, moods: ["curious", "cheerful", "restless"], dialogue: { curious: ["نقشه همیشه همه‌چیز رو نشون نمی‌ده؛ باید خودت بگردی!", "یه مسیر تازه پیدا کردم... شاید امن باشه!"], cheerful: ["بزن بریم یه جای تازه کشف کنیم!", "من برای ماجراجویی ساخته شدم!"], restless: ["اینجا زیادی ساکته... بریم یه دوری بزنیم.", "پاهای من برای ایستادن ساخته نشدن!"], interaction: ["چی پیدا کردی؟ نشونم بده!", "اگه دنبال راهی، من چندتا حدس دارم!"] } },
  orc3: { archetype: "trickster", sociability: 0.9, curiosity: 0.76, playfulness: 0.96, patience: 0.24, moods: ["playful", "cheerful", "curious"], dialogue: { playful: ["من؟ من که هیچ‌کاری نکردم! هنوز!", "یه مسابقه بدو بدو؟ قول نمی‌دم تقلب نکنم!"], cheerful: ["امروز روز خوبیه برای شیطنت!", "اگه خندیدی یعنی مأموریتم موفق بوده."], curious: ["اگه این دکمه رو بزنیم چی می‌شه؟ نه نه، شوخی کردم!", "فکر کنم یه راز کوچولو پیدا کردم."], interaction: ["هاها! غافلگیر شدی؟", "بیا یه شوخی بی‌ضرر بکنیم!"] } },
  vampire1: { archetype: "collector", sociability: 0.42, curiosity: 0.9, playfulness: 0.3, patience: 0.94, moods: ["curious", "calm", "shy"], dialogue: { curious: ["این یکی کمیابه... جزئیاتش رو ببین!", "هر چیزی یه داستان داره؛ حتی یه قارچ کوچولو."], calm: ["من عجله‌ای ندارم؛ چیزهای ارزشمند صبر می‌خوان.", "آروم نگاه کن، جزئیات مهم‌تر از سرعتن."], shy: ["من زیاد اهل شلوغی نیستم، ولی از دیدنت خوشحالم."], interaction: ["می‌خوای این کشف رو با هم بررسی کنیم؟", "این یکی رو تازه به مجموعه‌ام اضافه کردم."] } },
  vampire2: { archetype: "analyst", sociability: 0.58, curiosity: 0.7, playfulness: 0.42, patience: 0.98, moods: ["calm", "curious", "cheerful"], dialogue: { calm: ["همه‌چیز رو می‌شه با کمی دقت بهتر فهمید.", "من اعداد رو دوست دارم؛ هیچ‌وقت بی‌دلیل حرف نمی‌زنن."], curious: ["روند پیشرفتت جالبه؛ ببینیم بعدش چی می‌شه.", "یه الگو پیدا کردم، ولی هنوز مطمئن نیستم."], cheerful: ["آمار امروزت بهتر شده؛ این یعنی پیشرفت!", "بهت افتخار می‌کنم؛ حتی اگه نمودارم حسودیش بشه!"], interaction: ["آمار تازه‌ای داری؟ مشتاقم ببینم!", "بیا پیشرفتت رو با هم مرور کنیم."] } },
  vampire3: { archetype: "mentor", sociability: 0.72, curiosity: 0.82, playfulness: 0.22, patience: 0.9, moods: ["thoughtful", "curious", "encouraging"], dialogue: { thoughtful: ["گاهی بهترین جواب، بعد از یک مکث کوتاه پیدا می‌شه.", "دانایی فقط حفظ کردن نیست؛ پرسیدن هم هست."], curious: ["این سؤال یه نکتهٔ پنهان داره؛ پیداش کردی؟", "از جواب‌های تازه نترس؛ اشتباه هم راهنماست."], encouraging: ["قدم بعدی رو بردار؛ من بهت ایمان دارم.", "هر مرحله‌ای که می‌گذرونی، قوی‌تر می‌شی."], interaction: ["اگر خواستی، با هم مسئله رو حل می‌کنیم.", "من اینجام تا راهنمایی‌ات کنم، نه اینکه جواب رو لو بدم!"] } }
};
const SPAWN_ZONE_BY_PAGE = { home: { x: [0.68, 0.92], y: [0.58, 0.86] }, world: { x: [0.06, 0.28], y: [0.28, 0.76] }, quests: { x: [0.68, 0.94], y: [0.58, 0.9] }, collection: { x: [0.68, 0.92], y: [0.24, 0.62] }, profile: { x: [0.08, 0.3], y: [0.24, 0.62] }, game: { x: [0.66, 0.92], y: [0.62, 0.88] }, auth: { x: [0.08, 0.28], y: [0.62, 0.88] } };
const MOOD_FACTORS = { cheerful: 1.2, curious: 1.08, calm: 0.82, shy: 0.48, restless: 1.16, playful: 1.28, thoughtful: 0.72, encouraging: 1.12 };
const weightedPick = (options) => { const total = options.reduce((sum, item) => sum + item.weight, 0); let roll = Math.random() * total; for (const item of options) { roll -= item.weight; if (roll <= 0) return item.value; } return options[options.length - 1].value; };
function mount(host) {
  if (host.dataset.npcMounted === "1") return;

  const config = {
    family: host.dataset.npcFamily || "orc",
    variant: Number(host.dataset.npcVariant || 1),
    name: host.dataset.npcName || "همراه",
    lines: (host.dataset.npcLines || "سلام! آماده‌ای؟").split("||").filter(Boolean),
    angry: (host.dataset.npcAngry || "اوه! آروم‌تر!").split("||").filter(Boolean),
    page: host.dataset.pageNpc || "home"
  };
  const personality = PERSONALITIES[config.family + config.variant] || PERSONALITIES.orc1;
  const sprite = (state) => spriteUrl(config.family, config.variant, state);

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
  let x = 0, y = 0, target = null, lastTarget = null, walkSpeed = 31, spawned = false;
  let mode = "idle", direction = DIRECTIONS.down;
  let mood = pick(personality.moods), nextMoodChange = 0;
  let modeUntil = 0, nextDecision = 0, nextSpeech = 0, nextHop = 0;
  let animationFrame = 0, previousFrame = 0, bubbleUntil = 0;
  let hurtUntil = 0, hopUntil = 0, lastLine = "";
  let poseStartedAt = 0;
  let observer = null;

  const bounds = () => host.getBoundingClientRect();
  const isVisible = () => !document.hidden &&
    host.isConnected && host.getClientRects().length > 0 &&
    bounds().width > 0 && bounds().height > 0;

  function frameCountFor(pose) {
    if (pose === "idle") return 4;
    if (pose === "walk") return 6;
    if (pose === "run") return 8;
    if (pose === "hurt") return config.family === "vampire" ? 4 : 6;
    return 1;
  }

  function setPose(pose, facing = direction) {
    const changed = mode !== pose || direction !== facing;
    mode = pose;
    direction = facing;
    actor.dataset.state = pose;
    actor.dataset.mood = mood;
    actor.style.backgroundImage = sprite(pose === "hurt" ? "hurt" : pose);
    actor.style.backgroundSize = `${frameCountFor(pose) * 72}px 288px`;
    if (changed) {
      poseStartedAt = performance.now();
      actor.classList.toggle("is-angry", pose === "hurt");
    }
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
    if (rect.width < 100 || rect.height < 100) return;

    // Page companions roam independently; route selection does not inspect
    // headings, cards, buttons, text or any other page content.
    const marginX = Math.min(48, Math.max(28, rect.width * 0.06));
    const marginY = Math.min(64, Math.max(44, rect.height * 0.07));
    const usableWidth = Math.max(1, rect.width - marginX * 2);
    const usableHeight = Math.max(1, rect.height - marginY * 2);
    const columns = Math.max(3, Math.min(8, Math.floor(usableWidth / 105)));
    const rows = Math.max(3, Math.min(9, Math.floor(usableHeight / 100)));

    // Scatter destinations over the whole page, including content areas.
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const px = marginX + usableWidth * column / columns + random(-18, 18);
        const py = marginY + usableHeight * row / rows + random(-16, 16);
        if (!points.some((point) => Math.hypot(point.x - px, point.y - py) < 52)) {
          points.push({
            x: Math.max(36, Math.min(rect.width - 36, px)),
            y: Math.max(44, Math.min(rect.height - 44, py))
          });
        }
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
    walkSpeed = random(32, 43) * (0.88 + personality.patience * 0.2);
    setPose("walk", faceToward(dx, dy));
    // Give long routes enough time to finish; don't cut every walk off at a
    // fixed timeout and leave the character stranded halfway.
    modeUntil = now + Math.max(10000, Math.hypot(dx, dy) / walkSpeed * 1000 + 3500);
  }

  function moodLines(kind = mood) { return [...(personality.dialogue[kind] || []), ...(kind === "interaction" ? [] : config.lines)]; }
  function decide(now) {
    const socialWeight = personality.sociability * (MOOD_FACTORS[mood] || 1);
    const action = weightedPick([
      { value: "wander", weight: 0.38 + personality.curiosity * 0.34 + (mood === "restless" ? 0.22 : 0) },
      { value: "pause", weight: 0.18 + personality.patience * 0.22 + (mood === "calm" || mood === "thoughtful" ? 0.18 : 0) },
      { value: "look", weight: 0.12 + personality.curiosity * 0.16 },
      { value: "speak", weight: 0.06 + socialWeight * 0.2 },
      { value: "play", weight: 0.02 + personality.playfulness * (mood === "playful" ? 0.34 : 0.12) }
    ]);
    if (action === "speak" || action === "play") {
      const lines = moodLines(); if (lines.length) say(pick(lines), random(2200, 3400));
      if (action === "play" && !reducedMotion) { actor.classList.add("is-hop"); hopUntil = now + 480; }
      beginPause(now, random(1600, 3600)); return;
    }
    if (action === "look") { setPose("idle", pick(Object.values(DIRECTIONS))); modeUntil = now + random(900, 2100); nextDecision = modeUntil; return; }
    if (action === "pause") { setPose("idle", pick([direction, DIRECTIONS.down, DIRECTIONS.left, DIRECTIONS.right])); modeUntil = now + random(1600, 4200); nextDecision = modeUntil; return; }
    beginWalk(now);
  }
  function refreshMood(now) { if (now < nextMoodChange) return; mood = pick(personality.moods); actor.dataset.mood = mood; nextMoodChange = now + random(22000, 42000); }

  function update(now, delta) {
    refreshMood(now);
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
      const socialChance = Math.min(0.9, personality.sociability * (MOOD_FACTORS[mood] || 1));
      if (Math.random() < socialChance) {
        const lines = moodLines(); let line = pick(lines.length ? lines : config.lines);
        if (lines.length > 1) for (let attempt = 0; attempt < 4 && line === lastLine; attempt++) line = pick(lines);
        lastLine = line; say(line, random(2200, 3400));
      }
      nextSpeech = now + random(19000, 33000) / (0.72 + personality.sociability * 0.55);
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

  function spawnInZone() {
    const rect = bounds();
    if (rect.width < 100 || rect.height < 100) return false;
    const zone = SPAWN_ZONE_BY_PAGE[config.page] || personality.spawnZone;
    const minX = Math.max(36, rect.width * zone.x[0]), maxX = Math.min(rect.width - 36, rect.width * zone.x[1]);
    const minY = Math.max(48, rect.height * zone.y[0]), maxY = Math.min(rect.height - 44, rect.height * zone.y[1]);
    x = random(Math.min(minX, maxX), Math.max(minX, maxX));
    y = random(Math.min(minY, maxY), Math.max(minY, maxY));
    rebuildPoints();
    spawned = true;
    return true;
  }

  function draw(now = performance.now()) {
    const frames = frameCountFor(mode);
    const frameMs = mode === "idle" ? 260 : mode === "run" ? 90 : mode === "hurt" ? 115 : 135;
    const elapsedFrames = Math.floor((now - poseStartedAt) / frameMs);
    const frame = mode === "hurt" ? Math.min(frames - 1, elapsedFrames) : elapsedFrames % frames;
    actor.style.backgroundPosition = `${-frame * 72}px ${-direction * 72}px`;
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
    draw(now);
    animationFrame = requestAnimationFrame(tick);
  }

  function start() {
    if (!animationFrame && isVisible()) {
      if (!spawned) spawnInZone();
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
    if (!spawned) { spawnInZone(); draw(); return; }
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
    const friendly = Math.random() < personality.sociability * (MOOD_FACTORS[mood] || 1);
    if (friendly) {
      mood = personality.playfulness > 0.65 ? "playful" : "cheerful"; actor.dataset.mood = mood;
      setPose("idle", direction);
      const responses = [...(personality.dialogue.interaction || []), ...config.lines];
      say(pick(responses), random(2600, 3800));
      if (personality.playfulness > 0.55 && !reducedMotion) { actor.classList.add("is-hop"); hopUntil = now + 480; }
      beginPause(now, random(2200, 4200));
    } else { setPose("hurt", DIRECTIONS.down); say(pick(config.angry), 2600); hurtUntil = now + 720; modeUntil = hurtUntil; }
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
    } catch { /* Telegram integration is optional. */ }
  });

  spawnInZone();
  setPose("idle", DIRECTIONS.down);
  beginPause(performance.now(), random(2200, 4800));
  nextMoodChange = performance.now() + random(22000, 42000);
  actor.dataset.mood = mood;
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
