import "@fontsource-variable/vazirmatn";

const levels = [...document.querySelectorAll(".level")];
const footer = document.getElementById("footer");
const notice = document.querySelector(".notice-back");
const gameBack = document.getElementById("game-back");
const tg = window.Telegram?.WebApp;
let browserSessionAuthenticated = false;
let widgetConfig = null;
let telegramLoginScriptPromise = null;
const game = { sessionId: null, pendingSessionId: null, categorySlug: null, stageNumber: 1, stageDetails: null, livesRemaining: 3, correctAnswers: 0, question: null, answered: false, finished: false, count: 0, questionLimit: 8, deadlineAt: 0, timerId: null, loading: false, orderedItems: [], retry: null };
let playerSnapshot = null;
let worldSnapshot = null;
let activeForestSlug = null;
let pendingForestSlug = null;

function telegramHaptic(type = "light") {
  try {
    if (tg?.isVersionAtLeast?.("6.1")) tg.HapticFeedback?.impactOccurred(type);
  } catch { /* Haptics are optional and must never block gameplay. */ }
}

function stopQuestionTimer() {
  if (game.timerId) clearInterval(game.timerId);
  game.timerId = null;
}

function renderTimer() {
  const timer = document.getElementById("game-timer");
  const remaining = Math.max(0, Math.ceil((game.deadlineAt - Date.now()) / 1000));
  timer.textContent = `⏱ ${remaining.toLocaleString("fa-IR")} ثانیه`;
  timer.classList.toggle("urgent", remaining <= 5);
  if (remaining <= 0 && !game.answered && !game.loading) {
    stopQuestionTimer();
    submitTimeout();
  }
}

function startQuestionTimer(deadlineAt) {
  stopQuestionTimer();
  game.deadlineAt = Date.parse(deadlineAt);
  renderTimer();
  game.timerId = setInterval(renderTimer, 250);
}

const showNotice = (message) => {
  notice.querySelector("p").textContent = message;
  notice.hidden = false;
};

const activeObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    levels.forEach((level) => level.classList.remove("active"));
    entry.target.classList.add("active");
  });
}, { threshold: 0.58 });
levels.forEach((level) => activeObserver.observe(level));

// The app navigation is persistent; legacy scroll-to-hide behavior is intentionally disabled.
footer.classList.remove("hidden");

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-notice]");
  if (trigger) showNotice(trigger.dataset.notice);
  if (event.target === notice || event.target.closest(".notice button")) notice.hidden = true;
});

function getAuthHeader() {
  return tg?.initData ? `tma ${tg.initData}` : null;
}
function hasAuth() {
  return Boolean(getAuthHeader() || browserSessionAuthenticated);
}
async function api(path, options = {}, timeoutMs = 15000) {
  const authorization = getAuthHeader();
  if (!authorization && !browserSessionAuthenticated) throw new Error("برای بازی ابتدا با تلگرام وارد شو.");
  const method = (options.method || "GET").toUpperCase();
  // GETs are safe to retry. Session creation uses a stable ID and is idempotent.
  const retryable = method === "GET" || (method === "POST" && path === "/api/sessions" && Boolean(options.body));
  const attempts = retryable ? 2 : 1;
  let lastError;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(path, {
        ...options,
        signal: controller.signal,
        cache: "no-store",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          ...(authorization ? { authorization } : {}),
          ...(options.headers || {}),
        },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401 && !tg?.initData) browserSessionAuthenticated = false;
        const messages = {
          category_has_no_questions: "برای این جنگل هنوز پرسش فعالی وجود ندارد.",
          chapter_not_read: "اول متن آموزشی این فصل را بخوان تا مرحله‌هایش باز شوند.",
          chapter_locked: "این فصل بعد از شکست باس فصل قبلی باز می‌شود.",
          chapter_not_found: "این فصل هنوز منتشر نشده است.",
          stage_questions_unavailable: "پرسش‌های اختصاصی این مرحله هنوز آماده نیستند.",
          insufficient_coins: "برای ورود به مرحله ۵۰ سکه لازم داری.",
          coin_refill_cooldown: "سکه‌هات تموم شده؛ پس از پایان زمان انتظار روزانه دوباره می‌تونی بازی کنی.",
          category_not_found: "این مرحله در حال حاضر فعال نیست.",
          question_already_answered: "این سؤال قبلاً پاسخ داده شده است.",
          session_not_active: "این دور بازی دیگر فعال نیست؛ یک دور تازه شروع کن.",
          session_not_found: "جلسه بازی پیدا نشد؛ دوباره شروع کن.",
          session_conflict: "درخواست شروع بازی با یک جلسه دیگر تداخل داشت؛ دوباره تلاش کن.",
          telegram_auth_required: "اعتبار ورود تلگرام منقضی شده؛ مینی‌اپ را دوباره باز کن.",
          quest_not_completed: "این مأموریت هنوز کامل نشده است.",
          quest_already_claimed: "پاداش این مأموریت قبلاً دریافت شده است.",
          quest_not_found: "این مأموریت دیگر در دسترس نیست.",
          exploration_node_not_found: "این نقطه در دسترس نیست یا هنوز قفل است.",
        };
        throw new Error(messages[payload.error] || `سرور درخواست را نپذیرفت (خطای ${response.status}). دوباره تلاش کن.`);
      }
      return payload;
    } catch (error) {
      lastError = error;
      const transient = error.name === "AbortError" || error instanceof TypeError;
      if (!transient || attempt + 1 >= attempts) break;
      await new Promise((resolve) => setTimeout(resolve, 450));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (lastError?.name === "AbortError") {
    throw new Error("پاسخ سرور پس از دو تلاش به‌موقع نرسید. اتصال اینترنت را بررسی کن و دوباره تلاش کن.");
  }
  if (lastError instanceof TypeError) {
    throw new Error("ارتباط با سرور پس از دو تلاش برقرار نشد. اینترنت را بررسی کن و دوباره تلاش کن.");
  }
  throw lastError || new Error("ارتباط با سرور برقرار نشد.");
}
function renderDailyQuests(quests = []) {
  const list = document.getElementById("daily-quest-list");
  list.replaceChildren();
  if (!quests.length) {
    const empty = document.createElement("p");
    empty.className = "empty-quests";
    empty.textContent = "فعلاً مأموریتی در دسترس نیست.";
    list.append(empty);
    return;
  }

  quests.forEach((quest) => {
    const item = document.createElement("article");
    const completed = Number(quest.progress) >= Number(quest.target);
    const claimed = Boolean(quest.claimed_at);
    item.className = `quest-item quest-scroll${completed ? " is-complete" : ""}${claimed ? " is-claimed" : ""}`;
    item.dataset.questState = claimed ? "claimed" : completed ? "complete" : "active";
    const seal = document.createElement("span");
    seal.className = "quest-scroll-seal";
    seal.textContent = claimed ? "✓" : completed ? "★" : "✦";
    seal.setAttribute("aria-hidden", "true");
    const title = document.createElement("h3");
    title.textContent = quest.title_fa;
    const description = document.createElement("p");
    description.textContent = quest.description_fa;
    const progressRow = document.createElement("div");
    progressRow.className = "quest-progress-row";
    const progressText = document.createElement("span");
    progressText.textContent = `${Math.min(quest.progress, quest.target)} از ${quest.target}`;
    const percent = Math.min(100, Math.round((quest.progress / quest.target) * 100));
    const percentText = document.createElement("span");
    percentText.textContent = `${percent}٪`;
    progressRow.append(progressText, percentText);
    const track = document.createElement("div");
    track.className = "quest-track";
    const fill = document.createElement("span");
    fill.style.width = `${percent}%`;
    track.append(fill);
    const reward = document.createElement("div");
    reward.className = "quest-reward";
    reward.textContent = `پاداش: ${quest.reward_xp} XP · ${quest.reward_coins} سکه`;
    const claim = document.createElement("button");
    claim.type = "button";
    claim.className = "quest-claim";
    claim.dataset.claimQuest = quest.id;
    if (quest.claimed_at) {
      claim.textContent = "دریافت شد";
      claim.disabled = true;
    } else if (quest.progress >= quest.target) {
      claim.textContent = "دریافت پاداش";
    } else {
      claim.textContent = "ادامه بده";
      claim.disabled = true;
    }
    const status = document.createElement("span");
    status.className = "quest-state-label";
    status.textContent = claimed ? "پاداش دریافت شده" : completed ? "آماده دریافت پاداش" : "در جریان";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `پیشرفت مأموریت ${quest.title_fa}`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", String(quest.target));
    track.setAttribute("aria-valuenow", String(Math.min(quest.progress, quest.target)));
    item.append(seal, status, title, claim, description, progressRow, track, reward);
    list.append(item);
  });
}

