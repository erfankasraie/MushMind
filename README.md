# MushMind

صفحه‌ی استاتیک بازی (بدون build). همه‌ی فایل‌های سایت در `public/` هستند.

- اجرای محلی: `python -m http.server 8000 -d public`
- انتشار: Cloudflare → Workers & Pages → وصل کردن ریپو. تنظیمات در `wrangler.jsonc` است.
