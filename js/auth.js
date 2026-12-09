// ===== تنظیمات بک‌اند عضویت =====
// [1.2.32] فیکس مهم: دامنه‌ی workers.dev در ایران فیلتر است (خطای «Failed to fetch» در اپ)
// و تمام عمرِ این کامنت، آدرس واقعی همان دامنه‌ی فیلترشده بود! از این نسخه آدرس اصلی
// «api.cosmiccode.ir» است (همان Worker با Custom Domain — CORS هم تأیید شده) و اگر
// هر دلیلی در دسترس نبود، authFetch خودکار یک‌بار با دامنه‌ی پشتیبان (workers.dev) تلاش می‌کند.
const AUTH_API_BASES = [
  "https://api.cosmiccode.ir",
  "https://cosmic-code-auth.cosmiccode396.workers.dev"
];
let __authBaseIdx = 0;
function authBase(){ return AUTH_API_BASES[__authBaseIdx]; }
function authBaseFailover(){ __authBaseIdx = (__authBaseIdx + 1) % AUTH_API_BASES.length; return authBase(); }
// سازگاری با کدهای قدیمی که به AUTH_API_BASE چک typeof می‌کنند:
const AUTH_API_BASE = AUTH_API_BASES[0];
// Client ID که از Google Cloud Console گرفتی (مرحله‌ی ۹ راهنما) رو اینجا جایگزین کن:
const GOOGLE_CLIENT_ID = "948644041400-q6k9d730s9ml847t6us27ufumkijfetc.apps.googleusercontent.com";

let authToken = localStorage.getItem('authToken') || null;
// [S5-fix] اطلاعات کاربر هم کنار توکن در localStorage ذخیره می‌شود تا بعد از به‌روزرسانی اپ
// یا بازکردن دوباره‌ی برنامه، وضعیت «واردشده» از همان اول نمایش داده شود.
// قبلاً currentUser فقط در حافظه بود و تا برگشتن پاسخ /me (که روی دیتای موبایل/
// شبکه‌های فیلترشده ممکن است اصلاً برنگردد) صفحه‌ی حساب، فرم ورود نشان می‌داد و
// به نظر می‌رسید برنامه از حساب خارج شده است؛ در حالی که توکن ۳۰ روزه سالم بود.
let currentUser = null;
try { currentUser = JSON.parse(localStorage.getItem('authUser') || 'null'); } catch (e) { currentUser = null; }
if (currentUser && !authToken) { currentUser = null; localStorage.removeItem('authUser'); }

function saveSession(token, user) {
  authToken = token;
  currentUser = user;
  localStorage.setItem('authToken', token);
  try { localStorage.setItem('authUser', JSON.stringify(user || null)); } catch (e) {}
}
function clearSession() {
  authToken = null;
  currentUser = null;
  localStorage.removeItem('authToken');
  localStorage.removeItem('authUser');
}