function renderAchievements(achievements = []) {
  const list = document.getElementById("achievement-list");
  const count = document.getElementById("achievement-count");
  list.replaceChildren();
  const unlocked = achievements.filter((item) => Number(item.unlocked) === 1).length;
  count.textContent = `${unlocked.toLocaleString("fa-IR")} از ${achievements.length.toLocaleString("fa-IR")}`;
  if (!achievements.length) {
    const empty = document.createElement("p");
    empty.className = "empty-quests";
    empty.textContent = "هنوز نشانی تعریف نشده است.";
    list.append(empty);
    return;
  }
  achievements.forEach((achievement) => {
    const item = document.createElement("div");
    item.className = `achievement-item${Number(achievement.unlocked) === 1 ? " unlocked" : ""}`;
    const icon = document.createElement("span");
    icon.className = "achievement-icon";
    icon.textContent = Number(achievement.unlocked) === 1 ? achievement.icon : "🔒";
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = achievement.title_fa;
    const description = document.createElement("small");
    description.textContent = achievement.description_fa;
    copy.append(title, description);
    item.append(icon, copy);
    list.append(item);
  });
}

async function refreshPlayer({ retries = 1 } = {}) {
  const pointsEl = document.getElementById("player-points");
  const coinsEl = document.getElementById("player-coins");
  const levelEl = document.getElementById("player-level");
  const xpEl = document.getElementById("player-xp");
  const fill = document.getElementById("xp-progress-fill");
  const track = document.getElementById("xp-progress");
  const caption = document.getElementById("xp-caption");
  if (!hasAuth()) {
    [pointsEl, coinsEl, levelEl, xpEl].forEach((el) => { el.textContent = "—"; });
    renderDailyQuests();
    renderAchievements();
    return false;
  }

  [pointsEl, coinsEl, levelEl, xpEl].forEach((el) => { el.textContent = "…"; });
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const { player, daily_quests: quests, achievements } = await api("/api/me");
      playerSnapshot = player;
      const progression = player.progression;
      updateTerritoryIdentity();
      pointsEl.textContent = Number(player.points).toLocaleString("fa-IR");
      coinsEl.textContent = Number(player.coins).toLocaleString("fa-IR");
      levelEl.textContent = Number(progression.level).toLocaleString("fa-IR");
      xpEl.textContent = Number(progression.xp).toLocaleString("fa-IR");
      const percent = Math.min(100, Math.round((progression.progress_xp / progression.required_xp) * 100));
      fill.style.width = `${percent}%`;
      track.setAttribute("aria-valuenow", String(percent));
      caption.textContent = `${progression.progress_xp.toLocaleString("fa-IR")} از ${progression.required_xp.toLocaleString("fa-IR")} XP تا سطح بعدی`;
      renderDailyQuests(quests);
      renderAchievements(achievements);
      return true;
    } catch (error) {
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        continue;
      }
      [pointsEl, coinsEl, levelEl, xpEl].forEach((el) => { el.textContent = "—"; });
      caption.textContent = "اطلاعات پیشرفت در دسترس نیست؛ دوباره تلاش کن.";
      renderDailyQuests();
      renderAchievements();
      showNotice(error.message);
    }
  }
  return false;
}
function updateTerritoryIdentity() {
  if (!playerSnapshot) return;
  const name = playerSnapshot.first_name || "کاوشگر";
  const level = Number(playerSnapshot.progression?.level || 1);
  document.getElementById("home-player-name").textContent = name;
  document.getElementById("home-player-level").textContent = level.toLocaleString("fa-IR");
  document.getElementById("profile-player-name").textContent = name;
  const caption = document.getElementById("home-territory-caption");
  if (worldSnapshot?.progress) caption.textContent = `${Number(worldSnapshot.progress.discovered).toLocaleString("fa-IR")} کشف ثبت‌شده · قلمرو در حال رشد`;
  else caption.textContent = `سطح ${level.toLocaleString("fa-IR")} · ماجراجویی تو ادامه داره`;
}

function renderTerritoryMap(world) {
  const map = document.getElementById("territory-map");
  const markers = document.getElementById("map-markers");
  if (!map || !markers) return;
  const nodes = world.nodes || [];
  const discovered = Number(world.progress?.discovered || 0);
  const total = Number(world.progress?.total || nodes.length);
  const level = Number(playerSnapshot?.progression?.level || 1);
  const regionLocked = level < Number(world.region?.unlock_level || 1);
  const stage = total > 0 ? Math.min(3, Math.floor((discovered / total) * 4)) : 0;
  map.className = `territory-map stage-${stage}`;
  markers.replaceChildren();
  const positions = [[17,32],[43,18],[72,30],[65,65],[27,70],[86,73]];
  nodes.forEach((node, index) => {
    const found = Number(node.discovered) === 1;
    const locked = regionLocked && !found;
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = `map-node${found ? " is-discovered" : ""}${locked ? " is-locked" : ""}`;
    marker.dataset.mapNode = node.id;
    marker.disabled = found || locked;
    const [left, top] = positions[index % positions.length];
    marker.style.left = `${left}%`; marker.style.top = `${top}%`;
    marker.textContent = found ? (node.collectible_icon || "✨") : locked ? "🔒" : (node.icon || "🍄");
    marker.setAttribute("aria-label", `${node.title_fa}: ${found ? "کشف‌شده" : locked ? "قفل‌شده" : "قابل کشف"}`);
    const label = document.createElement("span");
    label.className = "map-node-label"; label.textContent = node.title_fa;
    marker.append(label); markers.append(marker);
  });
  updateTerritoryIdentity();
}
function renderExploration(world) {
  worldSnapshot = world;
  renderTerritoryMap(world);
  const nodesEl = document.getElementById("exploration-nodes");
  const collectionEl = document.getElementById("collection-list");
  const progressEl = document.getElementById("explore-progress");
  const collectionCount = document.getElementById("collection-count");
  nodesEl.replaceChildren();
  collectionEl.replaceChildren();

  const progress = world.progress || { discovered: 0, total: 0 };
  progressEl.textContent = `${Number(progress.discovered).toLocaleString("fa-IR")} از ${Number(progress.total).toLocaleString("fa-IR")} کشف`;

  (world.nodes || []).forEach((node) => {
    const card = document.createElement("article");
    const regionLocked = Number(playerSnapshot?.progression?.level || 1) < Number(world.region?.unlock_level || 1);
    const isLocked = regionLocked && Number(node.discovered) !== 1;
    card.className = `exploration-node${Number(node.discovered) === 1 ? " discovered" : ""}${isLocked ? " locked" : ""}`;
    const icon = document.createElement("div");
    icon.className = "exploration-icon";
    icon.textContent = Number(node.discovered) === 1 ? node.collectible_icon : node.icon;
    const title = document.createElement("h3");
    title.textContent = node.title_fa;
    const description = document.createElement("p");
    description.textContent = node.description_fa;
    const reward = document.createElement("small");
    reward.textContent = `پاداش: ${node.reward_xp} XP · ${node.reward_coins} سکه`;
    const action = document.createElement("button");
    action.type = "button";
    action.className = "explore-action";
    action.dataset.exploreNode = node.id;
    action.disabled = Number(node.discovered) === 1 || isLocked;
    action.textContent = Number(node.discovered) === 1 ? "کشف شده ✓" : isLocked ? "با ارتقای سطح باز می‌شود" : "کشف این نقطه";
    card.append(icon, title, description, reward, action);
    nodesEl.append(card);
  });

  const items = world.collection || [];
  collectionCount.textContent = `${items.length.toLocaleString("fa-IR")} گونه پیدا شده`;
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "empty-quests";
    empty.textContent = "هنوز قارچی پیدا نکردی؛ اولین نقطه را کشف کن.";
    collectionEl.append(empty);
  } else {
    items.forEach((item) => {
      const entry = document.createElement("div");
      entry.className = "collection-item";
      const itemIcon = document.createElement("span");
      itemIcon.className = "collection-icon";
      itemIcon.textContent = item.icon;
      const copy = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = item.title_fa;
      const details = document.createElement("small");
      details.textContent = `${item.quantity} عدد · ${item.rarity === "rare" ? "کمیاب" : item.rarity === "uncommon" ? "غیرمعمول" : "معمولی"}`;
      copy.append(name, details);
      entry.append(itemIcon, copy);
      collectionEl.append(entry);
    });
  }
}

async function refreshExploration() {
  if (!hasAuth()) return;
  const nodesEl = document.getElementById("exploration-nodes");
  try {
    nodesEl.innerHTML = '<p class="empty-quests">در حال بررسی مسیرهای چمنزار…</p>';
    const world = await api("/api/world");
    renderExploration(world);
  } catch (error) {
    nodesEl.replaceChildren();
    const message = document.createElement("p");
    message.className = "empty-quests";
    message.textContent = error.message;
    nodesEl.append(message);
  }
}

document.getElementById("map-markers").addEventListener("click", (event) => {
  const marker = event.target.closest("[data-map-node]");
  if (!marker || marker.disabled) return;
  const target = [...document.querySelectorAll("#exploration-nodes [data-explore-node]")].find((button) => button.dataset.exploreNode === marker.dataset.mapNode);
  target?.click();
});

document.getElementById("exploration-nodes").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-explore-node]");
  if (!button || button.disabled) return;
  button.disabled = true;
  button.textContent = "در حال کشف…";
  try {
    const result = await api(`/api/explore/${encodeURIComponent(button.dataset.exploreNode)}`, { method: "POST" });
    if (result.discovered) {
      celebrateDiscovery(result.collectible.icon, result.collectible.title_fa, result.rewards);
      try { tg?.HapticFeedback?.notificationOccurred?.("success"); } catch { /* optional */ }
      await Promise.all([refreshExploration(), refreshPlayer({ retries: 0 })]);
    } else {
      showNotice("این نقطه قبلاً کشف شده است.");
      await refreshExploration();
    }
  } catch (error) {
    button.disabled = false;
    button.textContent = "کشف این نقطه";
    showNotice(error.message);
  }
});

function escapeMarkdownHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function renderMarkdownInline(value) {
  let html = escapeMarkdownHtml(value);
  html = html.replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return html;
}
function renderLessonMarkdown(markdown) {
  const root = document.createElement("div"); root.className = "learning-markdown";
  const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
  let paragraph = [], list = null, quote = [], code = [], inCode = false;
  const flushParagraph = () => { if (!paragraph.length) return; const p = document.createElement("p"); p.innerHTML = paragraph.map(renderMarkdownInline).join("<br>"); root.append(p); paragraph = []; };
  const flushList = () => { if (list) { root.append(list); list = null; } };
  const flushQuote = () => { if (!quote.length) return; const block = document.createElement("blockquote"); block.innerHTML = quote.map((line) => "<p>" + renderMarkdownInline(line) + "</p>").join(""); root.append(block); quote = []; };
  const flushCode = () => { const pre = document.createElement("pre"), node = document.createElement("code"); node.textContent = code.join("\n"); pre.append(node); root.append(pre); code = []; };
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (/^\s*\x60\x60\x60/.test(line)) { flushParagraph(); flushList(); flushQuote(); if (inCode) flushCode(); inCode = !inCode; continue; }
    if (inCode) { code.push(rawLine); continue; }
    if (!line.trim()) { flushParagraph(); flushList(); flushQuote(); continue; }
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) { flushParagraph(); flushList(); flushQuote(); const h = document.createElement("h" + Math.min(5, heading[1].length + 1)); h.innerHTML = renderMarkdownInline(heading[2]); root.append(h); continue; }
    const quoteLine = line.match(/^\s*>\s?(.*)$/);
    if (quoteLine) { flushParagraph(); flushList(); quote.push(quoteLine[1]); continue; }
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/), ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (unordered || ordered) { flushParagraph(); flushQuote(); const type = unordered ? "ul" : "ol"; if (!list || list.tagName.toLowerCase() !== type) { flushList(); list = document.createElement(type); } const item = document.createElement("li"); item.innerHTML = renderMarkdownInline((unordered || ordered)[1]); list.append(item); continue; }
    flushList(); flushQuote(); paragraph.push(line);
  }
  flushParagraph(); flushList(); flushQuote(); if (inCode) flushCode(); return root;
}
function splitLessonIntoPages(markdown) {
  const normalized = String(markdown || "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) return ["هنوز محتوایی برای این فصل ثبت نشده است."];
  const maxChars = 440;
  const blocks = normalized.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  const pages = [];
  let page = "";
  const push = () => { if (page.trim()) pages.push(page.trim()); page = ""; };
  const splitLongBlock = (block) => {
    const units = block.includes("\n") ? block.split("\n").filter(Boolean) : (block.match(/[^.!؟?]+[.!؟?]?/g) || [block]);
    const chunks = [];
    let chunk = "";
    for (const unit of units) {
      const candidate = chunk ? chunk + (block.includes("\n") ? "\n" : " ") + unit : unit;
      if (chunk && candidate.length > maxChars) { chunks.push(chunk); chunk = unit; }
      else chunk = candidate;
      while (chunk.length > maxChars) { chunks.push(chunk.slice(0, maxChars)); chunk = chunk.slice(maxChars); }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  };
  for (const block of blocks) {
    const pieces = block.length > maxChars ? splitLongBlock(block) : [block];
    for (const piece of pieces) {
      const candidate = page ? page + "\n\n" + piece : piece;
      if (page && candidate.length > maxChars) push();
      page = page ? page + "\n\n" + piece : piece;
    }
  }
  push();
  return pages.length ? pages : [normalized];
}
async function fetchChapterMarkdown(chapter) {
  if (!chapter.lesson_url) throw new Error("نشانی کتاب این فصل در دسترس نیست.");
  const response = await fetch(chapter.lesson_url, { headers: { Accept: "text/markdown" } });
  if (!response.ok) throw new Error("بارگذاری کتاب این فصل ناموفق بود.");
  return response.text();
}
async function renderForestPath(payload) {
  const forest = payload.forest, progress = payload.progress || {}, chapters = payload.chapters || [];
  document.getElementById("forest-title").textContent = forest.forest_title_fa || forest.category_title_fa;
  document.getElementById("forest-description").textContent = forest.description_fa || "مسیر یادگیری این موضوع را قدم‌به‌قدم پیش برو.";
  document.getElementById("forest-progress-caption").textContent = "تا اینجا " + Number(progress.highest_completed_stage || 0).toLocaleString("fa-IR") + " مرحله را کامل کردی · مرحله بعدی " + Number(progress.next_stage_number || 1).toLocaleString("fa-IR") + " است.";
  const container = document.getElementById("forest-chapters"); container.replaceChildren();
  for (const chapter of chapters) {
    const card = document.createElement("article"); card.className = "forest-chapter-card" + (chapter.unlocked ? " is-unlocked" : " is-locked");
    const heading = document.createElement("div"); heading.className = "forest-chapter-heading";
    const titleWrap = document.createElement("div"), eyebrow = document.createElement("span"); eyebrow.className = "forest-chapter-eyebrow";
    eyebrow.textContent = chapter.unlocked ? "فصل " + Number(chapter.chapter_number).toLocaleString("fa-IR") : "فصل قفل‌شده";
    const title = document.createElement("h3"); title.textContent = chapter.title_fa;
    const subtitle = document.createElement("p"); subtitle.textContent = chapter.subtitle_fa;
    titleWrap.append(eyebrow, title, subtitle);
    const status = document.createElement("span"); status.className = "forest-chapter-status"; status.textContent = chapter.unlocked ? (chapter.read ? "✓ مطالعه‌شده" : "📖 کتاب تازه") : "🔒";
    if (!chapter.unlocked) { heading.append(titleWrap, status); card.append(heading); }
    if (chapter.unlocked) {
      const lesson = document.createElement("div"); lesson.className = "learning-lesson learning-book magic-book-reader";
      const loading = document.createElement("p"); loading.className = "learning-loading"; loading.textContent = "در حال آماده‌سازی کتاب جادویی…";
      lesson.append(loading); card.append(lesson);
      try {
        const pages = splitLessonIntoPages(await fetchChapterMarkdown(chapter));
        let currentPage = 0, turnInProgress = false, opened = false;
        const visitedPages = new Set();
        const stage = document.createElement("div"); stage.className = "magic-book-stage is-closed"; stage.setAttribute("aria-label", "کتاب " + chapter.title_fa + " بسته");
        const art = document.createElement("div"); art.className = "magic-book-art"; art.setAttribute("aria-hidden", "true");
        const spread = document.createElement("div"); spread.className = "magic-book-spread"; spread.hidden = true;
        const leftPage = document.createElement("section"); leftPage.className = "magic-book-leaf magic-book-leaf-left"; leftPage.dir = "rtl";
        const rightPage = document.createElement("section"); rightPage.className = "magic-book-leaf magic-book-leaf-right"; rightPage.dir = "rtl";
        spread.append(leftPage, rightPage);
        const turnLayer = document.createElement("div"); turnLayer.className = "magic-book-turn"; turnLayer.setAttribute("aria-hidden", "true");
        const coverHitbox = document.createElement("button"); coverHitbox.type = "button"; coverHitbox.className = "magic-book-cover-hitbox"; coverHitbox.setAttribute("aria-label", "برای بازکردن کتاب جادویی لمس کن");
        const coverHint = document.createElement("p"); coverHint.className = "magic-book-hint"; coverHint.textContent = "برای گشودن، روی جلد کتاب بزن";
        stage.append(art, spread, turnLayer, coverHitbox, coverHint);
        const openSprite = "/book-assets/Open_book.png";
        const closeSprite = "/book-assets/Close_book.png";
        const leftTurnSprite = "/book-assets/Animation_packed_version/Turning_pages_left.png";
        const rightTurnSprite = "/book-assets/Animation_packed_version/Turning_pages_right.png";
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const preloadSprite = (src) => new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("بارگذاری تصویر کتاب ناموفق بود: " + src.split("/").pop()));
          image.src = src;
        });
        const progressTrack = document.createElement("div"); progressTrack.className = "learning-book-progress"; progressTrack.setAttribute("role", "progressbar"); progressTrack.setAttribute("aria-label", "پیشرفت مطالعه کتاب"); progressTrack.setAttribute("aria-valuemin", "1"); progressTrack.setAttribute("aria-valuemax", String(pages.length));
        const progressFill = document.createElement("span"); progressTrack.append(progressFill);
        const controls = document.createElement("div"); controls.className = "learning-book-controls"; controls.hidden = true;
        const previous = document.createElement("button"); previous.type = "button"; previous.className = "book-page-button"; previous.textContent = "صفحه قبل"; previous.setAttribute("aria-label", "رفتن به صفحه قبلی");
        const counter = document.createElement("span"); counter.className = "book-page-counter";
        const next = document.createElement("button"); next.type = "button"; next.className = "book-page-button"; next.textContent = "صفحه بعد"; next.setAttribute("aria-label", "رفتن به صفحه بعدی");
        controls.append(previous, counter, next);
        const readButton = document.createElement("button"); readButton.type = "button"; readButton.className = "forest-read-button"; readButton.dataset.markChapterRead = String(chapter.chapter_number); readButton.textContent = "مطالعه کردم؛ مسیر را باز کن";
        const readNote = document.createElement("p"); readNote.className = "forest-read-note"; readNote.textContent = "مطالعه این فصل ثبت شده است؛ هر زمان خواستی می‌توانی کتاب را دوباره مرور کنی.";
        const pageCount = () => pages.length;
        const setSpriteFrame = (element, frame, columns, rows) => {
          const x = frame % columns, y = Math.floor(frame / columns);
          element.style.backgroundPosition = (columns === 1 ? 0 : x * 100 / (columns - 1)) + "% " + (rows === 1 ? 0 : y * 100 / (rows - 1)) + "%";
        };
        const playSprite = (element, src, columns, rows, frameCount, delay, onFrame) => new Promise((resolve) => {
          element.style.backgroundImage = 'url("' + src + '")';
          element.style.backgroundSize = columns * 100 + "% " + rows * 100 + "%";
          element.style.opacity = "1";
          if (reducedMotion.matches) {
            setSpriteFrame(element, frameCount - 1, columns, rows);
            if (onFrame) onFrame(frameCount - 1, frameCount);
            resolve();
            return;
          }
          let frame = 0;
          const tick = () => {
            setSpriteFrame(element, frame, columns, rows);
            if (onFrame) onFrame(frame, frameCount);
            frame += 1;
            if (frame < frameCount) window.setTimeout(tick, delay);
            else resolve();
          };
          tick();
        });
        const renderSpread = () => {
          const leftIndex = currentPage;
          const rightIndex = currentPage + 1;
          leftPage.replaceChildren(renderLessonMarkdown(pages[leftIndex] || ""));
          rightPage.replaceChildren(renderLessonMarkdown(pages[rightIndex] || ""));
          leftPage.classList.toggle("is-empty", leftIndex >= pages.length);
          rightPage.classList.toggle("is-empty", rightIndex >= pages.length);
          visitedPages.add(leftIndex);
          if (rightIndex < pages.length) visitedPages.add(rightIndex);
          const visibleEnd = Math.min(currentPage + 2, pages.length);
          const firstLabel = (currentPage + 1).toLocaleString("fa-IR");
          const lastLabel = visibleEnd.toLocaleString("fa-IR");
          counter.textContent = (visibleEnd > currentPage + 1 ? "صفحات " + firstLabel + " تا " + lastLabel : "صفحهٔ " + firstLabel) + " از " + pageCount().toLocaleString("fa-IR");
          progressFill.style.width = (visibleEnd / pages.length * 100) + "%";
          progressTrack.setAttribute("aria-valuenow", String(visibleEnd));
          previous.disabled = currentPage === 0;
          next.disabled = currentPage + 2 >= pages.length;
          readButton.disabled = !chapter.read && visitedPages.size < pages.length;
        };
        const openBook = async () => {
          if (opened || turnInProgress) return;
          turnInProgress = true;
          try {
            await preloadSprite(openSprite);
            art.style.backgroundImage = 'url("' + openSprite + '")';
            art.style.backgroundSize = "400% 300%";
            art.style.backgroundPosition = "0% 0%";
            art.style.opacity = "1";
            stage.classList.add("is-opening");
            coverHitbox.disabled = true;
            coverHitbox.hidden = true;
            coverHint.hidden = true;
            await playSprite(art, openSprite, 4, 3, 12, 60);
            opened = true;
            stage.classList.remove("is-closed", "is-opening");
            stage.classList.add("is-open");
            stage.setAttribute("aria-label", "کتاب " + chapter.title_fa + " باز");
            spread.hidden = false;
            controls.hidden = false;
            renderSpread();
            if (!chapter.read && !readButton.isConnected) lesson.append(readButton);
            else if (chapter.read && !readNote.isConnected) lesson.append(readNote);
          } catch (error) {
            loading.textContent = error.message || "بازکردن کتاب ممکن نشد.";
            loading.classList.add("learning-error");
          } finally {
            turnInProgress = false;
          }
        };
        const closeBook = async () => {
          if (!opened || turnInProgress) return;
          turnInProgress = true;
          controls.hidden = true;
          spread.hidden = true;
          try {
            await preloadSprite(closeSprite);
            stage.classList.remove("is-open");
            stage.classList.add("is-closing");
            await playSprite(art, closeSprite, 4, 3, 12, 60);
            opened = false;
            stage.classList.remove("is-closing");
            stage.classList.add("is-closed");
            stage.setAttribute("aria-label", "کتاب جادویی بسته");
            art.style.backgroundImage = 'url("' + openSprite + '")';
            art.style.backgroundSize = "400% 300%";
            art.style.backgroundPosition = "0% 0%";
            coverHitbox.disabled = false;
            coverHitbox.hidden = false;
            coverHint.hidden = false;
          } finally {
            turnInProgress = false;
          }
        };
        readButton.closeBook = closeBook;
        readButton.openBook = openBook;
        const turnPage = async (direction) => {
          if (!opened || turnInProgress) return;
          const target = currentPage + (direction === "next" ? 2 : -2);
          if (target < 0 || target >= pages.length) return;
          turnInProgress = true; previous.disabled = true; next.disabled = true;
          spread.classList.add("is-turning");
          stage.classList.add("is-camera-pullback");
          const src = direction === "next" ? rightTurnSprite : leftTurnSprite;
          try {
            await preloadSprite(src);
            await playSprite(turnLayer, src, 4, 4, 15, 48);
            currentPage = target;
            renderSpread();
          } catch (error) {
            loading.textContent = error.message || "ورق‌زدن کتاب ممکن نشد.";
            loading.classList.add("learning-error");
          }
          turnLayer.style.opacity = "0";
          spread.classList.remove("is-turning");
          stage.classList.remove("is-camera-pullback");
          turnInProgress = false;
        };
        coverHitbox.addEventListener("pointerenter", (event) => {
          if (event.pointerType === "mouse" && !opened) void openBook();
        });
        coverHitbox.addEventListener("click", () => void openBook());
        window.addEventListener("resize", () => { if (opened) renderSpread(); });
        previous.addEventListener("click", () => void turnPage("previous"));
        next.addEventListener("click", () => void turnPage("next"));
        stage.addEventListener("keydown", (event) => {
          if (event.key === "ArrowLeft" || event.key === "PageDown") { event.preventDefault(); void turnPage("next"); }
          else if (event.key === "ArrowRight" || event.key === "PageUp") { event.preventDefault(); void turnPage("previous"); }
        });
        stage.tabIndex = 0; stage.setAttribute("role", "group");
        let swipeStart = null;
        stage.addEventListener("pointerdown", (event) => { if (event.pointerType === "touch" && opened) swipeStart = { x: event.clientX, y: event.clientY }; }, { passive: true });
        stage.addEventListener("pointerup", (event) => {
          if (!swipeStart) return;
          const dx = event.clientX - swipeStart.x, dy = event.clientY - swipeStart.y; swipeStart = null;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) void turnPage(dx < 0 ? "next" : "previous");
        }, { passive: true });
        lesson.replaceChildren(stage, progressTrack, controls);
        art.style.backgroundImage = 'url("' + openSprite + '")';
        art.style.backgroundSize = "400% 300%";
        art.style.backgroundPosition = "0% 0%";
        art.style.opacity = "1";
        coverHitbox.hidden = false;
      } catch (error) { loading.textContent = error.message || "بارگذاری کتاب ناموفق بود."; loading.classList.add("learning-error"); }
    } else { const note = document.createElement("p"); note.className = "forest-read-note"; note.textContent = "پس از شکست باس مرحله " + Number(chapter.unlock_after_stage || 0).toLocaleString("fa-IR") + "، این فصل و مطالب تازه‌اش آزاد می‌شود."; card.append(note); }
    const route = document.createElement("section"); route.className = "forest-adventure-route" + (chapter.unlocked ? " is-open" : " is-sealed");
    route.setAttribute("aria-label", "مسیر ده مرحله‌ای فصل " + Number(chapter.chapter_number).toLocaleString("fa-IR"));
    const routeHeading = document.createElement("div"); routeHeading.className = "forest-route-heading";
    const routeTitle = document.createElement("div");
    const routeEyebrow = document.createElement("span"); routeEyebrow.className = "forest-route-eyebrow"; routeEyebrow.textContent = "راه ماجراجویی";
    const routeName = document.createElement("h4"); routeName.textContent = "از اردوگاه تا نگهبان جنگل";
    routeTitle.append(routeEyebrow, routeName);
    const routeCount = document.createElement("span"); routeCount.className = "forest-route-count"; routeCount.textContent = Number((chapter.stages || []).filter((stage) => stage.state === "completed").length).toLocaleString("fa-IR") + " / ۱۰";
    routeHeading.append(routeTitle, routeCount);
    const stageGrid = document.createElement("div"); stageGrid.className = "forest-stage-grid"; stageGrid.setAttribute("role", "group"); stageGrid.setAttribute("aria-label", "ده ایستگاه مسیر یادگیری");
    (chapter.stages || []).forEach((stage) => {
      const node = document.createElement("button"); node.type = "button"; node.className = "forest-stage-node state-" + stage.state + (stage.is_boss ? " is-boss" : ""); node.disabled = !chapter.unlocked || !chapter.read || !stage.playable; node.dataset.startStage = String(stage.stage_number);
      const number = document.createElement("strong"); number.textContent = Number(stage.stage_number).toLocaleString("fa-IR");
      const label = document.createElement("small"); label.textContent = stage.is_boss ? (stage.state === "completed" ? "نگهبان شکست خورد" : "نبرد باس") : stage.state === "completed" ? "عبور کردی" : stage.state === "current" ? (chapter.read ? "مسیر بعدی" : "کتاب را بخوان") : "مسیر بسته";
      node.setAttribute("aria-label", "مرحله " + Number(stage.stage_number).toLocaleString("fa-IR") + "، " + label.textContent);
      node.append(number, label);
      if (stage.is_boss) { const mark = document.createElement("span"); mark.className = "forest-boss-mark"; mark.textContent = "👑"; node.append(mark); }
      else { const marker = document.createElement("span"); marker.className = "forest-stage-marker"; marker.textContent = stage.state === "completed" ? "✓" : stage.state === "current" ? "✦" : "·"; node.append(marker); }
      stageGrid.append(node);
    });
    route.append(routeHeading, stageGrid);
    card.append(route); container.append(card);
  }
}

