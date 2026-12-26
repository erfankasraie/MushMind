const levels = [...document.querySelectorAll(".level")];
const footer = document.getElementById("footer");
const notice = document.querySelector(".notice-back");
const gameBack = document.getElementById("game-back");
const tg = window.Telegram?.WebApp;
const game = { sessionId: null, question: null, answered: false, finished: false, count: 0 };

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

const updateFooter = () => footer.classList.toggle("hidden", window.scrollY > 120);
window.addEventListener("scroll", updateFooter, { passive: true });
updateFooter();

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-notice]");
  if (trigger) showNotice(trigger.dataset.notice);
  if (event.target === notice || event.target.closest(".notice button")) notice.hidden = true;
});

async function api(path, options = {}) {
  if (!tg?.initData) throw new Error("برای ورود و بازی، MushMind را از داخل بات تلگرام باز کن.");
  const response = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      authorization: `tma ${tg.initData}`,
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const messages = {
      category_has_no_questions: "برای این مرحله هنوز سؤالی ثبت نشده است.",
      question_already_answered: "این سؤال قبلاً پاسخ داده شده است.",
      telegram_auth_required: "اعتبار ورود تلگرام منقضی شده؛ مینی‌اپ را دوباره باز کن.",
    };
    throw new Error(messages[payload.error] || "ارتباط با سرور ناموفق بود. دوباره تلاش کن.");
  }
  return payload;
}

async function refreshPlayer({ retries = 1 } = {}) {
  const pointsEl = document.getElementById("player-points");
  const coinsEl = document.getElementById("player-coins");
  if (!tg?.initData) {
    pointsEl.textContent = "—";
    coinsEl.textContent = "—";
    return false;
  }

  pointsEl.textContent = "…";
  coinsEl.textContent = "…";

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const { player } = await api("/api/me");
      pointsEl.textContent = Number(player.points).toLocaleString("fa-IR");
      coinsEl.textContent = Number(player.coins).toLocaleString("fa-IR");
      pointsEl.setAttribute("aria-label", "امتیاز");
      coinsEl.setAttribute("aria-label", "سکه");
      return true;
    } catch (error) {
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        continue;
      }
      pointsEl.textContent = "—";
      coinsEl.textContent = "—";
      pointsEl.setAttribute("aria-label", "امتیاز در دسترس نیست");
      coinsEl.setAttribute("aria-label", "سکه در دسترس نیست");
      showNotice(error.message);
    }
  }
  return false;
}

function setGameMessage(message) {
  document.getElementById("game-feedback").textContent = message || "";
}

function openGame() {
  gameBack.hidden = false;
  document.body.classList.add("game-open");
  tg?.expand();
}

function closeGame() {
  gameBack.hidden = true;
  document.body.classList.remove("game-open");
}

async function startGame(slug) {
  try {
    if (!tg?.initData) throw new Error("برای شروع بازی، ابتدا از طریق بات تلگرام وارد MushMind شو.");
    const categories = await fetch("/api/categories").then((r) => r.json());
    const category = categories.categories?.find((item) => item.slug === slug);
    if (!category) throw new Error("این مرحله در حال حاضر فعال نیست.");
    const { session } = await api("/api/sessions", {
      method: "POST", body: JSON.stringify({ category_id: category.id }),
    });
    game.sessionId = session.id;
    game.count = 0;
    game.finished = false;
    document.getElementById("game-title").textContent = category.title_fa;
    openGame();
    await loadQuestion();
  } catch (error) {
    showNotice(error.message);
  }
}

async function loadQuestion() {
  game.answered = false;
  setGameMessage("");
  document.getElementById("game-next").hidden = true;
  const optionsEl = document.getElementById("game-options");
  optionsEl.replaceChildren();
  try {
    const result = await api(`/api/sessions/${game.sessionId}/questions`);
    if (result.finished || !result.question) return finishGame();
    game.question = result.question;
    document.getElementById("game-progress").textContent = `پرسش ${(game.count + 1).toLocaleString("fa-IR")}`;
    document.getElementById("game-question").textContent = game.question.prompt;
    game.question.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "game-option";
      button.textContent = option;
      button.addEventListener("click", () => submitAnswer(index, button));
      optionsEl.append(button);
    });
  } catch (error) {
    setGameMessage(error.message);
  }
}

async function submitAnswer(selected, selectedButton) {
  if (game.answered) return;
  game.answered = true;
  document.querySelectorAll(".game-option").forEach((button) => { button.disabled = true; });
  try {
    const result = await api(`/api/sessions/${game.sessionId}/answers`, {
      method: "POST",
      body: JSON.stringify({ question_id: game.question.id, selected_option: selected }),
    });
    const buttons = [...document.querySelectorAll(".game-option")];
    selectedButton.classList.add(result.correct ? "correct" : "incorrect");
    if (!result.correct) buttons[result.correct_option]?.classList.add("correct");
    setGameMessage(result.correct
      ? `آفرین! ۱۰ امتیاز و ۵ سکه گرفتی. ${result.explanation || ""}`
      : `این بار درست نبود. ${result.explanation || ""}`);
    game.count += 1;
    document.getElementById("game-next").textContent = "سؤال بعدی";
    document.getElementById("game-next").hidden = false;
    await refreshPlayer();
  } catch (error) {
    game.answered = false;
    document.querySelectorAll(".game-option").forEach((button) => { button.disabled = false; });
    setGameMessage(error.message);
  }
}

async function finishGame() {
  game.finished = true;
  try {
    const { session } = await api(`/api/sessions/${game.sessionId}/complete`, { method: "POST" });
    document.getElementById("game-progress").textContent = "پایان بازی";
    document.getElementById("game-question").textContent =
      `آزمون تمام شد! امتیاز این دور: ${Number(session.score).toLocaleString("fa-IR")}`;
    document.getElementById("game-options").replaceChildren();
    setGameMessage("خسته نباشی! برای بازی دوباره یکی از دنیاها را انتخاب کن.");
    const next = document.getElementById("game-next");
    next.textContent = "بستن";
    next.hidden = false;
    await refreshPlayer();
  } catch (error) {
    setGameMessage(error.message);
  }
}

document.querySelectorAll("[data-category]").forEach((button) => {
  button.addEventListener("click", () => startGame(button.dataset.category));
});
document.getElementById("account-button").addEventListener("click", () => {
  if (!tg?.initData) return showNotice("برای ساخت حساب و ذخیره امتیازها، MushMind را از داخل بات تلگرام باز کن.");
  refreshPlayer();
  showNotice("حساب تلگرام شما به MushMind متصل است.");
});
document.getElementById("game-close").addEventListener("click", closeGame);
document.getElementById("game-next").addEventListener("click", () => {
  if (game.finished) closeGame();
  else if (game.sessionId && game.answered) loadQuestion();
  else closeGame();
});
gameBack.addEventListener("click", (event) => { if (event.target === gameBack) closeGame(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") { notice.hidden = true; closeGame(); } });

if (tg) {
  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast("6.1")) {
    tg.setHeaderColor("#193f32");
    tg.setBackgroundColor("#193f32");
  }
  refreshPlayer();
}
