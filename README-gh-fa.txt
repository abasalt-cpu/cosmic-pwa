# کد کیهانی — بستهٔ آپدیت آینهٔ گیتهاب 1.3.8
(این بسته از هر وضعیتی — حتی اگر آپدیت‌های قبلی را نگرفته باشی — ریپو را مستقیم به 1.3.8 می‌رساند)
ریپو: abasalt-cpu/cosmic-pwa — این ۱۲ فایل را با همان مسیرها در ریشهٔ ریپو
آپلود کن (Add files via upload → Drag and drop → Commit):
  index.html
  service-worker.js
  js/version.js
  js/auth.js          ← فایلِ کلیدیِ این آپدیت (نشستِ لغزان)
  js/app.js
  js/zodiac.js
  js/features.js
  js/features_data.js
  icons/menu/icon_gift.webp
  icons/menu/icon_coffee.webp
  icons/menu/icon_tarot.webp
  icons/menu/icon_weekly.webp
نکته: بعد از آپلود، این دو باید 1.3.8 بدهند:
  https://abasalt-cpu.github.io/cosmic-pwa/js/version.js
  https://abasalt-cpu.github.io/cosmic-pwa/service-worker.js  (build: 1.3.8)
تغییرهای 1.3.8: رفعِ «بعد از یه مدتی اپ از اکانت میاد بیرون» —
توکنِ نشست حالا با هر باز شدنِ اپ تازه می‌شود (نشستِ لغزان؛
مسیرِ جدیدِ سرور /auth/refresh در Worker auth-1.2.42).
روی سرورِ قدیمی هم اپ بی‌دردسر کار می‌کند (برگشتِ خودکار به /me).
همچنان: فال قهوه فقط با عکسِ واقعیِ ته‌فنجان + چیپ‌ها فقط در طالع هفته.
