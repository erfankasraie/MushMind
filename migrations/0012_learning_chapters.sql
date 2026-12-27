-- Learning chapters unlock after each tenth-stage boss. Existing player and wallet data is untouched.
CREATE TABLE IF NOT EXISTS learning_chapters (
  category_id TEXT NOT NULL REFERENCES quiz_categories(id) ON DELETE CASCADE,
  chapter_number INTEGER NOT NULL CHECK (chapter_number >= 1),
  unlock_after_stage INTEGER NOT NULL DEFAULT 0 CHECK (unlock_after_stage >= 0),
  title_fa TEXT NOT NULL,
  subtitle_fa TEXT NOT NULL,
  lesson_text TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 5 CHECK (estimated_minutes BETWEEN 1 AND 60),
  is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
  PRIMARY KEY (category_id, chapter_number)
);

CREATE TABLE IF NOT EXISTS player_category_chapter_reads (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES quiz_categories(id) ON DELETE CASCADE,
  chapter_number INTEGER NOT NULL,
  read_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, category_id, chapter_number),
  FOREIGN KEY (category_id, chapter_number)
    REFERENCES learning_chapters(category_id, chapter_number) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS learning_stage_questions (
  category_id TEXT NOT NULL REFERENCES quiz_categories(id) ON DELETE CASCADE,
  chapter_number INTEGER NOT NULL CHECK (chapter_number >= 1),
  stage_number INTEGER NOT NULL CHECK (stage_number >= 1),
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 8),
  PRIMARY KEY (category_id, stage_number, slot),
  UNIQUE (category_id, stage_number, question_id),
  FOREIGN KEY (category_id, chapter_number)
    REFERENCES learning_chapters(category_id, chapter_number) ON DELETE CASCADE,
  CHECK (stage_number > (chapter_number - 1) * 10 AND stage_number <= chapter_number * 10)
);

CREATE INDEX IF NOT EXISTS idx_learning_stage_questions_lookup
  ON learning_stage_questions(category_id, chapter_number, stage_number, slot);

INSERT OR IGNORE INTO learning_chapters
  (category_id, chapter_number, unlock_after_stage, title_fa, subtitle_fa, lesson_text, estimated_minutes)