async function loadForestPath(slug = activeForestSlug) {
  if (!slug) return;
  const container = document.getElementById("forest-chapters");
  container.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "empty-quests";
  loading.textContent = "در حال بارگذاری کتاب و مسیر مرحله‌ها…";
  container.append(loading);
  try {
    const payload = await api(`/api/forests/${encodeURIComponent(slug)}/path`);
    await renderForestPath(payload);
  } catch (error) {
    container.replaceChildren();
    const message = document.createElement("p");
    message.className = "empty-quests";
    message.textContent = error.message;
    container.append(message);
  }
}

async function openForest(slug) {
  if (!hasAuth()) {
    pendingForestSlug = slug;
    openAuth();
    return;
  }
  pendingForestSlug = null;
  activeForestSlug = slug;
  document.getElementById("worlds").hidden = true;
  document.getElementById("forest-experience").hidden = false;
  await loadForestPath(slug);
}

document.getElementById("forest-back").addEventListener("click", () => {
  activeForestSlug = null;
  document.getElementById("forest-experience").hidden = true;
  document.getElementById("worlds").hidden = false;
});

document.getElementById("forest-experience").addEventListener("click", async (event) => {
  const readButton = event.target.closest("[data-mark-chapter-read]");
  if (readButton && activeForestSlug) {
    readButton.disabled = true;
    readButton.textContent = "در حال ثبت مطالعه…";
    try {
      if (readButton.closeBook) await readButton.closeBook();
      await api(`/api/forests/${encodeURIComponent(activeForestSlug)}/chapters/${readButton.dataset.markChapterRead}/read`, { method: "POST" });
      await loadForestPath(activeForestSlug);
    } catch (error) {
      readButton.disabled = false;
      readButton.textContent = "مطالعه کردم؛ مسیر را باز کن";
      if (readButton.openBook) void readButton.openBook();
      showNotice(error.message);
    }
    return;
  }
  const stageButton = event.target.closest("[data-start-stage]");
  if (stageButton && !stageButton.disabled && activeForestSlug) {
    telegramHaptic("light");
    void startGame(activeForestSlug);
  }
});

