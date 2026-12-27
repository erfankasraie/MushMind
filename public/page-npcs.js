// Each page host owns exactly one NPC instance. This module is deliberately isolated
// from main.js: an NPC error can never prevent the application from starting.
const ROOT = "/assets/game-assets/inbox/craftpix-net-363992-free-top-down-orc-game-character-pixel-art/PNG";
const CHARACTERS = {
  home: { variant: 1, name: "گِلی", lines: ["بالاخره بیدار شدی! قارچ‌ها منتظرتن 🍄","من نگهبان این خونه‌ام؛ اجاره‌ام یک قارچه!","امروز قراره کجا سرک بکشی؟"], angry: ["اِی! موهامو به‌هم نریز!","هی! من دکمه نیستم که هی بزنی!"] },
  world: { variant: 2, name: "بَرقی", lines: ["نقشه رو دیدی؟ یه جای مخفی هم داره!","من راهو بلدم... تقریباً!","این دنیا بوی ماجراجویی می‌ده."], angry: ["آخ! حواست کجاست؟","با نقشه ور برو، نه با گوش من!"] },
  quests: { variant: 3, name: "پوفک", lines: ["یه مأموریت کوچولو هم قهرمان‌بازی حساب می‌شه!","قدم‌به‌قدم برو؛ منم همین‌طوری راه می‌رم.","پاداش‌ها رو چک کردی؟"], angry: ["اوه! داشتم فکر می‌کردم!","قلقلکم نده، تمرکزم می‌پره!"] },
  collection: { family: "vampire", variant: 1, name: "قارچ‌چین", lines: ["این یکی کمیابه؟ بذار ببینم!","کلکسیونت جا برای یه کشف دیگه داره.","من فقط اومدم قارچ‌ها رو بو کنم!"], angry: ["به قارچ‌هام دست نزن!","آروم‌تر! اینا آثار هنری‌ان!"] },
  profile: { family: "vampire", variant: 2, name: "آمارچی", lines: ["سطحت داره می‌ره بالا، آفرین!","هر کشف یه خاطره‌ست.","امتیازها رو شمردم؛ دوبار هم شمردم!"], angry: ["هی! داشتم حساب‌کتاب می‌کردم!","به نمودارم دست نزن!"] },
  game: { family: "vampire", variant: 3, name: "استادک", lines: ["با دقت بخون؛ جواب توی سؤال قایم شده!","من جای تو بودم یه نفس عمیق می‌کشیدم.","فقط حدس نزن، فکر کن!"], angry: ["اوه! وسط آزمون ترسوندم!","حواسمو پرت نکن، دارم تقلب نمی‌کنم!"] },
  auth: { variant: 1, name: "کلیددار", lines: ["سلام! کلید ورود همین دور و بره.","با خیال راحت وارد شو؛ من نگهبانی می‌دم.","تلگرام آماده‌ست؟"], angry: ["هی! کلید رو ازم نگیر!","آروم! هنوز درو باز نکردم!"] },
  territory: { variant: 2, name: "معدن‌چی", lines: ["این بلوک یه راز توی دلش داره!","اگه سنگ پیدا کردی، نصفش مال منه!","یه پرش بلند بزن، شاید یه جای تازه پیدا کنی."], angry: ["کلنگمو نزن! تازه تیزش کردم!","آخ! حواسم به بلوک‌ها بود!"] }
};
const random = (items) => items[Math.floor(Math.random() * items.length)];
const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