VALUES
('cat-database',1,0,'دفتر دانایی داده‌ها','از جدول و کلید تا پرس‌وجوی امن و دقیق', 'پایگاه داده رابطه‌ای اطلاعات را در جدول‌هایی از ردیف و ستون نگه می‌دارد. هر جدول درباره یک نوع موجودیت است و هر ردیف یک نمونه از آن را توصیف می‌کند.\n\nبرای خواندن داده از SELECT استفاده می‌کنیم. INSERT ردیف تازه می‌سازد، UPDATE مقدارهای موجود را تغییر می‌دهد و DELETE ردیف‌ها را حذف می‌کند. برای تغییر ساختار جدول، مانند افزودن ستون، از ALTER TABLE استفاده می‌شود.\n\nکلید اصلی یا Primary Key هر ردیف را یکتا مشخص می‌کند و نباید NULL یا تکراری باشد. کلید خارجی یا Foreign Key بین جدول‌ها رابطه برقرار می‌کند و به کلید جدول دیگر اشاره می‌کند. در رابطه یک‌به‌چند، کلید خارجی معمولاً در سمت چند قرار می‌گیرد.\n\nJOIN داده‌های مرتبط چند جدول را کنار هم می‌آورد. INNER JOIN فقط ردیف‌های دارای تطابق را برمی‌گرداند. WHERE ردیف‌ها را پیش از گروه‌بندی فیلتر می‌کند؛ GROUP BY ردیف‌ها را گروه‌بندی می‌کند و HAVING شرط را روی گروه‌ها اعمال می‌کند. ORDER BY نتیجه را مرتب و LIMIT تعداد ردیف‌های خروجی را محدود می‌کند.\n\nNULL به معنی مقدار نامشخص یا غایب است؛ با صفر و رشته خالی یکی نیست. برای تشخیص آن از IS NULL استفاده می‌شود. تراکنش مجموعه‌ای از عملیات مرتبط است. ویژگی‌های ACID شامل اتمی‌بودن، سازگاری، جداسازی و ماندگاری‌اند. Isolation رفتار تراکنش‌های هم‌زمان را کنترل می‌کند.\n\nایندکس می‌تواند جست‌وجو را سریع‌تر کند، اما فضا می‌گیرد و عملیات نوشتن را پرهزینه‌تر می‌کند. نرمال‌سازی با کاهش تکرار داده و ناهنجاری‌های درج، حذف و به‌روزرسانی به طراحی بهتر کمک می‌کند. در این فصل با مفاهیم پایه SQL، کلیدها، اتصال جدول‌ها، تراکنش و طراحی رابطه‌ای آشنا شدی.',6),
('cat-database',2,10,'رازهای پیشرفتهٔ پایگاه داده','از طراحی دقیق تا کارایی، پشتیبان‌گیری و دوام داده', 'در این فصل نگاه عمیق‌تری به پرس‌وجوها و نگهداری پایگاه داده داریم. COUNT تعداد ردیف‌ها یا مقدارهای غیرNULL را می‌شمارد. DISTINCT مقدارهای تکراری را از خروجی حذف می‌کند. UNION نتیجه دو SELECT سازگار را ترکیب می‌کند و موارد تکراری را کنار می‌گذارد؛ در مقابل، JOIN ستون‌های جدول‌های مرتبط را کنار هم قرار می‌دهد.\n\nSchema نقشه منطقی پایگاه داده و تعریف جدول‌ها، نماها، رابطه‌ها و دیگر اشیاست. PostgreSQL نمونه‌ای از سامانه‌های مدیریت پایگاه داده رابطه‌ای متن‌باز است. B-tree یکی از ساختارهای رایج ایندکس است و به‌ویژه برای جست‌وجوی مرتب و بازه‌ای کاربرد دارد.\n\nنرمال‌سازی فقط یک واژه نیست؛ باید افزونگی و وابستگی‌های نامناسب را کاهش دهد. در رابطه یک‌به‌چند، کلید خارجی در سمت چند قرار می‌گیرد تا هر رکورد فرزند به رکورد والد مربوط شود. EXISTS برای بررسی وجود حداقل یک ردیف مطابق شرط مناسب است.\n\nDROP TABLE ساختار جدول را نیز حذف می‌کند؛ بنابراین با DELETE که ردیف‌ها را حذف می‌کند تفاوت دارد. پیش از هر عملیات مخرب باید وابستگی‌ها و نسخه پشتیبان بررسی شوند. پشتیبان کامل همه داده انتخاب‌شده را ذخیره می‌کند؛ پشتیبان افزایشی فقط تغییرات پس از آخرین نسخه پشتیبان را نگه می‌دارد و بازیابی آن به زنجیره نسخه‌ها نیاز دارد.\n\nدر ACID، Durability یا ماندگاری تضمین می‌کند تغییرات Commit شده پس از خرابی نیز باقی بمانند. READ COMMITTED از مشاهده داده تأییدنشده تراکنش دیگر جلوگیری می‌کند. ایندکس‌های متعدد می‌توانند خواندن را سریع‌تر کنند، اما هر INSERT و UPDATE باید ساختارهای ایندکس مربوط را نیز به‌روزرسانی کند. انتخاب ایندکس باید با الگوی واقعی پرس‌وجو و هزینه نوشتن سنجیده شود.',7),
('cat-it',1,0,'راهنمای بقا در جنگل فناوری','هویت دیجیتال، وب امن، شبکه و پشتیبان‌گیری', 'امنیت فناوری اطلاعات با شناخت هویت و دسترسی آغاز می‌شود. احراز هویت چندعاملی یا MFA از دو یا چند عامل مستقل استفاده می‌کند؛ مانند چیزی که می‌دانی، چیزی که در اختیار داری یا ویژگی زیستی. کلید امنیتی سخت‌افزاری نمونه‌ای از عامل مالکیت است. اصل کمترین سطح دسترسی می‌گوید هر کاربر و سرویس فقط مجوز لازم برای کار خود را داشته باشد.\n\nرمز عبور نباید به‌صورت متن ساده ذخیره شود. سرور باید از الگوریتم هش مخصوص رمز عبور همراه salt منحصربه‌فرد استفاده کند. VPN می‌تواند تونل ارتباطی رمزنگاری‌شده بسازد، اما به‌تنهایی جلوی همه تهدیدها را نمی‌گیرد. فیشینگ و باج‌افزار از تهدیدهای رایج‌اند: فیشینگ با فریب برای سرقت اطلاعات تلاش می‌کند و باج‌افزار ممکن است فایل‌ها را رمز کند و باج بخواهد.\n\nHTTPS ارتباط مرورگر و وب‌سایت را با TLS رمزنگاری می‌کند و به بررسی هویت سرور کمک می‌کند. فایروال ترافیک ورودی و خروجی را بر اساس قواعد کنترل می‌کند. DNS نام دامنه را به رکوردهایی مانند نشانی IP نگاشت می‌کند و DHCP تنظیمات شبکه مانند IP را به دستگاه‌ها می‌دهد.\n\nکد HTTP 404 یعنی منبع پیدا نشده است. NTP ساعت سیستم‌ها را با منابع زمانی شبکه همگام می‌کند. پشتیبان‌گیری منظم و آزمون بازیابی، بخش مهمی از تاب‌آوری سرویس‌هاست. این فصل پایه‌های هویت، امنیت وب، شبکه و نگهداری امن اطلاعات را می‌سازد.',6),
('cat-it',2,10,'نگهبانان شبکه و زیرساخت','پروتکل‌ها، معماری شبکه، عملیات و اعتماد صفر', 'در این فصل پروتکل‌ها و عملیات شبکه را دقیق‌تر می‌شناسیم. SMTP برای ارسال ایمیل از کلاینت به سرور و انتقال پیام استفاده می‌شود؛ IMAP امکان دسترسی و همگام‌سازی پیام‌ها روی سرور را فراهم می‌کند. SSH ارتباط مدیریتی راه دور را رمزنگاری می‌کند و از Telnet ناامن مناسب‌تر است.\n\nدر رمزنگاری نامتقارن، داده‌ای که با کلید عمومی گیرنده رمز شده باشد با کلید خصوصی متناظر او رمزگشایی می‌شود. مهندسی اجتماعی با فریب افراد برای افشای اطلاعات یا انجام اقدام ناامن تلاش می‌کند. NAT نشانی‌های IP را هنگام عبور ترافیک بین شبکه‌ها ترجمه می‌کند و VLAN شبکه محلی را به بخش‌های منطقی مجزا تقسیم می‌کند.\n\nکد HTTP 201 به معنی ایجاد موفق منبع جدید است. Wireshark برای ضبط و تحلیل بسته‌های شبکه به کار می‌رود. پایش یا Monitoring شاخص‌ها و وضعیت سرویس‌ها را جمع‌آوری می‌کند تا مشکل زودتر شناسایی شود. CI یا ادغام پیوسته تغییرات کد را به‌طور مکرر همراه بررسی و آزمون خودکار ادغام می‌کند.\n\nاعتبارسنجی ورودی و خروجی امن احتمال اجرای کد مخرب یا سوءاستفاده از داده ورودی را کاهش می‌دهد. Zero Trust اعتماد پیش‌فرض به شبکه داخلی را نمی‌پذیرد و دسترسی را بر اساس هویت، وضعیت دستگاه و سیاست به‌طور مداوم ارزیابی می‌کند. حمله DoS با مصرف منابع سرویس می‌تواند دسترسی کاربران را مختل کند؛ پایش، محدودسازی نرخ و طراحی تاب‌آور به کاهش اثر آن کمک می‌کنند.',7),
('cat-computer',1,0,'شناخت بدنۀ رایانه','پردازنده، حافظه، سیستم‌عامل و قطعات اصلی', 'رایانه از قطعاتی تشکیل شده که با هم کار می‌کنند. CPU یا پردازنده مرکزی دستورهای برنامه را اجرا می‌کند و عملیات محاسباتی و کنترلی را انجام می‌دهد. GPU برای پردازش موازی گرافیکی تخصص دارد. فرکانس پردازنده معمولاً با هرتز و در دستگاه‌های امروزی با گیگاهرتز بیان می‌شود؛ فرکانس به‌تنهایی معیار کامل کارایی نیست.\n\nRAM حافظه‌ای فرّار است؛ با قطع برق داده‌های موقت آن از بین می‌رود. ROM حافظه‌ای غیرفرّار است. SSD معمولاً قطعه مکانیکی متحرک ندارد و از حافظه فلش استفاده می‌کند؛ HDD داده را روی صفحه‌های مغناطیسی چرخان ذخیره می‌کند.\n\nسیستم‌عامل منابع سخت‌افزاری مانند پردازنده، حافظه و فایل‌ها را مدیریت می‌کند و خدمات لازم را برای اجرای برنامه‌ها فراهم می‌سازد. Ubuntu یکی از توزیع‌های متن‌باز مبتنی بر هسته Linux است. BIOS یا UEFI میان‌افزار مادربرد است که سخت‌افزار را در آغاز راه‌اندازی آماده و فرایند بوت را شروع می‌کند.\n\nPSU یا منبع تغذیه برق موردنیاز قطعات را فراهم می‌کند. HDMI برای انتقال دیجیتال تصویر و صدا به کار می‌رود و RJ45 معمولاً در اتصال کابلی اترنت استفاده می‌شود. دمای بالای CPU می‌تواند از خنک‌کاری ناکافی، گردوغبار یا خمیر حرارتی نامناسب ناشی شود. این فصل نقش قطعات اصلی و ارتباط آن‌ها را توضیح می‌دهد.',6),
('cat-computer',2,10,'معماری و نگهداری رایانه','اتصال‌ها، مجازی‌سازی، ذخیره‌سازی و عیب‌یابی', 'در این فصل با اجزای داخلی و روش نگهداری رایانه عمیق‌تر آشنا می‌شوی. USB رابطی رایج برای اتصال تجهیزات جانبی و انتقال داده و برق است. چیپ‌ست مادربرد مجموعه‌ای از کنترلرها و مسیرهای ارتباطی را هماهنگ می‌کند. Cache داده‌های پرتکرار را نزدیک CPU نگه می‌دارد تا دسترسی سریع‌تر شود. کارت گرافیک مدرن معمولاً از PCI Express استفاده می‌کند.\n\nحافظه ROM غیرفرّار است. Virtualization یا مجازی‌سازی اجازه می‌دهد چند محیط یا سیستم‌عامل مستقل از منابع یک سخت‌افزار استفاده کنند. NTFS فایل‌سیستم رایج در بسیاری از نصب‌های ویندوز است. SSDهای مصرفی معمولاً از حافظه NAND Flash برای نگهداری دائمی داده استفاده می‌کنند.\n\nهیت‌سینک گرما را از پردازنده پخش می‌کند و فن به دفع آن کمک می‌کند. ظرفیت RAM فضای کاری برنامه‌های فعال را فراهم می‌کند و بر توانایی اجرای هم‌زمان چند برنامه اثر دارد. درایور نرم‌افزاری است که به سیستم‌عامل امکان ارتباط با سخت‌افزار مشخص را می‌دهد.\n\nDPI تعداد نقاط در هر اینچ را برای وضوح یا تراکم خروجی چاپ بیان می‌کند. PXE امکان راه‌اندازی رایانه از طریق شبکه را فراهم می‌کند. HDD از صفحه‌های مکانیکی چرخان استفاده می‌کند، درحالی‌که SSD حافظه فلش دارد. Windows Memory Diagnostic ابزاری برای بررسی خطاهای احتمالی RAM در ویندوز است. هنگام عیب‌یابی باید نشانه‌ها را مرحله‌به‌مرحله بررسی کرد و پیش از تعویض قطعه، کابل، خنک‌کاری، تنظیمات و گزارش‌های خطا را نیز سنجید.',7);

