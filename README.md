# MushMind

بازی دانشی فارسی با رابط استاتیک، Cloudflare Worker، دیتابیس D1 و بات تلگرام.

## ساختار

- `public/`: رابط کاربری راست‌چین و فایل‌های استاتیک
- `src/index.js`: API روی Cloudflare Worker، اعتبارسنجی Telegram Mini App و webhook بات
- `migrations/`: ساختار دیتابیس و محتوای اولیه آزمون‌ها
- `wrangler.jsonc`: تنظیمات Worker، Static Assets و اتصال D1

## پیش‌نیازها

Node.js 20+، حساب Cloudflare با دسترسی Worker و D1 و یک بات تلگرام ساخته‌شده با BotFather.

## نصب و توسعه محلی

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
npm run check
```

برای اجرای صرفاً رابط استاتیک: `python -m http.server 8000 -d public`. قابلیت‌های حساب و بازی در حالت استاتیک بدون Worker فعال نیستند.

## متغیرها و Secretها

در فایل محلی `.dev.vars` یا به‌صورت Secret در Cloudflare تنظیم کنید:

- `BOT_TOKEN`: توکن بات؛ هرگز در Git ثبت نشود.
- `TELEGRAM_WEBHOOK_SECRET`: رشته تصادفی حداقل ۳۲ کاراکتری.
- `MINI_APP_URL`: نشانی HTTPS مینی‌اپ؛ پیش‌فرض `https://mush.chetap.ir`.

فایل `.dev.vars.example` فقط الگو است؛ مقادیر واقعی را در آن قرار ندهید.

## راه‌اندازی D1

پایگاه داده `mushdb` باید در Cloudflare وجود داشته باشد و شناسه آن در `wrangler.jsonc` تنظیم شده باشد.

```bash
npm run db:status
npm run db:remote
```

Migration دوم سه دسته و ۹ سؤال نمونه را اضافه می‌کند.

## انتشار Worker

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
# در صورت نیاز:
npx wrangler secret put MINI_APP_URL
npm run deploy
```

سپس سلامت API را بررسی کنید:

```bash
curl https://mush.chetap.ir/api/health
curl https://mush.chetap.ir/api/categories
```

## اتصال بات

پس از انتشار Worker و ثبت Secretها، webhook را با همان مقدار `TELEGRAM_WEBHOOK_SECRET` ثبت کنید:

```bash
curl -X POST "https://api.telegram.org/bot$BOT_TOKEN/setWebhook" \
  -d "url=https://mush.chetap.ir/telegram/webhook" \
  -d "secret_token=$TELEGRAM_WEBHOOK_SECRET"
```

آدرس Mini App باید در تنظیمات بات به‌عنوان Web App ثبت شود. webhook فعلاً پیام `/start` را پاسخ می‌دهد.

## API

- `GET /api/health`: سلامت Worker و D1
- `GET /api/categories`: دسته‌های فعال
- `GET /api/me`: پروفایل بازیکن
- `POST /api/sessions`: ساخت جلسه با `{ "category_id": "cat-database" }`
- `GET /api/sessions/:id/questions`: دریافت سؤال بعدی بدون پاسخ صحیح
- `POST /api/sessions/:id/answers`: ثبت پاسخ با `{ "question_id": "...", "selected_option": 0 }`
- `POST /api/sessions/:id/complete`: پایان جلسه
- `POST /telegram/webhook`: webhook تلگرام با هدر Secret

درخواست‌های محافظت‌شده باید هدر `Authorization: tma <Telegram.WebApp.initData>` داشته باشند. امضای initData در Worker بررسی می‌شود و داده‌های قدیمی‌تر از ۲۴ ساعت پذیرفته نمی‌شوند.

## محدوده نسخه فعلی

ورود تلگرام، پروفایل، دسته‌ها و حلقه اصلی آزمون پیاده‌سازی شده‌اند. پنل مدیریت محتوا، ورود انبوه سؤال، رتبه‌بندی، فروشگاه و اقتصاد پیشرفته هنوز باقی مانده‌اند.

قبل از استفاده عمومی باید migration روی D1 واقعی اجرا، Secretها ثبت، webhook متصل و جریان کامل روی Telegram واقعی تست شود.
