const SPRITE_ROOT = "/assets/game-assets/inbox/craftpix-net-363992-free-top-down-orc-game-character-pixel-art/PNG";

const NPC_CAST = [
  {
    id: "moss",
    variant: 1,
    name: "گُرگی",
    speed: 28,
    curious: true,
    angry: ["آخ! دست نزن به زره‌م!", "منو لمس کردی؟ الان قهرم!", "این پنجه‌ها واسه نوازش نیست!"]
  },
  {
    id: "grumble",
    variant: 2,
    name: "نیش‌نیش",
    speed: 23,
    curious: false,
    angry: ["هی! اول اجازه بگیر!", "گاز نگیرمت‌ها!", "اعصابم رو خط‌خطی نکن!"]
  },
  {
    id: "puff",
    variant: 3,
    name: "پوفک",
    speed: 32,
    curious: true,
    angry: ["اوه! از خواب پریدم!", "یکم آروم‌تر، کله‌خر!", "من فقط داشتم قدم می‌زدم!"]
  },
  {
    id: "sprout",
    variant: 1,
    name: "جُست‌وجو",
    speed: 36,
    curious: true,
    angry: ["وای! غافلگیرم کردی!", "منو نزن، راهنما می‌شم!", "باشه باشه، دیگه شیطونی نمی‌کنم!"]
  }
];

const PAGE_LINES = {
  home: ["اینجا خونه‌مه؛ اجاره هم نمی‌دم!", "سلام! من فقط اومدم قارچ‌ها رو کنترل کنم.", "کسی یه میان‌وعده قارچی نداره؟"],
  world: ["کدوم دنیا؟ من هنوز از این یکی نترسیدم!", "نقشه رو برعکس گرفتی یا من؟", "اون گوشه یه راز هست... شاید هم فقط یه سنگه."],
  quests: ["مأموریت؟ من مأموریتِ چرت دارم!", "پاداشش خوراکیه؟ فقط همین مهمه.", "یکی به‌جای من مأموریت روزانه رو انجام بده!"],
  collection: ["منم یه گونه‌ام؛ توی کلکسیون ثبت کن!", "این قارچه یا کلاه منه؟", "قارچ‌ها رو نشمار، باهاشون دوست شو!"],
  profile: ["سطحت رفت بالا؛ قد منم بلندتر شد؟", "سکه‌هات رو بشمر، من دست نزدم!", "یه نشان هم برای بهترین ماب لازم دارین!"],
  game: ["این سؤال از کدوم غار اومده؟", "جواب رو بلدم... فقط گزینه‌ها رو قاطی کردم.", "اگه درست جواب بدم XP قارچی می‌گیرم؟"],
  auth: ["ورود؟ من رمزمو یادم رفته.", "منم می‌تونم حساب کاربری داشته باشم؟", "قول می‌دم این بار رمز رو روی قارچ ننویسم."]
};

const CONTEXT_LINES = [
  { test: /sql|پایگاه.?داده|جدول|رکورد|کوئری|database/i, lines: ["بازم SELECT؟ یه بارم منو انتخاب کن!", "منم یه جدول دارم؛ سه‌پایه‌ست و لق می‌زنه.", "این همه رکورد؟ اسم منو هم ثبت کن!"] },
  { test: /شبکه|اینترنت|network|tcp|ip address|روتر/i, lines: ["وای‌فای اینجا وصله؟ من آنتن ندارم!", "بسته‌ها رو دیدی؟ یکی‌شون قارچ منو برد!", "من فقط توی شبکه‌های اجتماعی راه می‌رم."] },
  { test: /کد|برنامه.?نویسی|python|javascript|تابع|الگوریتم|program/i, lines: ["این کد چرا منو کامپایل نمی‌کنه؟!", "من باگ نیستم؛ یه قابلیت مخفی‌ام!", "یه حلقه دیدم، سه بار دورش دویدم!"] },
  { test: /مأموریت|quest|xp|سکه|پاداش/i, lines: ["پاداش رو بده، سؤال‌ها بعداً!", "من مأموریت جمع‌کردن خوراکی دارم.", "XP می‌خوام؛ نه نصیحت!"] },
  { test: /قارچ|جنگل|چمنزار|mushroom|forest/i, lines: ["اینجا قارچ‌ها از من هم باهوش‌ترن.", "یه قارچ دیدم که داشت منو نگاه می‌کرد!", "مراقب باش؛ بعضی قارچ‌ها قلدرن."] },
  { test: /سطح|پروفایل|level|profile|نشان|دستاورد/i, lines: ["سطحت چنده؟ من هنوز مرحله‌ی صبحانه‌ام!", "نشان افتخار من کجاست؟", "منم هر روز دارم لِوِل می‌گیرم؛ توی قد!"] }
];