-- Each numbered stage receives its own curated eight-question set. Sets may reuse questions
-- within the same chapter because the initial content bank has 15 questions per chapter.
WITH RECURSIVE
  stage_nums(stage_number) AS (
    SELECT 1 UNION ALL SELECT stage_number + 1 FROM stage_nums WHERE stage_number < 20
  ),
  slot_nums(slot) AS (
    SELECT 1 UNION ALL SELECT slot + 1 FROM slot_nums WHERE slot < 8
  ),
  question_nums(id, category_id, question_number) AS (
    SELECT id, category_id, CAST(substr(id, -3) AS INTEGER)
    FROM questions
    WHERE id GLOB 'q-*' AND CAST(substr(id, -3) AS INTEGER) BETWEEN 1 AND 30
  )
INSERT OR IGNORE INTO learning_stage_questions
  (category_id, chapter_number, stage_number, question_id, slot)
SELECT q.category_id,
  CASE WHEN s.stage_number <= 10 THEN 1 ELSE 2 END,
  s.stage_number,
  q.id,
  slot_nums.slot
FROM stage_nums s
CROSS JOIN slot_nums
JOIN question_nums q
  ON q.question_number =
    (CASE WHEN s.stage_number <= 10 THEN 1 ELSE 16 END)
    + (((s.stage_number - 1) % 10) * 3 + slot_nums.slot - 1) % 15;
