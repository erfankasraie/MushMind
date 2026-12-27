const canvas = document.getElementById("world");
const ctx = canvas.getContext("2d", { alpha: false });
const TILE = 24;
const WORLD_W = 120;
const WORLD_H = 42;
const world = Array.from({ length: WORLD_H }, () => Array(WORLD_W).fill(0));
const player = { x: 7 * TILE, y: 10 * TILE, w: 17, h: 29, vx: 0, vy: 0, grounded: false, facing: 1 };
const input = { left: false, right: false };
const inventory = { wood: 0, stone: 0, dirt: 8 };
const camera = { x: 0, y: 0 };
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
}
function drawPlayer() {
  const x = Math.round(player.x - camera.x), y = Math.round(player.y - camera.y);
  ctx.fillStyle = "#302b36"; ctx.fillRect(x + 3, y + 8, 12, 17);
  ctx.fillStyle = "#e8b88b"; ctx.fillRect(x + 4, y + 1, 10, 10);
  ctx.fillStyle = "#d94e54"; ctx.fillRect(x + 1, y, 16, 5);
  ctx.fillStyle = "#fff2d6"; ctx.fillRect(x + (player.facing > 0 ? 11 : 4), y + 4, 2, 2);
  ctx.fillStyle = "#4d3650"; ctx.fillRect(x + 3, y + 24, 5, 5); ctx.fillRect(x + 10, y + 24, 5, 5);
}
function render() {
  const width = canvas.width, height = canvas.height;
  const scale = width / Math.max(1, canvas.clientWidth);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  camera.x = Math.max(0, Math.min(WORLD_W * TILE - w, player.x - w * .42));
  camera.y = Math.max(0, Math.min(WORLD_H * TILE - h, player.y - h * .55));
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#83c7c4"); sky.addColorStop(1, "#d4dfb0");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fff2c455"; ctx.fillRect(w * .76, h * .12, 28, 28);
  const startX = Math.max(0, Math.floor(camera.x / TILE));
  const endX = Math.min(WORLD_W, Math.ceil((camera.x + w) / TILE) + 1);
  const startY = Math.max(0, Math.floor(camera.y / TILE));
  const endY = Math.min(WORLD_H, Math.ceil((camera.y + h) / TILE) + 1);
  for (let ty = startY; ty < endY; ty += 1) for (let tx = startX; tx < endX; tx += 1) {
    const type = world[ty][tx];
    if (type) drawTile(type, Math.round(tx * TILE - camera.x), Math.round(ty * TILE - camera.y), TILE);
  }
  drawPlayer();
}
function updateInventory() {
  document.getElementById("wood-count").textContent = inventory.wood;
  document.getElementById("stone-count").textContent = inventory.stone;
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
  if (type === 4 || type === 5) inventory.wood += 1;
  else if (type === 3) inventory.stone += 1;
  else inventory.dirt += 1;
  world[target.y][target.x] = 0;
  updateInventory();
  showHint("بلوک استخراج شد!");
}
function place() {
  const target = targetTile();
  if (target.x < 0 || target.x >= WORLD_W || target.y < 0 || target.y >= WORLD_H || world[target.y][target.x]) return;
  const x = target.x * TILE, y = target.y * TILE;
  if (x < player.x + player.w && x + TILE > player.x && y < player.y + player.h && y + TILE > player.y) return;
  if (inventory.dirt <= 0) return showHint("خاک کافی نداری؛ کمی زمین استخراج کن.");
  world[target.y][target.x] = 2; inventory.dirt -= 1; updateInventory(); showHint("یک بلوک قرار دادی.");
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
  if (["ArrowLeft","ArrowRight","ArrowUp"," ","a","d","w"].includes(event.key)) event.preventDefault();
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") input.left = true;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") input.right = true;
  if (event.key === "ArrowUp" || event.key === " " || event.key.toLowerCase() === "w") jumpQueued = true;
  if (event.key.toLowerCase() === "e") mine();
  if (event.key.toLowerCase() === "q") place();
});
window.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") input.left = false;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") input.right = false;
});
document.addEventListener("visibilitychange", () => { if (document.hidden) { input.left = false; input.right = false; } });
function frame(time) {
  const dt = Math.min(.032, (time - (lastTime || time)) / 1000);
  lastTime = time;
  move(dt); render();
  requestAnimationFrame(frame);
}
updateInventory();
requestAnimationFrame(frame);