const SPRITE_FILES = {
  idle: { file: "idle_without_shadow.png", frames: 4 },
  walk: { file: "walk_without_shadow.png", frames: 6 },
  run: { file: "run_without_shadow.png", frames: 8 },
  hurt: { file: "hurt_without_shadow.png", frames: 6 }
};

const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
let layer;
let activeRoot = null;
let activeKey = "";
let activeLines = PAGE_LINES.home;
let waypoints = [];
let npcs = [];
let lastFrame = 0;
let lastLayoutAt = 0;
let frameHandle = 0;

const randomBetween = (min, max) => min + Math.random() * (max - min);
const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

function getSpriteUrl(npc, state) {
  const sprite = SPRITE_FILES[state] || SPRITE_FILES.idle;
  return SPRITE_ROOT + "/Orc" + npc.variant + "/Without_shadow/orc" + npc.variant + "_" + sprite.file;
}

function setNpcState(npc, state, direction = 0) {
  npc.state = state;
  npc.element.dataset.state = state;
  npc.element.style.backgroundImage = 'url("' + getSpriteUrl(npc, state) + '")';
  npc.element.style.backgroundPositionX = "0%";
  npc.element.style.backgroundPositionY = (direction * 100 / 3) + "%";
}

function showBubble(npc, message, duration = 2600) {
  if (npc.bubbleTimer) window.clearTimeout(npc.bubbleTimer);
  npc.bubble.textContent = message;
  npc.bubble.hidden = false;
  npc.bubbleTimer = window.setTimeout(() => {
    npc.bubble.hidden = true;
  }, duration);
}

function getContextLines(root) {
  const content = (root?.innerText || "").slice(0, 9000);
  const match = CONTEXT_LINES.find((entry) => entry.test.test(content));
  return match?.lines || PAGE_LINES[activeKey] || PAGE_LINES.home;
}

function getVisibleRoot() {
  const authBack = document.getElementById("auth-back");
  const gameBack = document.getElementById("game-back");
  if (authBack && !authBack.hidden) return authBack.querySelector(".auth-panel");
  if (gameBack && !gameBack.hidden) return gameBack.querySelector(".game-panel");
  return document.querySelector(".app-page:not([hidden])");
}

function getRootKey(root) {
  if (!root) return "";
  if (root.classList.contains("game-panel")) return "game";
  if (root.classList.contains("auth-panel")) return "auth";
  return root.dataset.page || "home";
}

function getNpcCount(key) {
  return ({ home: 3, world: 4, quests: 3, collection: 4, profile: 3, game: 2, auth: 1 })[key] || 2;
}

function positionLayer(root, key) {
  layer.style.position = "fixed";
  layer.style.right = "auto";
  layer.style.bottom = "auto";
  if (key === "game" || key === "auth") {
    const rect = root.getBoundingClientRect();
    layer.style.left = rect.left + "px";
    layer.style.top = rect.top + "px";
    layer.style.width = rect.width + "px";
    layer.style.height = rect.height + "px";
    layer.style.zIndex = key === "auth" ? "51" : "36";
  } else {
    layer.style.left = "0";
    layer.style.top = "calc(72px + var(--tg-content-safe-area-inset-top, 0px))";
    layer.style.bottom = "calc(92px + env(safe-area-inset-bottom, 0px))";
    layer.style.width = "100vw";
    layer.style.height = "auto";
    layer.style.zIndex = "11";
  }
}