function setGameMessage(message) {
  document.getElementById("game-feedback").textContent = message || "";
}

function renderBossIntro() {
  const panel = document.getElementById("game-boss-intro");
  if (!panel) return;
  const boss = game.stageDetails?.is_boss ? game.stageDetails.boss : null;
  panel.hidden = !boss;
  gameBack.classList.toggle("is-boss-battle", Boolean(boss));
  document.getElementById("arena-scene-label").textContent = boss ? "نبرد نگهبان جنگل" : "میدان تمرین جنگل";
  document.getElementById("arena-hud-caption").textContent = boss ? "سپر نگهبان" : "پیشروی در چالش";
  if (!boss) return;
  const image = panel.querySelector(".game-boss-image");
  image.src = boss.image_url || "/art/logo.webp";
  image.alt = boss.name;
  panel.querySelector(".game-boss-name").textContent = boss.name;
  panel.querySelector(".game-boss-title").textContent = boss.title;
  panel.querySelector(".game-boss-appearance").textContent = boss.appearance;
  panel.querySelector(".game-boss-story").textContent = boss.story;
}

function renderPathTrack() {
  const track = document.getElementById("game-path-track");
  if (!track) return;
  const isBoss = Boolean(game.stageDetails?.is_boss);
  track.dataset.mode = isBoss ? "boss" : "trail";
  [...track.children].forEach((node, index) => {
    node.classList.toggle("is-complete", index < game.correctAnswers);
    node.classList.toggle("is-current", index === game.correctAnswers && game.correctAnswers < 5);
    node.textContent = isBoss ? (index < game.correctAnswers ? "✦" : "◆") : "🍄";
    node.setAttribute("aria-label", index < game.correctAnswers ? "بخش سپر شکسته شد" : "بخش باقی‌مانده");
  });
  track.setAttribute("aria-valuenow", String(Math.min(5, game.correctAnswers)));
  updateArenaLives();
}

function updateArenaLives() {
  const lives = document.getElementById("game-lives");
  if (!lives) return;
  const remaining = Math.max(0, Number(game.livesRemaining || 0));
  [...lives.querySelectorAll("[data-life]")].forEach((heart, index) => heart.classList.toggle("is-lost", index >= remaining));
  lives.setAttribute("aria-label", `${remaining.toLocaleString("fa-IR")} جان باقی مانده`);
}

function playArenaImpact(kind = "hit") {
  const panel = document.querySelector(".game-panel");
  if (!panel) return;
  panel.classList.remove("arena-impact-hit", "arena-impact-miss");
  void panel.offsetWidth;
  panel.classList.add(kind === "hit" ? "arena-impact-hit" : "arena-impact-miss");
  window.setTimeout(() => panel.classList.remove("arena-impact-hit", "arena-impact-miss"), 620);
}

function openGame() {
  gameBack.classList.remove("arena-victory", "arena-defeat");
  gameBack.hidden = false;
  document.body.classList.add("game-open");
  tg?.expand();
}

function closeGame() {
  stopQuestionTimer();
  game.pendingSessionId = null;
  gameBack.hidden = true;
  document.body.classList.remove("game-open");
  if (activeForestSlug) void loadForestPath(activeForestSlug);
}

async function startGame(slug) {
  if (game.loading) return;
  game.loading = true;
  game.finished = false;
  game.answered = false;
  game.sessionId = null;
  game.categorySlug = slug;
  game.stageNumber = 1;
  game.stageDetails = null;
  renderBossIntro();
  game.livesRemaining = 3;
  updateArenaLives();
  game.correctAnswers = 0;
  game.retry = null;
  openGame();
  document.getElementById("game-title").textContent = "آماده‌سازی آزمون";
  document.getElementById("game-progress").textContent = "در حال شروع";
  document.getElementById("game-timer").textContent = "—";
  document.getElementById("game-question").textContent = "در حال آماده‌سازی مسیر و انتخاب پرسش‌ها…";
  document.getElementById("game-options").replaceChildren();
  document.getElementById("game-next").hidden = true;
  setGameMessage("");
  try {
    if (!hasAuth()) throw new Error("برای شروع بازی، ابتدا با حساب تلگرام وارد MushMind شو.");
    game.pendingSessionId ||= crypto.randomUUID();
    document.getElementById("game-progress").textContent = "ساخت جلسه بازی";
    const started = await api("/api/sessions", {
      method: "POST",
      body: JSON.stringify({
        category_slug: slug,
        session_id: game.pendingSessionId,
      }),
    });
    const { session } = started;
    if (!session?.id) throw new Error("سرور جلسه بازی را ایجاد نکرد. دوباره تلاش کن.");
    game.sessionId = session.id;
    game.pendingSessionId = null;
    game.count = 0;
    game.questionLimit = session.question_limit;
    game.stageNumber = Number(session.stage_number || 1);
    game.stageDetails = session.stage_details || null;
    renderBossIntro();
    game.livesRemaining = Number(session.lives_remaining ?? 3);
    game.correctAnswers = Number(session.correct_answers || 0);
    renderPathTrack();
    game.finished = false;
    const categoryTitles = {
      database: "پایگاه داده",
      it: "فناوری اطلاعات",
      computer: "کامپیوتر",
    };
    document.getElementById("game-title").textContent = game.stageDetails?.is_boss ? `👹 ${game.stageDetails.boss.name}` : (session.forest_title_fa || categoryTitles[slug] || "آزمون MushMind");
    document.getElementById("game-progress").textContent = `مرحله ${game.stageNumber.toLocaleString("fa-IR")}${game.stageDetails?.is_boss ? ` · 👹 باس: ${game.stageDetails.boss.name}` : ""} · ❤️ ۳ جان · ورود ۵۰ سکه`;
    await loadQuestion(started.question ? started : null);
  } catch (error) {
    game.loading = false;
    console.error("[MushMind] startGame failed:", error);
    document.getElementById("game-question").textContent = "شروع آزمون انجام نشد.";
    setGameMessage(error.message || "خطای پیش‌بینی‌نشده در شروع آزمون.");
    game.retry = () => startGame(slug);
    const next = document.getElementById("game-next");
    next.textContent = "تلاش دوباره";
    next.hidden = false;
  }
}
function renderSequencePuzzle() {
  const optionsEl = document.getElementById("game-options");
  optionsEl.replaceChildren();
  const hint = document.createElement("p");
  hint.className = "puzzle-hint";
  hint.textContent = "با دکمه‌های بالا و پایین، مراحل را به ترتیب درست بچین.";
  optionsEl.append(hint);

  game.orderedItems.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "puzzle-row";
    const label = document.createElement("span");
    label.className = "puzzle-item-label";
    label.textContent = `${index + 1}. ${item}`;
    const controls = document.createElement("div");
    controls.className = "puzzle-controls";
    const up = document.createElement("button");
    up.type = "button";
    up.textContent = "↑";
    up.setAttribute("aria-label", "انتقال به بالا");
    up.disabled = index === 0;
    up.addEventListener("click", () => movePuzzleItem(index, -1));
    const down = document.createElement("button");
    down.type = "button";
    down.textContent = "↓";
    down.setAttribute("aria-label", "انتقال به پایین");
    down.disabled = index === game.orderedItems.length - 1;
    down.addEventListener("click", () => movePuzzleItem(index, 1));
    controls.append(up, down);
    row.append(label, controls);
    optionsEl.append(row);
  });

  const submit = document.createElement("button");
  submit.type = "button";
  submit.className = "start puzzle-submit";
  submit.textContent = "ثبت ترتیب";
  submit.addEventListener("click", submitPuzzleAnswer);
  optionsEl.append(submit);
}

