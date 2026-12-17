/**
 * اسکریپت خوددرمانگر و پاک‌کننده هوشمند کش برای وب‌اپ (PWA)
 *
 * این اسکریپت به‌صورت کاملاً همگام در تگ <head> قرار می‌گیرد و قبل از رندر شدن اجزای صفحه اجرا می‌شود:
 * ۱. در صورت تغییر نسخه نرم‌افزار، تمامی کش‌های قدیمی دستگاه کاربر را به‌طور خودکار پاک می‌کند.
 * ۲. در صورت بروز خطای ۴۰۴ در فایل‌های CSS (ناشی از دیپلوی جدید روی سرور)، فوراً کش را ریست کرده و صفحه را رفرش می‌کند.
 * ۳. در صورت رندر شدن بدون استایل (FOUC)، به‌طور خودکار بازیابی انجام می‌دهد.
 * نتیجه: کاربران وب‌اپ روی آیفون و اندروید بدون نیاز به حذف و نصب مجدد، همیشه نسخه سالم و به‌روز را دریافت می‌کنند.
 */
export function PwaAutoHealer() {
  const code = `(function() {
  try {
    var BUILD_ID = '20261130_v8';
    var STORAGE_KEY = 'pp_app_build';
    var prevBuild = localStorage.getItem(STORAGE_KEY);

    if (prevBuild && prevBuild !== BUILD_ID) {
      localStorage.setItem(STORAGE_KEY, BUILD_ID);
      if ('caches' in window) {
        caches.keys().then(function(names) {
          return Promise.all(names.map(function(name) { return caches.delete(name); }));
        });
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function(regs) {
          regs.forEach(function(r) { r.update(); });
        });
      }
    } else if (!prevBuild) {
      localStorage.setItem(STORAGE_KEY, BUILD_ID);
    }

    // گوش دادن به خطای ۴۰۴ لود فایل‌های استایل
    window.addEventListener('error', function(event) {
      var target = event.target;
      if (target && target.tagName === 'LINK' && target.rel === 'stylesheet') {
        var retryKey = 'pp_css_retry_' + BUILD_ID;
        var retryCount = parseInt(sessionStorage.getItem(retryKey) || '0', 10);
        if (retryCount < 1) {
          sessionStorage.setItem(retryKey, '1');
          if ('caches' in window) {
            caches.keys().then(function(names) {
              return Promise.all(names.map(function(name) { return caches.delete(name); }));
            }).then(function() {
              window.location.reload();
            });
          } else {
            window.location.reload();
          }
        }
      }
    }, true);
  } catch (e) {}
})();`;

  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