function collectObstacles(root, bounds) {
  const selector = "h1,h2,h3,h4,p,button,a,.shortcut-card,.home-territory,.territory-map,.daily-card,.quest-encouragement,.exploration-node,.collection-item,.profile-card,.progress-card,.achievement-card,.forest-chapter-card,.magic-book-stage,.game-question,.game-options";
  return [...root.querySelectorAll(selector)].map((element) => {
    if (element.closest("#ambient-npc-layer")) return null;
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return null;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.right < bounds.left || rect.left > bounds.right || rect.bottom < bounds.top || rect.top > bounds.bottom) return null;
    return {
      left: Math.max(0, rect.left - bounds.left),
      top: Math.max(0, rect.top - bounds.top),
      right: Math.min(bounds.width, rect.right - bounds.left),
      bottom: Math.min(bounds.height, rect.bottom - bounds.top)
    };
  }).filter(Boolean);
}

function buildWaypoints(root) {
  const bounds = layer.getBoundingClientRect();
  const width = bounds.width;
  const height = bounds.height;
  if (width < 80 || height < 80) return [];
  const obstacles = collectObstacles(root, bounds);
  const points = [];
  const safe = (x, y) => {
    if (x < 24 || y < 24 || x > width - 24 || y > height - 24) return false;
    return !obstacles.some((box) => x > box.left - 19 && x < box.right + 19 && y > box.top - 19 && y < box.bottom + 19);
  };
  const add = (x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    if (safe(x, y) && !points.some((point) => Math.abs(point.x - x) < 24 && Math.abs(point.y - y) < 24)) points.push({ x, y });
  };

  obstacles.forEach((box) => {
    const centerX = (box.left + box.right) / 2;
    const centerY = (box.top + box.bottom) / 2;
    add(box.left - 34, centerY);
    add(box.right + 34, centerY);
    add(centerX, box.top - 30);
    add(centerX, box.bottom + 30);
    add(box.left - 30, box.top - 26);
    add(box.right + 30, box.bottom + 26);
  });

  for (let y = 34; y < height - 24; y += 72) {
    add(28, y);
    add(width - 28, y);
  }
  add(width * 0.22, 30);
  add(width * 0.78, 30);
  add(width * 0.22, height - 30);
  add(width * 0.78, height - 30);

  if (points.length < 3) {
    for (let y = 36; y < height - 20; y += 64) {
      points.push({ x: 25, y });
      points.push({ x: width - 25, y });
    }
  }
  return points;
}

function chooseTarget(npc) {
  if (!waypoints.length) return;
  let candidates = waypoints.filter((point) => Math.hypot(point.x - npc.x, point.y - npc.y) > 70);
  if (!candidates.length) candidates = waypoints;
  npc.target = randomItem(candidates);
}

function createNpc(character, index) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "ambient-npc";
  element.dataset.npc = character.id;
  element.setAttribute("aria-label", "شخصیت " + character.name + "؛ برای واکنش لمس کن");
  const bubble = document.createElement("span");
  bubble.className = "ambient-npc-bubble";
  bubble.hidden = true;
  element.append(bubble);
  layer.append(element);

  const npc = {
    ...character,
    index,
    element,
    bubble,
    bubbleTimer: 0,
    x: 40 + index * 36,
    y: 80 + index * 52,
    target: null,
    waitUntil: 0,
    stateUntil: 0,
    nextTalkAt: performance.now() + randomBetween(9000, 17000),
    nextJumpAt: performance.now() + randomBetween(13000, 22000),
    angry: false
  };

  element.addEventListener("pointerdown", (event) => event.stopPropagation(), { passive: true });
  element.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    npc.angry = true;
    npc.stateUntil = performance.now() + 780;
    setNpcState(npc, "hurt", 0);
    element.classList.add("is-angry", "is-jumping");
    showBubble(npc, randomItem(npc.angry), 3000);
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
    } catch { /* Optional Telegram haptics. */ }
    window.setTimeout(() => element.classList.remove("is-jumping"), 520);
  });

  setNpcState(npc, "idle", 0);
  return npc;
}