async function authFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  // [S1-fix] توکن به‌صورت خودکار به همه‌ی درخواست‌ها اضافه می‌شود
  // (قبلاً /push/subscribe و /push/reminders اصلاً توکن نمی‌فرستادند)
  if (authToken && !headers.Authorization) headers.Authorization = 'Bearer ' + authToken;
  let res;
  // [S3-fix] مهلت ۲۰ ثانیه: روی شبکه‌های فیلترشده/کند، درخواست بی‌نهایت معلق نمی‌ماند
  const ctl = ('AbortController' in window) ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 20000) : null;
  try {
    res = await fetch(authBase() + path, {
      ...options,
      headers,
      signal: ctl ? ctl.signal : undefined,
    });
  } catch (networkErr) {
    if (timer) clearTimeout(timer); // تایمر پایه‌ی فعلی را متوقف کن تا تلاش دوم تایم تازه داشته باشد
    // [1.2.32] خطای سطح شبکه (فیلترینگ/قطعی/DNS) → یک‌بار خودکار با دامنه‌ی پشتیبان تلاش کن
    try {
      const ctl2 = ('AbortController' in window) ? new AbortController() : null;
      const timer2 = ctl2 ? setTimeout(() => ctl2.abort(), 20000) : null;
      try {
        res = await fetch(authBaseFailover() + path, {
          ...options,
          headers,
          signal: ctl2 ? ctl2.signal : undefined,
        });
      } finally { if (timer2) clearTimeout(timer2); }
    } catch (retryErr) {
      if (retryErr && retryErr.name === 'AbortError') {
        throw new Error('پاسخی از سرور دریافت نشد (مهلت ۲۰ ثانیه تمام شد). اتصال اینترنت را بررسی کنید؛ اگر نشد، با فیلترشکن امتحان کنید.');
      }
      throw new Error('ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید؛ اگر نشد، با فیلترشکن امتحان کنید.');
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
  let data;
  try {
    data = await res.json();
  } catch (e) {
    throw new Error('پاسخ نامعتبر از سرور.');
  }
  if (!res.ok) {
    throw new Error(data.error || 'خطای ناشناخته.');
  }
  return data;
}

async function signUpWithEmail(email, password) {
  const data = await authFetch('/signup', { method: 'POST', body: JSON.stringify({ email, password }) });
  saveSession(data.token, data.user);
  if (typeof onAuthChanged === 'function') onAuthChanged(currentUser);
  // [1.2.19] isNew برای فعال‌سازی دعوتِ درانتظار — ثبت‌نام همیشه حساب تازه است
  return { user: data.user, isNew: (data.isNew !== undefined) ? !!data.isNew : true };
}
async function signInWithEmail(email, password) {
  const data = await authFetch('/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  saveSession(data.token, data.user);
  if (typeof onAuthChanged === 'function') onAuthChanged(currentUser);
  // [1.2.19] ورودِ حسابِ موجود هیچ‌وقت دعوتِ جدید فعال نمی‌کند
  return { user: data.user, isNew: false };
}
async function requestOtp(phone) {
  return authFetch('/otp/request', { method: 'POST', body: JSON.stringify({ phone }) });
}
async function verifyOtp(phone, code) {
  const data = await authFetch('/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code }) });
  saveSession(data.token, data.user);
  if (typeof onAuthChanged === 'function') onAuthChanged(currentUser);
  // [1.2.19] اگر سرور isNew فرستاد معتبر است؛ وگرنه محتاطانه false
  return { user: data.user, isNew: (data.isNew !== undefined) ? !!data.isNew : false };
}
async function signInWithGoogleCredential(accessToken) {
  const data = await authFetch('/google', { method: 'POST', body: JSON.stringify({ access_token: accessToken }) });
  saveSession(data.token, data.user);
  if (typeof onAuthChanged === 'function') onAuthChanged(currentUser);
  // [1.2.19] فقط ساختِ حسابِ نو از سمت سرور isNew=true برمی‌گرداند
  return { user: data.user, isNew: !!data.isNew };
}
async function signOutUser() {
  try { if (authToken) await authFetch('/logout', { method: 'POST' }); } catch (e) {} // [S9-fix] ابطال نشست در سرور
  clearSession();
  if (typeof onAuthChanged === 'function') onAuthChanged(null);
}
// ===== [1.3.8] نشستِ لغزان — تازه‌سازیِ خودکارِ توکن =====
// علتِ «بعد از یه مدت از حساب میاد بیرون»: توکن دقیقاً ۳۰ روز بعد از ورود منقضا می‌شد
// و هیچ تمدیدی وجود نداشت؛ پس حتی کاربرِ روزانه هم هر ۳۰ روز یک‌بار اخراج می‌شد و باید
// دوباره وارد می‌شد. الان هر بار که اپ باز می‌شود (و در بازگشت از پیش‌زمینه، حداکثر هر
// ۶ ساعت یک‌بار) از مسیرِ جدیدِ سرور GET /auth/refresh یک توکنِ تازه‌ی ۳۰روزه می‌گیریم —
// یعنی عمرِ نشست با هر استفاده دوباره ۳۰ روز می‌شود و کاربرِ فعال دیگر لاگ‌اوت نمی‌شود.
// روی سرورِ قدیمیِ auth-1.2.41 این مسیر ۴۰۴ می‌دهد و خودکار به رفتارِ قبلی (/me)
// برمی‌گردیم؛ پس ترتیبِ آپدیتِ ورکر و اپ مهم نیست و هیچ‌وقت چیزی نمی‌شکند.
const SESSION_CHECK_MIN_MS = 6 * 60 * 60 * 1000; // در بازگشت از پیش‌زمینه: حداکثر هر ۶ ساعت یک‌بار
let __lastSessionCheck = 0;
// [1.3.8] fetch ساده با مهلتِ ۲۰ ثانیه (همان محافظِ authFetch برای شبکه‌های کند/فیلترشده)
async function authPlainFetch(url, headers) {
  const ctl = ('AbortController' in window) ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 20000) : null;
  try {
    return await fetch(url, { headers, signal: ctl ? ctl.signal : undefined });
  } finally { if (timer) clearTimeout(timer); }
}
async function refreshCurrentUser(force) {
  if (!authToken) return null;
  const now = Date.now();
  if (!force && (now - __lastSessionCheck) < SESSION_CHECK_MIN_MS) return currentUser;
  __lastSessionCheck = now;
  let res;
  try {
    res = await authPlainFetch(authBase() + '/auth/refresh', { Authorization: 'Bearer ' + authToken });
  } catch (networkErr) {
    // مشکل شبکه بود (قطعی موقت، آفلاین و...)، نه اینکه توکن نامعتبر باشه — نشست رو دست‌نخورده نگه دار.
    // [1.3.8] یک‌بار هم با دامنه‌ی پشتیبان تلاش می‌کنیم (بدون خراب‌کردن نشست):
    try {
      res = await authPlainFetch(authBaseFailover() + '/auth/refresh', { Authorization: 'Bearer ' + authToken });
    } catch (e2) { return currentUser; }
  }
  if (res.status === 404 || res.status === 405) {
    // ورکر هنوز auth-1.2.42 نشده است → دقیقاً رفتارِ قدیمی: فقط /me
    return refreshCurrentUserLegacy();
  }
  if (res.status === 401) {
    // این‌جا سرور صراحتاً گفته توکن نامعتبر است یا مهلتِ تازه‌سازی‌اش تمام شده — واقعاً خارج کن.
    clearSession();
    if (typeof onAuthChanged === 'function') onAuthChanged(null);
    return null;
  }
  let data;
  try {
    data = await res.json();
  } catch (e) {
    return currentUser; // پاسخ قابل‌خوندن نبود — بازم نشست رو حفظ کن
  }
  if (!res.ok) return currentUser; // خطای دیگه‌ای غیر از ۴۰۱ بود — فعلاً نشست رو دست نزن
  // [1.3.8] قلبِ نشستِ لغزان: توکنِ تازه‌ی ۳۰روزه را ذخیره کن → عمرِ نشست دوباره ۳۰ روز شد
  if (data.token && typeof data.token === 'string') {
    authToken = data.token;
    try { localStorage.setItem('authToken', authToken); } catch (e) {}
  }
  if (data.user) currentUser = data.user;
  try { localStorage.setItem('authUser', JSON.stringify(currentUser || null)); } catch (e) {}
  if (typeof onAuthChanged === 'function') onAuthChanged(currentUser);
  return currentUser;
}
// رفتارِ قدیمیِ ۱.۲.۴۱ (فقط /me، بدون تمدید توکن) — فقط وقتی ورکر هنوز آپدیت نشده
async function refreshCurrentUserLegacy() {
  let res;
  try {
    res = await authPlainFetch(authBase() + '/me', { Authorization: 'Bearer ' + authToken });
  } catch (networkErr) {
    // مشکل شبکه بود، نه اینکه توکن نامعتبر باشه — نشست رو دست‌نخورده نگه دار.
    try {
      res = await authPlainFetch(authBaseFailover() + '/me', { Authorization: 'Bearer ' + authToken });
    } catch (e2) { return currentUser; }
  }
  if (res.status === 401) {
    // سرور صراحتاً گفته توکن نامعتبر/منقضی‌شده — واقعاً خارج کن.
    clearSession();
    if (typeof onAuthChanged === 'function') onAuthChanged(null);
    return null;
  }
  try {
    const data = await res.json();
    if (!res.ok) return currentUser; // خطای دیگه‌ای غیر از ۴۰۱ بود — فعلاً نشست رو دست نزن
    currentUser = data.user;
    try { localStorage.setItem('authUser', JSON.stringify(data.user || null)); } catch (e) {}
    if (typeof onAuthChanged === 'function') onAuthChanged(currentUser);
    return currentUser;
  } catch (e) {
    return currentUser; // پاسخ قابل‌خوندن نبود — بازم نشست رو حفظ کن
  }
}
// اگه از قبل توکنی ذخیره شده، همون اول برنامه وضعیت ورود رو چک کن و توکن هم تازه شود.
if (authToken) refreshCurrentUser(true);
// [1.3.8] وقتی اپ بعد از مدت‌ها از پیش‌زمینه برمی‌گردد (همان نمونه‌ی بازِ اپ، بدون لودِ
// صفحه‌ی جدید) هم نشست تازه شود تا کاربرِ مداوم هرگز به انقضای ۳۰روزه نخورد.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && authToken) refreshCurrentUser(false);
});

function translateAuthError(err) {
  return err && err.message ? err.message : 'خطای ناشناخته رخ داد.';
}
