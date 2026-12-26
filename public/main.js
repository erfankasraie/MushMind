const levels = [...document.querySelectorAll(".level")];
const footer = document.getElementById("footer");
const modal = document.querySelector(".notice-back");

const activeObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      levels.forEach((level) => level.classList.remove("active"));
      entry.target.classList.add("active");
    });
  },
  { threshold: 0.58 },
);
levels.forEach((level) => activeObserver.observe(level));

const updateFooter = () => footer.classList.toggle("hidden", window.scrollY > 120);
window.addEventListener("scroll", updateFooter, { passive: true });
updateFooter();

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-notice]");
  if (trigger) {
    modal.querySelector("p").textContent = trigger.dataset.notice;
    modal.hidden = false;
  } else if (event.target === modal || event.target.closest(".notice button")) {
    modal.hidden = true;
  }
});

// Telegram Mini App support is loaded only inside Telegram.
if (location.hash.includes("tgWebApp")) {
  const sdk = document.createElement("script");
  sdk.src = "https://telegram.org/js/telegram-web-app.js";
  sdk.onload = () => {
    const tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();
    if (tg.isVersionAtLeast("6.1")) {
      tg.setHeaderColor("#193f32");
      tg.setBackgroundColor("#193f32");
    }
    if (tg.isVersionAtLeast("7.7")) tg.disableVerticalSwipes();
  };
  document.head.append(sdk);
}
