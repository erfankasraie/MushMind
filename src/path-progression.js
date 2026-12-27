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
    { name: "اژدهای بی‌نامِ جدول‌ها", title: "ویرانگرِ ریشه‌ها", appearance: "اژدهایی از ریشه‌های سیاه و لوح‌های شکستهٔ SQL", story: "در ژرفای بیشه، موجودی کهن پیوندهای داده را می‌بلعد و جدول‌ها را به آشوب می‌کشد." },
    { name: "کلیددارِ گورستان رکوردها", title: "نگهبانِ داده‌های گمشده", appearance: "پیکری بلند با زنجیرهای کلید و چشم‌هایی از خانه‌های خالی جدول", story: "او رکوردهای فراموش‌شده را زندانی می‌کند و تنها با شناخت رابطه‌ها شکست می‌خورد." },
    { name: "مارِ NULL", title: "بلعندهٔ مقدارها", appearance: "ماری عظیم از مه بنفش و ستون‌های ترک‌خورده", story: "هر جا معنایی ناپدید شود، مار NULL از میان شکاف داده‌ها سر برمی‌آورد." },
  ],
  it: [
    { name: "شبحِ خاموشِ شبکه", title: "قطع‌کنندهٔ سیگنال", appearance: "سایه‌ای زره‌پوش با کابل‌های زنده و چراغ‌های قرمز", story: "این شبح مسیرهای ارتباطی جنگل را خاموش می‌کند و از ناآگاهی درباره شبکه نیرو می‌گیرد." },
    { name: "فرمانروایِ دروازه‌های بسته", title: "شکنندهٔ دیواره‌ها", appearance: "غولی آهنین با سپری از فایروال‌های ترک‌خورده", story: "او نگهبان گذرگاه‌های ممنوع است و هر پورت ناشناخته را به دام تبدیل می‌کند." },
    { name: "رخنه‌گرِ هزارچهره", title: "سارقِ هویت‌ها", appearance: "موجودی مه‌آلود با ماسک‌های دیجیتال و رشته‌های نور", story: "رخنه‌گر چهره عوض می‌کند تا اعتماد نگهبانان جنگل را از بین ببرد." },
  ],
  computer: [
    { name: "تایتانِ مدارهای شکسته", title: "شکنندهٔ هسته", appearance: "غولی سنگی با مدارهای مذاب و قلبی از کریستال سرخ", story: "تایتان در اعماق غار بیدار می‌شود و با هر ضربه مدارهای جهان را از هم می‌گسلد." },
    { name: "عنکبوتِ سیلیکونی", title: "بافندهٔ پردازنده‌ها", appearance: "عنکبوتی عظیم با پاهای مسی و چشم‌های LED", story: "تارهای او قطعات سخت‌افزار را به هم می‌دوزند و راه خروج را می‌بندند." },
    { name: "شوالیهٔ حافظهٔ مرده", title: "نگهبانِ آخرین بایت", appearance: "شوالیه‌ای زنگ‌زده با سپر رم و شمشیری از فیبر نوری", story: "او خاطرهٔ تمام دستگاه‌های خاموش‌شده را در حافظه‌ای نفرین‌شده نگه می‌دارد." },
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