function movePuzzleItem(index, direction) {
  const target = index + direction;
  if (target < 0 || target >= game.orderedItems.length || game.answered) return;
  [game.orderedItems[index], game.orderedItems[target]] =
    [game.orderedItems[target], game.orderedItems[index]];
  renderSequencePuzzle();
}

async function submitPuzzleAnswer() {
  if (game.answered) return;
  game.answered = true;
  stopQuestionTimer();
  document.querySelectorAll(".puzzle-controls button, .puzzle-submit").forEach((button) => { button.disabled = true; });
  try {
    const result = await api(`/api/sessions/${game.sessionId}/answers`, {
      method: "POST",
      body: JSON.stringify({ question_id: game.question.id, ordered_items: game.orderedItems }),
    });
    try { tg?.HapticFeedback?.notificationOccurred?.(result.correct ? "success" : "error"); } catch { /* optional */ }
    const solution = result.correct_sequence?.join(" ← ");
    setGameMessage(result.timed_out
      ? "زمان پاسخ‌گویی تمام شد؛ بریم سراغ چالش بعدی."
      : result.correct
        ? `عالی بود! ترتیب را درست پیدا کردی و ${result.xp_awarded} XP گرفتی. ${result.explanation || ""}`
        : `ترتیب درست: ${solution || "—"}. ${result.explanation || ""}`);
    game.count += 1;
    game.livesRemaining = Number(result.lives_remaining ?? game.livesRemaining);
    game.correctAnswers = Number(result.correct_answers ?? game.correctAnswers);
    renderPathTrack();
    playArenaImpact(result.correct ? "hit" : "miss");
    document.getElementById("game-progress").textContent = `درست ${game.correctAnswers}/۵ · ❤️ ${game.livesRemaining}`;
    const next = document.getElementById("game-next");
    if (result.failed) {
      next.textContent = "تلاش دوباره برای همین مرحله";
      game.retry = () => startGame(game.categorySlug);
      setGameMessage("سه جانت تمام شد؛ برای تلاش دوباره ۵۰ سکه لازم است.");
    } else next.textContent = "چالش بعدی";
    next.hidden = false;
    void refreshPlayer({ retries: 0 });
  } catch (error) {
    game.answered = false;
    document.querySelectorAll(".puzzle-controls button, .puzzle-submit").forEach((button) => { button.disabled = false; });
    setGameMessage(error.message);
  }
}

async function loadQuestion(preloadedResult = null) {
  game.answered = false;
  game.loading = true;
  stopQuestionTimer();
  setGameMessage("");
  document.getElementById("game-next").hidden = true;
  document.getElementById("game-timer").textContent = "در حال بارگذاری…";
  document.getElementById("game-progress").textContent = "آماده‌سازی پرسش";
  document.getElementById("game-question").textContent = "در حال انتخاب یک چالش تازه…";
  const optionsEl = document.getElementById("game-options");
  optionsEl.replaceChildren();
  try {
    const result = preloadedResult || await api(`/api/sessions/${game.sessionId}/questions`);
    if (result.finished || !result.question) {
      game.loading = false;
      game.livesRemaining = Number(result.lives_remaining ?? game.livesRemaining);
      game.correctAnswers = Number(result.correct_answers ?? game.correctAnswers);
      renderPathTrack();
      return finishGame(Boolean(result.failed));
    }
    game.loading = false;
    game.retry = null;
    if (!result.question || typeof result.question.prompt !== "string") {
      throw new Error("پاسخ سرور برای پرسش ناقص است. دوباره تلاش کن.");
    }
    game.question = result.question;
    game.count = Number(result.question_number || game.count + 1) - 1;
    game.questionLimit = Number(result.question_limit || game.questionLimit);
    game.livesRemaining = Number(result.lives_remaining ?? game.livesRemaining);
    game.correctAnswers = Number(result.correct_answers ?? game.correctAnswers);
    document.getElementById("game-progress").textContent =
      `مرحله ${game.stageNumber.toLocaleString("fa-IR")}${game.stageDetails?.is_boss ? ` · 👹 ${game.stageDetails.boss.name}` : ""} · درست ${game.correctAnswers.toLocaleString("fa-IR")}/۵ · ❤️ ${game.livesRemaining.toLocaleString("fa-IR")} · سؤال ${(game.count + 1).toLocaleString("fa-IR")}`;
    document.getElementById("game-question").textContent = game.question.prompt;
    startQuestionTimer(result.deadline_at);
    if (game.question.challenge_type === "sequence") {
      if (!Array.isArray(game.question.puzzle_items) || game.question.puzzle_items.length < 2) {
        throw new Error("اطلاعات معمای دریافتی ناقص است.");
      }
      game.orderedItems = [...game.question.puzzle_items];
      renderSequencePuzzle();
      return;
    }
    if (!Array.isArray(game.question.options) || game.question.options.length < 2) {
      throw new Error("گزینه‌های این پرسش ناقص هستند.");
    }
    game.question.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "game-option";
      button.textContent = option;
      button.addEventListener("click", () => submitAnswer(index, button));
      optionsEl.append(button);
    });
  } catch (error) {
    game.loading = false;
    console.error("[MushMind] loadQuestion failed:", error);
    document.getElementById("game-question").textContent = "دریافت پرسش انجام نشد.";
    setGameMessage(error.message || "خطای پیش‌بینی‌نشده هنگام دریافت پرسش.");
    game.retry = () => loadQuestion();
    const next = document.getElementById("game-next");
    next.textContent = "تلاش دوباره";
    next.hidden = false;
  }
}

async function submitTimeout() {
  if (game.answered || !game.question) return;
  game.answered = true;
  stopQuestionTimer();
  document.querySelectorAll(".game-option, .puzzle-controls button, .puzzle-submit").forEach((button) => { button.disabled = true; });
  try {
    const result = await api(`/api/sessions/${game.sessionId}/answers`, {
      method: "POST",
      body: JSON.stringify({ question_id: game.question.id, timed_out: true }),
    });
    game.count += 1;
    telegramHaptic("light");
    setGameMessage("زمان پاسخ‌گویی تمام شد؛ بریم سراغ پرسش بعدی.");
    game.livesRemaining = Number(result.lives_remaining ?? game.livesRemaining);
    game.correctAnswers = Number(result.correct_answers ?? game.correctAnswers);
    renderPathTrack();
    playArenaImpact("miss");
    const next = document.getElementById("game-next");
    if (result.failed) {
      next.textContent = "تلاش دوباره برای همین مرحله";
      game.retry = () => startGame(game.categorySlug);
      setGameMessage("سه جانت تمام شد؛ برای تلاش دوباره ۵۰ سکه لازم است.");
    } else next.textContent = "پرسش بعدی";
    next.hidden = false;
    void refreshPlayer({ retries: 0 });
  } catch (error) {
    game.answered = false;
    setGameMessage(error.message);
  }
}

