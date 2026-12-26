const levels = [...document.querySelectorAll(".level")];
const footer = document.querySelector(".footer");
const modal = document.querySelector(".notice-back");

const active = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      levels.forEach((node) => node.classList.remove("is-active"));
      entry.target.classList.add("is-active");
    }
  },
  { threshold: 0.58 },
);
levels.forEach((node) => active.observe(node));

new IntersectionObserver(
  ([entry]) => footer.classList.toggle("is-hidden", !entry.isIntersecting),
  { threshold: 0.35 },
).observe(document.querySelector(".hero"));

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-notice]");
  if (trigger) {
    modal.querySelector("p").textContent = trigger.dataset.notice;
    modal.hidden = false;
  } else if (event.target === modal || event.target.closest(".notice button")) {
    modal.hidden = true;
  }
});

// Telegram Mini App: the SDK is loaded only when opened inside Telegram,
// so a blocked telegram.org never slows down the normal website.
if (location.hash.includes("tgWebApp")) {
  const sdk = document.createElement("script");
  sdk.src = "https://telegram.org/js/telegram-web-app.js";
  sdk.onload = () => {
    const tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();
    if (tg.isVersionAtLeast("6.1")) {
      tg.setHeaderColor("#14372e");
      tg.setBackgroundColor("#14372e");
    }
    // Keeps a downward scroll from closing the app.
    if (tg.isVersionAtLeast("7.7")) tg.disableVerticalSwipes();
  };
  document.head.append(sdk);
}