function syncActiveRoot(now) {
  const root = getVisibleRoot();
  if (!root) {
    layer.hidden = true;
    activeRoot = null;
    return;
  }
  layer.hidden = false;
  const key = getRootKey(root);
  if (root !== activeRoot || key !== activeKey) {
    activeRoot = root;
    activeKey = key;
    positionLayer(root, key);
    activeLines = getContextLines(root);
    waypoints = buildWaypoints(root);
    npcs.forEach((npc, index) => {
      npc.element.hidden = index >= getNpcCount(key);
      if (!npc.element.hidden) {
        const bounds = layer.getBoundingClientRect();
        npc.x = Math.min(bounds.width - 30, Math.max(30, npc.x));
        npc.y = Math.min(bounds.height - 30, Math.max(30, npc.y));
        npc.element.style.left = npc.x + "px";
        npc.element.style.top = npc.y + "px";
        chooseTarget(npc);
      }
    });
    lastLayoutAt = now;
  } else if (now - lastLayoutAt > 2400) {
    positionLayer(root, key);
    waypoints = buildWaypoints(root);
    activeLines = getContextLines(root);
    lastLayoutAt = now;
  }
}

function updateNpc(npc, dt, now) {
  if (npc.element.hidden) return;
  if (npc.state === "hurt") {
    if (now >= npc.stateUntil) {
      npc.angry = false;
      npc.element.classList.remove("is-angry");
      setNpcState(npc, "idle", 0);
      npc.waitUntil = now + randomBetween(500, 1400);
      chooseTarget(npc);
    }
    return;
  }

  if (now >= npc.nextTalkAt) {
    if (Math.random() < 0.72) showBubble(npc, randomItem(activeLines), 2500);
    npc.nextTalkAt = now + randomBetween(19000, 34000);
  }
  if (!reducedMotion && now >= npc.nextJumpAt) {
    npc.element.classList.add("is-jumping");
    window.setTimeout(() => npc.element.classList.remove("is-jumping"), 520);
    npc.nextJumpAt = now + randomBetween(17000, 29000);
  }

  if (now < npc.waitUntil) {
    if (npc.state !== "idle") setNpcState(npc, "idle", 0);
    return;
  }
  if (!npc.target) chooseTarget(npc);
  if (!npc.target) return;

  const dx = npc.target.x - npc.x;
  const dy = npc.target.y - npc.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) {
    npc.waitUntil = now + randomBetween(900, 2600);
    setNpcState(npc, "idle", 0);
    if (Math.random() < 0.16) showBubble(npc, randomItem(activeLines), 2100);
    chooseTarget(npc);
    return;
  }

  if (!reducedMotion) {
    const speed = npc.speed * (distance > 150 ? 1.65 : 1);
    const step = Math.min(distance, speed * dt);
    npc.x += (dx / distance) * step;
    npc.y += (dy / distance) * step;
  }

  const direction = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
  const nextState = distance > 170 ? "run" : "walk";
  if (npc.state !== nextState || npc.direction !== direction) {
    npc.direction = direction;
    setNpcState(npc, nextState, direction);
  }
  npc.element.style.left = npc.x + "px";
  npc.element.style.top = npc.y + "px";
}

function tick(now) {
  if (!document.hidden) {
    syncActiveRoot(now);
    if (activeRoot && !layer.hidden) {
      const dt = lastFrame ? Math.min(0.06, (now - lastFrame) / 1000) : 0.016;
      npcs.forEach((npc) => updateNpc(npc, dt, now));
    }
  }
  lastFrame = now;
  frameHandle = window.requestAnimationFrame(tick);
}

export function initAmbientNPCs() {
  if (layer || !document.body) return;
  layer = document.createElement("div");
  layer.id = "ambient-npc-layer";
  layer.className = "ambient-npc-layer";
  layer.setAttribute("aria-label", "ماب‌های سرگردان ماشرومیا");
  document.body.append(layer);
  npcs = NPC_CAST.map((character, index) => createNpc(character, index));

  window.addEventListener("resize", () => { lastLayoutAt = 0; }, { passive: true });
  window.addEventListener("scroll", () => { lastLayoutAt = 0; }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) lastLayoutAt = 0;
  });
  frameHandle = window.requestAnimationFrame(tick);
}

export function stopAmbientNPCs() {
  if (frameHandle) window.cancelAnimationFrame(frameHandle);
  layer?.remove();
  layer = null;
  activeRoot = null;
  activeKey = "";
  npcs = [];
}