async function submitAnswer(selected, selectedButton) {
  if (game.answered) return;
  game.answered = true;
  stopQuestionTimer();
  document.querySelectorAll(".game-option").forEach((button) => { button.disabled = true; });
  try {
    const result = await api(`/api/sessions/${game.sessionId}/answers`, {
      method: "POST",
      body: JSON.stringify({ question_id: game.question.id, selected_option: selected }),
    });
    const buttons = [...document.querySelectorAll(".game-option")];
    selectedButton.classList.add(result.correct ? "correct" : "incorrect");
    try { tg?.HapticFeedback?.notificationOccurred?.(result.correct ? "success" : "error"); } catch { /* optional */ }
    if (!result.correct) buttons[result.correct_option]?.classList.add("correct");
    setGameMessage(result.timed_out
      ? "زمان پاسخ‌گویی تمام شد؛ این سؤال امتیازی نداشت."
      : result.correct
        ? `آفرین! ۱۰ امتیاز گرفتی. ${result.explanation || ""}`
        : `این بار درست نبود. ${result.explanation || ""}`);
    game.count += 1;
    game.livesRemaining = Number(result.lives_remaining ?? game.livesRemaining);
    game.correctAnswers = Number(result.correct_answers ?? game.correctAnswers);
    renderPathTrack();
    playArenaImpact(result.correct ? "hit" : "miss");
    document.getElementById("game-progress").textContent = `درست ${game.correctAnswers}/۵ · ❤️ ${game.livesRemaining}`;
    const next = document.getElementById("game-next");
    if (result.failed) {
      next.textContent = "تلاش دوباره برای همین مرحله";
      game.retry = () => startGame(game.categorySlug);
      setGameMessage("سه جانت تمام شد؛ پیشرفت مرحله‌های قبلی حفظ شده. برای تلاش دوباره ۵۰ سکه لازم است.");
    } else {
      next.textContent = "سؤال بعدی";
    }
    next.hidden = false;
    void refreshPlayer({ retries: 0 });
  } catch (error) {
    game.answered = false;
    document.querySelectorAll(".game-option").forEach((button) => { button.disabled = false; });
    setGameMessage(error.message);
  }
}

async function finishGame(failed = false) {
  game.finished = true;
  try {
    const { session, failed: serverFailed, coins_awarded: coinsAwarded, stage_details: stageDetails } = await api(`/api/sessions/${game.sessionId}/complete`, { method: "POST" });
    game.stageDetails = stageDetails || game.stageDetails;
    renderBossIntro();
    const lost = failed || serverFailed || session?.status === "abandoned";
    gameBack.classList.toggle("arena-victory", !lost);
    gameBack.classList.toggle("arena-defeat", lost);
    stopQuestionTimer();
    document.getElementById("game-timer").textContent = lost ? "پایان تلاش" : "مرحله کامل شد";
    document.getElementById("game-progress").textContent = lost ? "سه جان تمام شد" : game.stageDetails?.is_boss ? "فصل آموزشی بعدی آزاد شد" : "مرحله بعدی باز شد";
    document.getElementById("game-question").textContent = lost
      ? `این تلاش تمام شد؛ ${Number(session?.correct_answers || game.correctAnswers).toLocaleString("fa-IR")} پاسخ درست دادی.`
      : `مرحله ${Number(session?.stage_number || game.stageNumber).toLocaleString("fa-IR")} را کامل کردی! امتیاز: ${Number(session.score).toLocaleString("fa-IR")}`;
    document.getElementById("game-options").replaceChildren();
    setGameMessage(lost
      ? "مرحله‌های قبلی جنگل حفظ شده‌اند. برای شروع دوباره همین مرحله ۵۰ سکه لازم است."
      : game.stageDetails?.is_boss
        ? `👑 ${game.stageDetails.boss.name} را شکست دادی و ${Number(coinsAwarded || 0).toLocaleString("fa-IR")} سکه گرفتی! فصل بعدی کتاب آموزشی آزاد شد؛ بعد از بستن این پنجره می‌توانی آن را بخوانی.`
        : `آفرین! پنج پاسخ درست دادی و مسیرت یک مرحله جلو رفت؛ ${Number(coinsAwarded || 0).toLocaleString("fa-IR")} سکه جایزه گرفتی.`);
    const next = document.getElementById("game-next");
    next.textContent = lost ? "تلاش دوباره برای همین مرحله" : "بستن";
    if (lost) game.retry = () => startGame(game.categorySlug);
    next.hidden = false;
    void refreshPlayer({ retries: 0 });
  } catch (error) {
    setGameMessage(error.message);
  }
}

document.getElementById("daily-quest-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-claim-quest]");
  if (!button || button.disabled) return;
  button.disabled = true;
  button.textContent = "در حال دریافت…";
  try {
    const result = await api(`/api/quests/${encodeURIComponent(button.dataset.claimQuest)}/claim`, { method: "POST" });
    celebrateDiscovery("🎁", "پاداش مأموریت دریافت شد", result.rewards);
    await refreshPlayer();
  } catch (error) {
    button.disabled = false;
    button.textContent = "دریافت پاداش";
    showNotice(error.message);
  }
});

