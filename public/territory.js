const canvas = document.getElementById("world");
const ctx = canvas.getContext("2d", { alpha: false });
const TILE = 24;
const WORLD_W = 120;
const WORLD_H = 42;
const world = Array.from({ length: WORLD_H }, () => Array(WORLD_W).fill(0));
const player = { x: 7 * TILE, y: 10 * TILE, w: 17, h: 29, vx: 0, vy: 0, grounded: false, facing: 1 };
const input = { left: false, right: false };
const inventory = { wood: 0, stone: 0, mushrooms: 0, dirt: 8 };
const territoryStats = { xp: 0, coins: 0 };
let territoryStateReady = false;
let interactionPending = false;
const camera = { x: 0, y: 0 };
const scenery = { trees: [], mushrooms: [], clouds: [], glowcaps: [], landmarks: [] };
const particles = [];
const art = {};
for (const [name, src] of Object.entries({
  tree: "/game-art/forest-curved-tree.png",
  mushroom: "/game-art/forest-mushroom.png",
  fir: "/game-art/fir-tree.png",
  cloud: "/game-art/cloud.png"
})) {
  const image = new Image();
  image.src = src;
  art[name] = image;
}
let lastTime = 0;
let jumpQueued = false;
let hintTimer;

function terrainHeight(x) {
  return 25 + Math.round(Math.sin(x * 0.19) * 1.6 + Math.sin(x * 0.047) * 2.4);
}
for (let x = 0; x < WORLD_W; x += 1) {
  const surface = terrainHeight(x);
  for (let y = surface; y < WORLD_H; y += 1) world[y][x] = y === surface ? 1 : y < surface + 4 ? 2 : 3;
  if (x % 17 === 6 && surface > 4) {
    for (let y = surface - 1; y > surface - 5; y -= 1) world[y][x] = 4;
    for (let dx = -2; dx <= 2; dx += 1) for (let dy = -2; dy <= 1; dy += 1) {
      if (Math.abs(dx) + Math.abs(dy) < 4 && x + dx >= 0) world[surface - 5 + dy][x + dx] = 5;
    }
  }
}
// Deterministic resource veins and landmarks keep the world readable between visits.
for (let x = 9; x < WORLD_W - 4; x += 1) {
  const surface = terrainHeight(x);
  if (x % 11 === 4 && surface + 8 < WORLD_H) {
    world[surface + 7][x] = 6;
    if (x + 1 < WORLD_W) world[surface + 7][x + 1] = 6;
  }
  if (x % 19 === 8) scenery.trees.push({ x: x * TILE - 34, y: surface * TILE - 104, kind: x % 2 ? "tree" : "fir", w: 92, h: 112 });
  if (x % 7 === 2) scenery.mushrooms.push({ x: x * TILE - 10, y: surface * TILE - 31, w: 34, h: 34 });
  if (x > 18 && x % 17 === 10) scenery.glowcaps.push({ id: `territory-glowcap-${x}`, x: x * TILE + 12, y: surface * TILE - 12, collected: false, phase: x * .7 });
  if (x > 24 && x % 31 === 15) scenery.landmarks.push({ id: `territory-landmark-${x}`, x: x * TILE + 12, y: surface * TILE - 18, discovered: false, name: ["سنگ‌نشان کهن", "فانوس قارچی", "درخت نگهبان"][scenery.landmarks.length % 3] });
}
for (let i = 0; i < 7; i += 1) scenery.clouds.push({ x: i * 520 + 70, y: 38 + (i % 3) * 34, w: 104 + (i % 2) * 34, h: 56 });

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.imageSmoothingEnabled = false;
}
new ResizeObserver(resize).observe(canvas);
resize();