function mount(host) {
  if (host.dataset.npcMounted === "1") return;
  const config = CHARACTERS[host.dataset.pageNpc];
  if (!config) return;
  host.dataset.npcMounted = "1";
  const sheet = (state) => {
    if (config.family === "vampire") {
      const title = state[0].toUpperCase() + state.slice(1);
      const root = "/assets/game-assets/inbox/craftpix-net-208004-free-vampire-4-direction-pixel-character-sprite-pack/PNG";
      return `${root}/Vampires${config.variant}/Without_shadow/Vampires${config.variant}_${title}_without_shadow.png`;
    }
    return `${ROOT}/Orc${config.variant}/Without_shadow/orc${config.variant}_${state}_without_shadow.png`;
  };
  const button = document.createElement("button");
  button.type = "button";
  button.className = "page-npc";
  button.setAttribute("aria-label", `${config.name}؛ برای واکنش لمس کن`);
  const bubble = document.createElement("span");
  bubble.className = "page-npc-bubble";
  bubble.hidden = true;
  button.append(bubble);
  host.append(button);

  let x = 52, y = 52, target = null, state = "", direction = 0;
  let frame = 0, last = 0, nextTalk = performance.now() + 4500 + Math.random()*5000;
  let nextHop = performance.now() + 9000 + Math.random()*8000;
  let bubbleTimer = 0, hurtTimer = 0;
  const points = [];
  const bounds = () => host.getBoundingClientRect();
  const setState = (next, dir = direction) => {
    if (state === next && direction === dir) return;
    state = next; direction = dir;
    button.dataset.state = next;
    button.style.backgroundImage = `url("${sheet(next)}")`;
    button.style.backgroundPosition = `0% ${dir * 100 / 3}%`;
  };
  const speak = (message, duration=2600) => {
    clearTimeout(bubbleTimer);
    bubble.textContent = message; bubble.hidden = false;
    bubbleTimer = setTimeout(() => { bubble.hidden = true; }, duration);
  };
  const rebuildPoints = () => {
    const rect = bounds(); points.length = 0;
    if (rect.width < 100 || rect.height < 100) return;
    const obstacles = [...host.parentElement.querySelectorAll("h1,h2,h3,p,button,a,article,.card,.shortcut-card,.home-territory,.territory-map,.daily-card,.exploration-node,.collection-item,.profile-card,.progress-card,.achievement-card,.forest-chapter-card,.game-question,.game-options")]
      .filter(el => !el.closest(".page-npc-host") && el.getClientRects().length)
      .map(el => { const r=el.getBoundingClientRect(); return {l:r.left-rect.left-24,r:r.right-rect.left+24,t:r.top-rect.top-24,b:r.bottom-rect.top+24}; });
    const add=(px,py)=>{
      if(px<28||py<34||px>rect.width-28||py>rect.height-30) return;
      if(obstacles.some(o=>px>o.l&&px<o.r&&py>o.t&&py<o.b)) return;
      if(!points.some(p=>Math.hypot(p.x-px,p.y-py)<38)) points.push({x:px,y:py});
    };
    for(let py=48;py<rect.height-30;py+=Math.max(76,rect.height/5)){
      add(30,py); add(rect.width-30,py);
    }
    for(let px=rect.width*.18;px<rect.width*.9;px+=rect.width*.22){ add(px,38); add(px,rect.height-34); }
    if(!points.length){ add(34,rect.height*.8); add(rect.width-34,rect.height*.8); }
  };
  const chooseTarget=()=>{
    if(!points.length) rebuildPoints();
    const candidates=points.filter(p=>Math.hypot(p.x-x,p.y-y)>55);
    target=candidates.length?random(candidates):null;
  };
  const move=(now)=>{
    frame=0;
    const visible=host.getClientRects().length>0 && !document.hidden;
    if(!visible){ last=0; return; }
      const dt=last?Math.min(.05,(now-last)/1000):.016;
      if(state!=="hurt"){
        if(now>nextTalk){ if(Math.random()<.78) speak(random(config.lines)); nextTalk=now+12000+Math.random()*11000; }
        if(!reduced && now>nextHop){ button.classList.add("is-hop"); setTimeout(()=>button.classList.remove("is-hop"),520); nextHop=now+14000+Math.random()*10000; }
        if(!target) chooseTarget();
        if(target && !reduced){
          const dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy);
          if(d<5){ target=null; setState("idle"); }
          else {
            const step=Math.min(d,(d>130?54:34)*dt); x+=dx/d*step; y+=dy/d*step;
            const dir=Math.abs(dx)>Math.abs(dy)?(dx<0?1:2):(dy<0?3:0);
            setState(d>130?"run":"walk",dir);
          }
        }
        if(!target && state!=="idle") setState("idle");
        if(!target && Math.random()<.006) chooseTarget();
      }
      button.style.left=x+"px"; button.style.top=y+"px";
    }
    last=now; frame=requestAnimationFrame(move);
  };
  const startLoop=()=>{ if(!frame && !document.hidden && host.getClientRects().length) frame=requestAnimationFrame(move); };
  const stopLoop=()=>{ if(frame){ cancelAnimationFrame(frame); frame=0; } last=0; };
  button.addEventListener("click",event=>{
    event.preventDefault(); event.stopPropagation();
    clearTimeout(hurtTimer); setState("hurt",0); speak(random(config.angry),2800);
    button.classList.add("is-angry");
    try{window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");}catch{}
    hurtTimer=setTimeout(()=>{button.classList.remove("is-angry");setState("idle");target=null;},850);
  });
  const resize=()=>{rebuildPoints();target=null;};
  window.addEventListener("resize",resize,{passive:true});
  window.addEventListener("scroll",resize,{passive:true});
  rebuildPoints(); setState("idle",0);
  button.style.left=x+"px"; button.style.top=y+"px";
  setTimeout(()=>speak(random(config.lines),2400),900+Math.random()*900);
  if ("IntersectionObserver" in window) {
    const visibilityObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && !document.hidden) startLoop();
      else stopLoop();
    });
    visibilityObserver.observe(host);
  } else startLoop();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });
  // Each page pauses its own animation loop while hidden.
}

function boot(){
  document.querySelectorAll(".page-npc-host[data-page-npc]").forEach(host=>{
    try{mount(host);}catch(error){console.warn("Page NPC skipped:",error);}
  });
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
else boot();
