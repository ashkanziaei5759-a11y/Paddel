'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[GlobalError] Caught client-side error:', error);

    // اگر به دلیل تغییر بیلد و ناهماهنگی کش مرورگر خطای کلاینتی رخ دهد، خودکار یک‌بار کش را پاک کرده و رفرش می‌کند
    const recoveryKey = 'pp_auto_heal_reload';
    const lastRecovery = Number(sessionStorage.getItem(recoveryKey) || 0);
    const now = Date.now();

    if (!lastRecovery || now - lastRecovery > 10000) {
      sessionStorage.setItem(recoveryKey, String(now));
      if ('caches' in window) {
        caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n))));
      }
      setTimeout(() => {
        window.location.reload();
      }, 200);
    }
  }, [error]);

  const handleManualReload = () => {
    if ('caches' in window) {
      caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n))));
    }
    window.location.href = '/login';
  };

  return (
    <html lang="fa" dir="rtl">
      <body className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#0A0D14] p-6 text-center text-white font-sans">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
          <span className="text-3xl">🔄</span>
        </div>
        <h1 className="text-lg font-black">به‌روزرسانی نسخه جدید سامانه</h1>
        <p className="max-w-xs text-xs font-semibold leading-6 text-white/70">
          نسخه جدیدی از نرم‌افزار منتشر شده است. برای بارگذاری نسخه جدید دکمه زیر را بزنید.
        </p>
        <button
          type="button"
          onClick={handleManualReload}
          className="mt-2 inline-flex items-center justify-center rounded-xl bg-amber-500 px-6 py-3 text-xs font-bold text-black transition hover:bg-amber-400 active:scale-95 cursor-pointer"
        >
          بارگذاری مجدد نسخه جدید
        </button>
      </body>
    </html>
  );
}
