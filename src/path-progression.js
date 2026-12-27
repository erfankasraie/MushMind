export const PATH_RULES = Object.freeze({
  startingCoins: 100,
  stageEntryCoins: 50,
  normalStageCompletionCoins: 65,
  bossStageCompletionCoins: 100,
  bossStageInterval: 10,
  dailyRefillCoins: 50,
  dailyRefillSeconds: 24 * 60 * 60,
  livesPerStage: 3,
  correctAnswersPerStage: 5,
  maxWrongAnswersPerStage: 3,
  maxQuestionsPerStage: 8,
});

const BOSS_ROSTERS = Object.freeze({
  database: [
    { name: "اژدهای بی‌نامِ جدول‌ها", title: "ویرانگرِ ریشه‌ها", appearance: "اژدهای قارچی عظیم با کلاهک سرخ ترک‌خورده، فلس‌های قارچی و ریشه‌هایی شبیه روابط جدول‌ها", story: "در ژرفای بیشه، این اژدهای قارچی با هاگ‌های خود ریشه‌های داده را آلوده می‌کند و جدول‌ها را به آشوب می‌کشد.", image_url: "/assets/bosses/boss_database_table_dragon.png" },
    { name: "کلیددارِ گورستان رکوردها", title: "نگهبانِ داده‌های گمشده", appearance: "نگهبان قارچی بلند با کلاهک چندلایه، زنجیرهای ریشه‌ای و چشم‌های درخشان شبیه خانه‌های خالی جدول", story: "این نگهبان قارچی رکوردهای فراموش‌شده را در حلقه‌های میسلیومی زندانی می‌کند و تنها با شناخت رابطه‌ها شکست می‌خورد.", image_url: "/assets/bosses/boss_database_record_warden.png" },
    { name: "مارِ NULL", title: "بلعندهٔ مقدارها", appearance: "مار قارچی بنفش با بدن رشته‌ای، آبشش‌های درخشان و لکه‌های هاگ که مقدارها را می‌بلعد", story: "هر جا معنایی ناپدید شود، این مار قارچی از میان شکاف داده‌ها سر برمی‌آورد و همه‌چیز را در مه هاگ می‌پوشاند.", image_url: "/assets/bosses/boss_database_null_serpent.png" },
  ],
  it: [
    { name: "شبحِ خاموشِ شبکه", title: "قطع‌کنندهٔ سیگنال", appearance: "شبح قارچی نیمه‌شفاف با کلاهک شناور، رشته‌های میسلیومی شبیه کابل و هاگ‌های قرمز چشمک‌زن", story: "این روح قارچی مسیرهای ارتباطی جنگل را با رشته‌های میسلیومی قطع می‌کند و از ناآگاهی درباره شبکه نیرو می‌گیرد.", image_url: "/assets/bosses/boss_it_silent_network_ghost.png" },
    { name: "فرمانروایِ دروازه‌های بسته", title: "شکنندهٔ دیواره‌ها", appearance: "غول قارچی زره‌پوش با کلاهک سنگی، سپر لایه‌لایهٔ قارچی و نقش فایروال‌های ترک‌خورده", story: "این غول قارچی نگهبان گذرگاه‌های ممنوع است و هر پورت ناشناخته را به دام ریشه‌ای تبدیل می‌کند.", image_url: "/assets/bosses/boss_it_gatekeeper_colossus.png" },
    { name: "رخنه‌گرِ هزارچهره", title: "سارقِ هویت‌ها", appearance: "قارچ هزارچهره با چند کلاهک ماسکی، ریشه‌های نورانی و هاگ‌هایی که هویت‌های دیجیتال را تقلید می‌کنند", story: "این قارچ هزارچهره با کلاهک‌های نقاب‌دار ظاهر عوض می‌کند تا اعتماد نگهبانان جنگل را از بین ببرد.", image_url: "/assets/bosses/boss_it_many_faced_intruder.png" },
  ],
  computer: [
    { name: "تایتانِ مدارهای شکسته", title: "شکنندهٔ هسته", appearance: "تایتان قارچی با ساقهٔ سنگی، کلاهک زرهی شکسته، مدارهای نورانی روی آبشش‌ها و قلب کریستالی سرخ", story: "تایتان قارچی در اعماق غار بیدار می‌شود و با هر ضربه، مدارهای نورانی روی آبشش‌هایش جهان را از هم می‌گسلند.", image_url: "/assets/bosses/boss_computer_broken_circuit_titan.png" },
    { name: "عنکبوتِ سیلیکونی", title: "بافندهٔ پردازنده‌ها", appearance: "عنکبوت قارچی با هشت پای ریشه‌ای مسی، کلاهک‌های کوچک روی مفصل‌ها و چشم‌های LED", story: "این عنکبوت قارچی با تارهای میسلیومی قطعات سخت‌افزار را به هم می‌دوزد و راه خروج را می‌بندد.", image_url: "/assets/bosses/boss_computer_silicon_spider.png" },
    { name: "شوالیهٔ حافظهٔ مرده", title: "نگهبانِ آخرین بایت", appearance: "شوالیهٔ قارچی با زره کلاهکی زنگ‌زده، سپر قارچی شبیه RAM و شمشیری از ریشه‌های فیبرنوری", story: "این شوالیهٔ قارچی خاطرهٔ تمام دستگاه‌های خاموش‌شده را در کلاهک نفرین‌شده‌اش نگه می‌دارد.", image_url: "/assets/bosses/boss_computer_dead_memory_knight.png" },
  ],
});

export function getStageDetails(categorySlug, stageNumber) {
  const stage = Math.max(1, Math.floor(Number(stageNumber) || 1));
  const isBoss = stage % PATH_RULES.bossStageInterval === 0;
  if (!isBoss) {
    return { stage_number: stage, is_boss: false, reward_coins: PATH_RULES.normalStageCompletionCoins, boss: null };
  }

  const roster = BOSS_ROSTERS[categorySlug] || [
    { name: "نگهبانِ تاریکی", title: "فرمانروای جنگل", appearance: "هیولایی از قارچ‌های تیره و ریشه‌های پیچیده", story: "این نگهبان از رازهای فراموش‌شدهٔ این جنگل نیرو می‌گیرد." },
  ];
  const bossIndex = stage / PATH_RULES.bossStageInterval - 1;
  const template = roster[bossIndex % roster.length];
  const cycle = Math.floor(bossIndex / roster.length);
  const boss = cycle === 0
    ? { ...template }
    : { ...template, name: `${template.name}؛ بازگشت ${cycle + 1}` };
  return { stage_number: stage, is_boss: true, reward_coins: PATH_RULES.bossStageCompletionCoins, boss };
}

export function evaluatePathProgress({ correct_answers = 0, wrong_answers = 0 } = {}) {
  if (Number(wrong_answers) >= PATH_RULES.maxWrongAnswersPerStage) return "failed";
  if (Number(correct_answers) >= PATH_RULES.correctAnswersPerStage) return "completed";
  return "active";
}

export function nextStageNumber(highestCompletedStage = 0) {
  return Math.max(0, Number(highestCompletedStage) || 0) + 1;
}