function solidAt(px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  return ty >= WORLD_H || tx < 0 || tx >= WORLD_W || (ty >= 0 && world[ty][tx] !== 0);
}
function collides(x, y) {
  return solidAt(x + 2, y + 2) || solidAt(x + player.w - 2, y + 2) ||
    solidAt(x + 2, y + player.h - 1) || solidAt(x + player.w - 2, y + player.h - 1);
}
function move(dt) {
  const speed = 155;
  player.vx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (player.vx) player.facing = Math.sign(player.vx);
  player.x += player.vx * speed * dt;
  if (collides(player.x, player.y)) {
    const step = Math.sign(player.vx) * 2;
    for (let i = 0; i < 12 && collides(player.x, player.y); i += 1) player.x -= step;
    player.vx = 0;
  }
  if (jumpQueued && player.grounded) { player.vy = -330; player.grounded = false; }
  jumpQueued = false;
  player.vy = Math.min(560, player.vy + 900 * dt);
  player.y += player.vy * dt;
  if (collides(player.x, player.y)) {
    const direction = Math.sign(player.vy);
    for (let i = 0; i < 16 && collides(player.x, player.y); i += 1) player.y -= direction * 2;
    if (direction > 0) player.grounded = true;
    player.vy = 0;
  } else player.grounded = false;
  player.x = Math.max(0, Math.min(WORLD_W * TILE - player.w, player.x));
}
function drawTile(type, x, y, size) {
  const palette = { 1: "#6da85c", 2: "#8a593e", 3: "#626d73", 4: "#a66b42", 5: "#39734c" };
  ctx.fillStyle = palette[type] || "#000";
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = type === 1 ? "#a5d27a" : "#ffffff12";
  ctx.fillRect(x, y, size, Math.max(2, size * .12));
  ctx.fillStyle = "#0b241e22";
  ctx.fillRect(x + size * .82, y, Math.max(1, size * .08), size);
  if (type === 3) { ctx.fillStyle = "#a9b5b555"; ctx.fillRect(x + size * .25, y + size * .35, 3, 3); }
  if (type === 5) { ctx.fillStyle = "#f4d58c55"; ctx.fillRect(x + size * .3, y + size * .35, 3, 3); }
  if (type === 6) {
    ctx.fillStyle = "#3d6570"; ctx.fillRect(x + 3, y + 3, size - 6, size - 6);
    ctx.fillStyle = "#8de5d1"; ctx.fillRect(x + 7, y + 5, 5, 8); ctx.fillRect(x + 14, y + 12, 4, 7);
    ctx.fillStyle = "#d5fff0"; ctx.fillRect(x + 8, y + 5, 2, 2);
  }
}
function drawBackdrop(w, h, time) {
  // Soft distant ridges and drifting clouds create depth without hiding the playable terrain.
  ctx.fillStyle = "#679f91";
  ctx.beginPath(); ctx.moveTo(0, h * .58);
  for (let x = 0; x <= w + 24; x += 24) ctx.lineTo(x, h * (.53 + Math.sin((x + camera.x * .12) * .006) * .035));
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  for (const cloud of scenery.clouds) {
    const x = ((cloud.x - camera.x * .22 + time * .008) % (WORLD_W * TILE + 220) + WORLD_W * TILE + 220) % (WORLD_W * TILE + 220) - 100;
    const y = cloud.y - camera.y * .08;
    if (art.cloud.complete && art.cloud.naturalWidth) ctx.drawImage(art.cloud, x, y, cloud.w, cloud.h);
    else {
      ctx.fillStyle = "#f3fff0a8";
      ctx.fillRect(x + 18, y + 12, cloud.w * .58, 17);
      ctx.fillRect(x + 32, y + 3, cloud.w * .32, 16);
    }
  }
}
function drawInteractables() {
  const time = performance.now() * .001;
  for (const item of scenery.glowcaps) {
    if (item.collected) continue;
    const x = item.x - camera.x, y = item.y - camera.y;
    if (x < -18 || x > canvas.clientWidth + 18) continue;
    const bob = Math.sin(time * 2.8 + item.phase) * 2;
    ctx.fillStyle = "#b8f2cf33"; ctx.beginPath(); ctx.arc(x, y - 5 + bob, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e9fff0"; ctx.fillRect(x - 2, y - 4 + bob, 4, 8);
    ctx.fillStyle = "#8fe0c0"; ctx.fillRect(x - 7, y - 8 + bob, 14, 5);
    ctx.fillStyle = "#fff3b0"; ctx.fillRect(x - 2, y - 7 + bob, 2, 2);
  }
  for (const item of scenery.landmarks) {
    const x = item.x - camera.x, y = item.y - camera.y;
    if (x < -30 || x > canvas.clientWidth + 30) continue;
    const pulse = Math.sin(time * 2 + item.x) * 2;
    ctx.fillStyle = item.discovered ? "#e8d89a" : "#9de8d5";
    ctx.globalAlpha = item.discovered ? .45 : .8;
    ctx.beginPath(); ctx.arc(x, y - 11, 9 + pulse, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#365d50"; ctx.fillRect(x - 5, y - 8, 10, 20);
    ctx.fillStyle = item.discovered ? "#d8c38b" : "#b8f4dc"; ctx.fillRect(x - 8, y - 17, 16, 7);
    ctx.fillStyle = "#fff4c5"; ctx.fillRect(x - 2, y - 16, 4, 3);
    if (item.discovered) { ctx.fillStyle = "#fff2c9"; ctx.fillRect(x + 8, y - 25, 3, 3); }
  }
}
function drawScenery() {
  for (const item of scenery.trees) {
    const x = Math.round(item.x - camera.x), y = Math.round(item.y - camera.y);
    if (x < -item.w || x > canvas.clientWidth + item.w) continue;
    const sprite = art[item.kind];
    if (sprite?.complete && sprite.naturalWidth) ctx.drawImage(sprite, x, y, item.w, item.h);
    else {
      ctx.fillStyle = "#684b38"; ctx.fillRect(x + 39, y + 48, 13, 64);
      ctx.fillStyle = "#39734c"; ctx.fillRect(x + 8, y + 13, 76, 52);
      ctx.fillStyle = "#6da85c"; ctx.fillRect(x + 20, y, 52, 30);
    }
  }
  for (const item of scenery.mushrooms) {
    const x = Math.round(item.x - camera.x), y = Math.round(item.y - camera.y);
    if (x < -item.w || x > canvas.clientWidth + item.w) continue;
    if (art.mushroom?.complete && art.mushroom.naturalWidth) ctx.drawImage(art.mushroom, x, y, item.w, item.h);
    else {
      ctx.fillStyle = "#f7e9c8"; ctx.fillRect(x + 13, y + 13, 7, 18);
      ctx.fillStyle = "#d94e54"; ctx.fillRect(x + 4, y + 5, 25, 11);
      ctx.fillStyle = "#fff2d6"; ctx.fillRect(x + 10, y + 8, 4, 3);
    }
  }
}
function burst(x, y, color, count = 8) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.PI * 2 * i / count;
    const speed = 35 + (i % 3) * 22;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 22, life: .48, max: .48, color, size: 2 + i % 3 });
  }
}
function drawParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 95 * dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - camera.x), Math.round(p.y - camera.y), p.size, p.size);
  }
  ctx.globalAlpha = 1;
}
function drawTarget() {
  const target = targetTile();
  if (target.x < 0 || target.x >= WORLD_W || target.y < 0 || target.y >= WORLD_H) return;
  const x = target.x * TILE - camera.x, y = target.y * TILE - camera.y;
  ctx.strokeStyle = world[target.y][target.x] ? "#fff1a6" : "#ffffff70";
  ctx.lineWidth = 2; ctx.strokeRect(Math.round(x) + 2, Math.round(y) + 2, TILE - 4, TILE - 4);
}
function drawPlayer() {
  const x = Math.round(player.x - camera.x), y = Math.round(player.y - camera.y);
  ctx.fillStyle = "#302b36"; ctx.fillRect(x + 3, y + 8, 12, 17);
  ctx.fillStyle = "#e8b88b"; ctx.fillRect(x + 4, y + 1, 10, 10);
  ctx.fillStyle = "#d94e54"; ctx.fillRect(x + 1, y, 16, 5);
  ctx.fillStyle = "#fff2d6"; ctx.fillRect(x + (player.facing > 0 ? 11 : 4), y + 4, 2, 2);
  ctx.fillStyle = "#4d3650"; ctx.fillRect(x + 3, y + 24, 5, 5); ctx.fillRect(x + 10, y + 24, 5, 5);
}
function render(dt) {
  const width = canvas.width, height = canvas.height;
  const scale = width / Math.max(1, canvas.clientWidth);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  camera.x = Math.max(0, Math.min(WORLD_W * TILE - w, player.x - w * .42));
  camera.y = Math.max(0, Math.min(WORLD_H * TILE - h, player.y - h * .55));
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#72b9bd"); sky.addColorStop(.62, "#b7d6b2"); sky.addColorStop(1, "#e1dfb0");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fff2c477"; ctx.beginPath(); ctx.arc(w * .78, h * .16, 19, 0, Math.PI * 2); ctx.fill();
  drawBackdrop(w, h, performance.now());
  const startX = Math.max(0, Math.floor(camera.x / TILE));
  const endX = Math.min(WORLD_W, Math.ceil((camera.x + w) / TILE) + 1);
  const startY = Math.max(0, Math.floor(camera.y / TILE));
  const endY = Math.min(WORLD_H, Math.ceil((camera.y + h) / TILE) + 1);
  for (let ty = startY; ty < endY; ty += 1) for (let tx = startX; tx < endX; tx += 1) {
    const type = world[ty][tx];
    if (type) drawTile(type, Math.round(tx * TILE - camera.x), Math.round(ty * TILE - camera.y), TILE);
  }
  drawScenery();
  drawInteractables();
  drawTarget();
  drawPlayer();
  drawParticles(dt);
}
function updateInventory() {
  document.getElementById("wood-count").textContent = inventory.wood;
  document.getElementById("stone-count").textContent = inventory.stone;
  document.getElementById("mushroom-count").textContent = inventory.mushrooms;
  document.getElementById("discovery-count").textContent = scenery.landmarks.filter(item => item.discovered).length + "/" + scenery.landmarks.length;
  document.getElementById("coin-count").textContent = territoryStats.coins;
  document.getElementById("xp-count").textContent = territoryStats.xp;
}
function targetTile() {
  const px = player.x + player.w / 2 + player.facing * TILE * 1.25;
  const py = player.y + player.h * .65 + (player.grounded ? TILE * .75 : 0);
  return { x: Math.floor(px / TILE), y: Math.floor(py / TILE) };
}
function mine() {
  const target = targetTile();
  if (target.x < 0 || target.x >= WORLD_W || target.y < 0 || target.y >= WORLD_H) return;
  const type = world[target.y][target.x];
  if (!type) return;
  if (type === 4 || type === 5) { inventory.wood += 1; burst(target.x * TILE + 12, target.y * TILE + 12, "#a9d77d"); }
  else if (type === 3 || type === 6) { inventory.stone += type === 6 ? 2 : 1; burst(target.x * TILE + 12, target.y * TILE + 12, type === 6 ? "#9be9d8" : "#b8c6c5", 10); }
  else { inventory.dirt += 1; burst(target.x * TILE + 12, target.y * TILE + 12, "#c18a60"); }
  world[target.y][target.x] = 0;
  updateInventory();
  showHint(type === 6 ? "رگهٔ بلور پیدا کردی! +۲ سنگ" : "بلوک استخراج شد!");
}
async function territoryRequest(path, options = {}) {
  const initData = window.Telegram?.WebApp?.initData;
  const headers = { "content-type": "application/json", ...(initData ? { authorization: "tma " + initData } : {}) };
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
    headers: { ...headers, ...(options.headers || {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "territory_request_failed");
  return payload;
}
async function loadTerritoryState() {
  try {
    const state = await territoryRequest("/api/territory/state");
    const interacted = new Set((state.objects || []).filter((item) => Number(item.interacted) === 1).map((item) => item.id));
    for (const item of scenery.glowcaps) item.collected = interacted.has(item.id);
    for (const item of scenery.landmarks) item.discovered = interacted.has(item.id);
    inventory.mushrooms = Number(state.inventory?.mushrooms || 0);
    territoryStats.xp = Number(state.player?.xp || 0);
    territoryStats.coins = Number(state.player?.coins || 0);
    territoryStateReady = true;
    updateInventory();
    document.querySelector(".prototype-note").textContent = "اکتشاف‌ها، قارچ‌ها، XP و سکه‌ها در حساب تو ذخیره می‌شوند؛ استخراج و ساخت‌وساز فعلاً مخصوص همین نشست است.";
  } catch {
    territoryStateReady = false;
    showHint("برای ذخیره اکتشافات و دریافت پاداش، ابتدا وارد MushMind شو.");
  }
}
async function interact() {
  if (interactionPending) return;
  if (!territoryStateReady) return showHint("برای ثبت پیشرفت، ابتدا وارد حساب MushMind شو.");
  const px = player.x + player.w / 2, py = player.y + player.h / 2;
  let nearest = null, nearestDistance = 64;
  for (const item of [...scenery.glowcaps, ...scenery.landmarks]) {
    if (item.collected || item.discovered) continue;
    const distance = Math.hypot(item.x - px, item.y - py);
    if (distance < nearestDistance) { nearest = item; nearestDistance = distance; }
  }
  if (!nearest) return showHint("چیزی نزدیکت نیست؛ اطراف را بیشتر بگرد.");
  interactionPending = true;
  try {
    const result = await territoryRequest("/api/territory/interact", {
      method: "POST",
      body: JSON.stringify({ object_id: nearest.id }),
    });
    if (nearest.id.startsWith("territory-glowcap-")) {
      nearest.collected = true;
      if (result.interacted) inventory.mushrooms += 1;
      burst(nearest.x, nearest.y, "#a9f2d0", 12);
    } else {
      nearest.discovered = true;
      burst(nearest.x, nearest.y - 10, "#d9edaa", 14);
    }
    territoryStats.xp = Number(result.player?.xp ?? territoryStats.xp);
    territoryStats.coins = Number(result.player?.coins ?? territoryStats.coins);
    updateInventory();
    if (result.interacted) {
      const reward = result.rewards || {};
      showHint((result.object?.title_fa || "اکتشاف تازه") + " · +" + (reward.xp || 0) + " XP · +" + (reward.coins || 0) + " سکه");
    } else {
      showHint("این مورد قبلاً در دفتر ماجراجویی تو ثبت شده است.");
    }
  } catch (error) {
    showHint(error.message === "territory_object_not_found"
      ? "این مورد دیگر در دسترس نیست؛ صفحه را تازه‌سازی کن."
      : "ثبت اکتشاف ناموفق بود؛ دوباره تلاش کن.");
  } finally {
    interactionPending = false;
  }
}
function place() {
  const target = targetTile();
  if (target.x < 0 || target.x >= WORLD_W || target.y < 0 || target.y >= WORLD_H || world[target.y][target.x]) return;
  const x = target.x * TILE, y = target.y * TILE;
  if (x < player.x + player.w && x + TILE > player.x && y < player.y + player.h && y + TILE > player.y) return;
  if (inventory.dirt <= 0) return showHint("خاک کافی نداری؛ کمی زمین استخراج کن.");
  world[target.y][target.x] = 2; inventory.dirt -= 1; updateInventory();
  burst(x + TILE / 2, y + TILE / 2, "#d2a27a", 6); showHint("یک بلوک قرار دادی.");
}
function showHint(message) {
  const hint = document.getElementById("world-hint");
  hint.textContent = message; hint.style.opacity = "1";
  clearTimeout(hintTimer); hintTimer = setTimeout(() => { hint.style.opacity = ".35"; }, 1800);
}
function action(name) {
  if (name === "jump") jumpQueued = true;
  if (name === "mine") mine();
  if (name === "place") place();
  if (name === "interact") interact();
}
document.querySelectorAll("[data-control]").forEach((button) => {
  const name = button.dataset.control;
  const start = (event) => {
    event.preventDefault(); button.classList.add("is-pressed");
    if (name === "left" || name === "right") input[name] = true;
    else action(name);
    try { button.setPointerCapture(event.pointerId); } catch {}
  };
  const end = (event) => {
    event.preventDefault(); button.classList.remove("is-pressed");
    if (name === "left" || name === "right") input[name] = false;
  };
  button.addEventListener("pointerdown", start);
  button.addEventListener("pointerup", end);
  button.addEventListener("pointercancel", end);
  button.addEventListener("lostpointercapture", end);
});
window.addEventListener("keydown", (event) => {
  if (["ArrowLeft","ArrowRight","ArrowUp"," ","a","d","w","f","F"].includes(event.key)) event.preventDefault();
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") input.left = true;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") input.right = true;
  if (event.key === "ArrowUp" || event.key === " " || event.key.toLowerCase() === "w") jumpQueued = true;
  if (event.key.toLowerCase() === "e") mine();
  if (event.key.toLowerCase() === "q") place();
  if (event.key.toLowerCase() === "f") interact();
});
window.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") input.left = false;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") input.right = false;
});
document.addEventListener("visibilitychange", () => { if (document.hidden) { input.left = false; input.right = false; } });
function frame(time) {
  const dt = Math.min(.032, (time - (lastTime || time)) / 1000);
  lastTime = time;
  move(dt); render(dt);
  requestAnimationFrame(frame);
}
updateInventory();
loadTerritoryState();
requestAnimationFrame(frame);