document.querySelectorAll("[data-category]").forEach((button) => {
  button.addEventListener("click", () => { telegramHaptic("light"); void openForest(button.dataset.category); });
});
const authBack = document.getElementById("auth-back");
const authStatus = document.getElementById("auth-status");
function closeAuth() { authBack.hidden = true; }
function openAuth() {
  const loginButton = document.getElementById("telegram-oidc-login");
  const logoutButton = document.getElementById("browser-logout");
  if (hasAuth()) {
    if (!tg?.initData && browserSessionAuthenticated) {
      authBack.hidden = false;
      loginButton.hidden = true;
      logoutButton.hidden = false;
      authStatus.textContent = "وارد حساب MushMind هستی؛ ورودت روی این مرورگر تا ۳۰ روز ماندگار می‌مونه.";
      return;
    }
    void refreshPlayer();
    showNotice("حساب تلگرام شما به MushMind متصل است.");
    return;
  }
  loginButton.hidden = false;
  loginButton.disabled = false;
  logoutButton.hidden = true;
  authBack.hidden = false;
  authStatus.textContent = widgetConfig?.telegram_oidc_enabled
    ? "برای ورود امن، تأیید را در پنجره رسمی تلگرام انجام بده."
    : "ورود مرورگری تلگرام هنوز پیکربندی نشده؛ می‌توانی از طریق بات وارد بازی شوی.";
}
async function loadTelegramLoginSdk() {
  if (window.Telegram?.Login?.auth) return;
  if (!telegramLoginScriptPromise) {
    telegramLoginScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://oauth.telegram.org/js/telegram-login.js?6";
      script.async = true;
      script.onload = () => window.Telegram?.Login?.auth ? resolve() : reject(new Error("کتابخانه ورود تلگرام بارگذاری نشد."));
      script.onerror = () => reject(new Error("ارتباط با سرویس ورود تلگرام برقرار نشد."));
      document.head.append(script);
    });
  }
  await telegramLoginScriptPromise;
}
async function startTelegramOidcLogin() {
  if (!widgetConfig?.telegram_oidc_enabled || !widgetConfig?.telegram_login_client_id) {
    authStatus.textContent = "برای فعال‌سازی ورود مرورگری، Client ID تلگرام باید در تنظیمات سرور ثبت شود.";
    return;
  }
  const loginButton = document.getElementById("telegram-oidc-login");
  loginButton.disabled = true;
  authStatus.textContent = "در حال آماده‌سازی تأیید امن تلگرام…";
  try {
    const nonceResponse = await fetch("/api/auth/telegram-oidc/nonce", { method: "POST", cache: "no-store" });
    const noncePayload = await nonceResponse.json().catch(() => ({}));
    if (!nonceResponse.ok || !noncePayload.nonce) throw new Error("آماده‌سازی ورود تلگرام ناموفق بود.");
    await loadTelegramLoginSdk();
    window.Telegram.Login.auth({
      client_id: Number(widgetConfig.telegram_login_client_id),
      scope: ["openid", "profile"],
      nonce: noncePayload.nonce,
      lang: "fa"
    }, async (result) => {
      if (result?.error) {
        authStatus.textContent = "ورود لغو شد یا تلگرام نتوانست تأیید را کامل کند.";
        loginButton.disabled = false;
        return;
      }
      if (!result?.id_token) {
        authStatus.textContent = "پاسخ معتبر از تلگرام دریافت نشد؛ دوباره تلاش کن.";
        loginButton.disabled = false;
        return;
      }
      authStatus.textContent = "در حال بررسی امضای هویت تلگرام…";
      try {
        const response = await fetch("/api/auth/telegram-oidc", {
          method: "POST", cache: "no-store", credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id_token: result.id_token, nonce: noncePayload.nonce })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload.player) throw new Error(
          payload.error === "telegram_oidc_auth_invalid"
            ? "اعتبارسنجی هویت تلگرام ناموفق بود؛ دوباره وارد شو."
            : "ورود تلگرام در حال حاضر در دسترس نیست."
        );
        browserSessionAuthenticated = true;
        closeAuth();
        showNotice("خوش اومدی " + (payload.player?.first_name || "کاوشگر") + "! حساب بازی متصل شد. 🍄");
        await refreshPlayer();
        void refreshExploration();
        if (pendingForestSlug) {
          const slug = pendingForestSlug;
          pendingForestSlug = null;
          void openForest(slug);
        }
      } catch (error) {
        authStatus.textContent = error.message || "ورود انجام نشد.";
        loginButton.disabled = false;
      }
    });
  } catch (error) {
    authStatus.textContent = error.message || "ورود تلگرام آماده نشد.";
    loginButton.disabled = false;
  }
}
document.getElementById("telegram-oidc-login").addEventListener("click", startTelegramOidcLogin);
document.getElementById("browser-logout").addEventListener("click", async () => {
  const button = document.getElementById("browser-logout");
  button.disabled = true;
  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST", cache: "no-store", credentials: "same-origin",
      headers: { "content-type": "application/json" }, body: "{}"
    });
    if (!response.ok) throw new Error("خروج از حساب انجام نشد؛ دوباره تلاش کن.");
    browserSessionAuthenticated = false;
    closeAuth();
    showNotice("با موفقیت از حساب خارج شدی.");
  } catch (error) {
    authStatus.textContent = error.message || "خروج از حساب انجام نشد.";
  } finally {
    button.disabled = false;
  }
});
document.getElementById("account-button").addEventListener("click", openAuth);
document.getElementById("auth-close").addEventListener("click", closeAuth);
authBack.addEventListener("click", event => { if (event.target === authBack) closeAuth(); });
async function loadTelegramAuthConfig() {
  try {
    const response = await fetch("/api/auth/config", { cache: "no-store" });
    if (response.ok) widgetConfig = await response.json();
  } catch { /* Mini App auth does not depend on browser login configuration. */ }
}
async function loadBrowserSession() {
  if (tg?.initData) return;
  try {
    sessionStorage.removeItem("mushmind.telegram.oidc.auth");
    sessionStorage.removeItem("mushmind.telegram.auth");
  } catch { /* Old tab-scoped credentials are no longer used. */ }
  try {
    const response = await fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" });
    const payload = await response.json().catch(() => ({}));
    browserSessionAuthenticated = Boolean(response.ok && payload.authenticated && payload.player);
    if (browserSessionAuthenticated) {
      await refreshPlayer({ retries: 0 });
      void refreshExploration();
    }
  } catch {
    browserSessionAuthenticated = false;
  }
}
document.getElementById("game-close").addEventListener("click", closeGame);
document.getElementById("game-next").addEventListener("click", () => {
  if (game.retry) {
    const retry = game.retry;
    game.retry = null;
    void retry();
  } else if (game.finished) closeGame();
  else if (game.sessionId && game.answered) loadQuestion();
  else closeGame();
});
gameBack.addEventListener("click", (event) => { if (event.target === gameBack) closeGame(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") { notice.hidden = true; closeGame(); } });

if (tg) {
  tg.ready(); tg.expand();
  document.documentElement.classList.add("telegram-mini-app");
  const syncTelegramTheme = () => {
    const theme = tg.themeParams || {}, root = document.documentElement;
    for (const [key, cssVar] of Object.entries({
      bg_color:"--tg-bg-color", text_color:"--tg-text-color", hint_color:"--tg-hint-color",
      button_color:"--tg-button-color", button_text_color:"--tg-button-text-color",
      secondary_bg_color:"--tg-secondary-bg-color"
    })) if (theme[key]) root.style.setProperty(cssVar, theme[key]);
    root.dataset.telegramColorScheme = tg.colorScheme || "dark";
  };
  syncTelegramTheme(); tg.onEvent?.("themeChanged", syncTelegramTheme);
  // BackButton is managed by the app-shell navigation controller below.
  if (tg.isVersionAtLeast("6.1")) {
    tg.setHeaderColor("#193f32");
    tg.setBackgroundColor("#193f32");
  }

  // Defer nonessential dashboard reads until the player approaches those sections.
  const dataObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      if (entry.target.matches(".player-dashboard")) void refreshPlayer();
      if (entry.target.matches(".exploration-section")) void refreshExploration();
    });
  }, { rootMargin: "320px 0px" });

  const dashboard = document.querySelector(".player-dashboard");
  const exploration = document.querySelector(".exploration-section");
  if (dashboard) dataObserver.observe(dashboard);
  if (exploration) dataObserver.observe(exploration);
}

void loadTelegramAuthConfig();
if (tg?.initData) void refreshPlayer({ retries: 0 });
else void loadBrowserSession();


// v0.4: real in-app navigation instead of a scrolling landing page.
let activePage = "home";
const appPages = [...document.querySelectorAll("[data-page]")];
const pageNavButtons = [...document.querySelectorAll("[data-page-target]")];
const pageRefreshState = new Set();

function syncMiniAppBackButton() {
  if (!tg?.BackButton) return;
  const modalOpen = !gameBack.hidden || !authBack.hidden;
  if (modalOpen || activePage !== "home") tg.BackButton.show();
  else tg.BackButton.hide();
}

function showPage(page, { focus = false } = {}) {
  if (!appPages.some((element) => element.dataset.page === page)) return;
  activePage = page;
  appPages.forEach((element) => { element.hidden = element.dataset.page !== page; });
  pageNavButtons.forEach((button) => {
    const active = button.dataset.pageTarget === page;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.querySelectorAll("[data-go-page]").forEach((button) => {
    button.setAttribute("aria-current", button.dataset.goPage === page ? "page" : "false");
  });
  window.scrollTo({ top: 0, behavior: "instant" });
  syncMiniAppBackButton();

  // Load each section on first visit, then let existing game actions refresh it.
  if (hasAuth() && !pageRefreshState.has(page)) {
    if (page === "profile" || page === "quests") {
      pageRefreshState.add(page);
      void refreshPlayer({ retries: 0 });
    }
    if (page === "collection") {
      pageRefreshState.add(page);
      void refreshExploration();
    }
  }
  if (focus) document.getElementById(`page-${page}`)?.focus?.();
}

document.addEventListener("click", (event) => {
  const pageButton = event.target.closest("[data-page-target], [data-go-page]");
  if (!pageButton) return;
  const page = pageButton.dataset.pageTarget || pageButton.dataset.goPage;
  if (!page) return;
  telegramHaptic("light");
  showPage(page);
});

document.getElementById("profile-login-button")?.addEventListener("click", openAuth);

// Telegram's native Back button follows the in-app navigation stack.
if (tg?.BackButton) {
  tg.BackButton.onClick(() => {
    if (!gameBack.hidden) { closeGame(); return; }
    if (!authBack.hidden) { closeAuth(); return; }
    if (activePage !== "home") showPage("home");
  });
  const modalObserver = new MutationObserver(syncMiniAppBackButton);
  modalObserver.observe(gameBack, { attributes: true, attributeFilter: ["hidden"] });
  modalObserver.observe(authBack, { attributes: true, attributeFilter: ["hidden"] });
}
showPage("home");
if (hasAuth()) {
  void refreshPlayer({ retries: 0 });
  void refreshExploration();
}


// v0.5: tactile feedback, gentle transitions and discovery celebration.
function celebrateDiscovery(icon, title, rewards = {}) {
  const toast = document.createElement("div");
  toast.className = "discovery-toast";
  toast.setAttribute("role", "status");
  const symbol = document.createElement("span");
  symbol.className = "discovery-toast-icon";
  symbol.textContent = icon || "✨";
  const copy = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = title || "کشف تازه!";
  const detail = document.createElement("small");
  const parts = [];
  if (Number.isFinite(Number(rewards.xp))) parts.push(`+${Number(rewards.xp).toLocaleString("fa-IR")} XP`);
  if (Number.isFinite(Number(rewards.coins))) parts.push(`+${Number(rewards.coins).toLocaleString("fa-IR")} سکه`);
  detail.textContent = parts.join(" · ") || "به کلکسیونت اضافه شد";
  copy.append(heading, detail);
  toast.append(symbol, copy);
  document.body.append(toast);
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  window.setTimeout(() => {
    toast.classList.remove("is-visible");
    window.setTimeout(() => toast.remove(), 350);
  }, 3000);
  const burst = document.createElement("div");
  burst.className = "discovery-burst";
  burst.setAttribute("aria-hidden", "true");
  ["✨", "🍄", "🌟", "🌿", "✨", "⭐"].forEach((particle, index) => {
    const item = document.createElement("span");
    item.textContent = particle;
    item.style.setProperty("--particle-index", String(index));
    burst.append(item);
  });
  document.body.append(burst);
  window.setTimeout(() => burst.remove(), 1100);
}

// Reveal sections and collection entries in a restrained staggered rhythm.
const pageMotionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("motion-in");
    pageMotionObserver.unobserve(entry.target);
  });
}, { threshold: 0.12 });
document.querySelectorAll(".home-shortcuts .shortcut-card, .quest-page-card, .quest-encouragement, .profile-card, .profile-progress-card, .achievement-card").forEach((element, index) => {
  element.style.setProperty("--motion-delay", `${Math.min(index, 4) * 65}ms`);
  pageMotionObserver.observe(element);
});

const accountButton = document.getElementById("account-button");
accountButton?.addEventListener("click", openAuth);

// Keep the Telegram back control in sync with pages and modal state.
