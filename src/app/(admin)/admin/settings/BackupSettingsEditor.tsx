'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Database,
  Download,
  RefreshCw,
  ShieldCheck,
  Clock,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  CalendarClock,
  FileArchive,
} from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { toFaDigits } from '@/lib/datetime';
import type { BackupSettings, BackupFileInfo } from '@/lib/backups';

export function BackupSettingsEditor({
  initialSettings,
  initialBackups,
}: {
  initialSettings: BackupSettings;
  initialBackups: BackupFileInfo[];
}) {
  const router = useRouter();
  const toast = useToast();

  const [settings, setSettings] = useState<BackupSettings>(initialSettings);
  const [backups, setBackups] = useState<BackupFileInfo[]>(initialBackups);
  const [autoEnabled, setAutoEnabled] = useState(initialSettings.autoBackupEnabled);
  const [savingSettings, setSavingSettings] = useState(false);
  const [runningBackup, setRunningBackup] = useState(false);

  // تغییر وضعیت اپشن خودکار
  async function toggleAutoOption(enabled: boolean) {
    setAutoEnabled(enabled);
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          autoBackupEnabled: enabled,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'خطا در ذخیره وضعیت اپشن خودکار.');
      }
      setSettings(data.data.settings);
      toast.success(
        enabled
          ? 'اپشن خودکار بک‌آپ فعال شد (هر هفته به صورت خودکار پشتیبان کامل گرفته می‌شود).'
          : 'اپشن خودکار غیرفعال شد.',
      );
      router.refresh();
    } catch (err) {
      setAutoEnabled(!enabled); // بازگردانی حالت قبلی در صورت بروز خطا
      toast.error(err instanceof Error ? err.message : 'خطا در ارتباط با سرور.');
    } finally {
      setSavingSettings(false);
    }
  }

  // اجرای بک‌آپ دستی در لحظه
  async function handleRunNow() {
    setRunningBackup(true);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_now' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'خطا در ایجاد بک‌آپ.');
      }
      toast.success('بک‌آپ کامل با موفقیت ساخته شد و در لیست قرار گرفت.');
      if (data.data.settings) setSettings(data.data.settings);
      if (data.data.backups) setBackups(data.data.backups);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در ایجاد نسخه پشتیبان.');
    } finally {
      setRunningBackup(false);
    }
  }

  return (
    <div className="card col-span-full space-y-6 p-5 sm:p-6">
      {/* سربرگ بخش بک‌آپ */}
      <div className="flex flex-col gap-4 border-b border-brand-100/70 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-700">
            <Database className="h-6 w-6" strokeWidth={2.2} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-brand-900">پشتیبان‌گیری و بک‌آپ سیستم</h2>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                پشتیبان‌گیری کامل (Full Backup)
              </span>
            </div>
            <p className="mt-1 text-xs leading-6 text-brand-500">
              مدیریت و پیکربندی پشتیبان‌گیری خودکار هفتگی و دستی از تمام اطلاعات دیتابیس، رزروها، مالی و فایل‌ها
            </p>
          </div>
        </div>

        {/* دکمه ایجاد دستی بک‌آپ */}
        <button
          type="button"
          onClick={handleRunNow}
          disabled={runningBackup}
          className="btn-primary inline-flex items-center justify-center gap-2 self-start py-2.5 sm:self-auto"
        >
          {runningBackup ? (
            <>
              <Spinner className="h-4 w-4" />
              <span>در حال ایجاد بک‌آپ کامل...</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              <span>گرفتن بک‌آپ کامل همین الان</span>
            </>
          )}
        </button>
      </div>

      {/* بخش اختصاصی: اپشن خودکار */}
      <div className="relative overflow-hidden rounded-2xl border border-brand-200/80 bg-gradient-to-br from-brand-50/70 via-white to-sky-50/50 p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand-700" />
              <h3 className="text-sm font-black text-brand-900">اپشن خودکار: بک‌آپ هفتگی از کل سیستم</h3>
              {autoEnabled ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  فعال
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10.5px] font-bold text-slate-600">
                  غیرفعال
                </span>
              )}
            </div>
            <p className="max-w-2xl text-xs leading-6 text-brand-600">
              با فعال بودن <strong>«اپشن خودکار»</strong>، سرور هر هفته یک‌بار در زمان خلوتی باشگاه (جمعه‌ها ساعت ۰۳:۰۰ بامداد) یک نسخه پشتیبان کامل و فشرده از تمام اطلاعات شامل پایگاه داده، حساب‌های کاربری، تراکنش‌های مالی، رزروها و فایل‌های آپلود شده تهیه و نگهداری می‌کند.
            </p>
          </div>

          {/* سوییچ اپشن خودکار */}
          <div className="flex items-center gap-3 self-end sm:self-auto">
            <span className="text-xs font-bold text-brand-700">
              {autoEnabled ? 'وضعیت: فعال' : 'وضعیت: غیرفعال'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={autoEnabled}
              disabled={savingSettings}
              onClick={() => toggleAutoOption(!autoEnabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 ${
                autoEnabled ? 'bg-brand-600' : 'bg-slate-300'
              } ${savingSettings ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                  autoEnabled ? 'translate-x-1' : 'translate-x-6'
                }`}
              />
            </button>
          </div>
        </div>

        {/* خلاصه وضعیت و زمان‌بندی */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-brand-200/50 pt-4 sm:grid-cols-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-white/70 p-3 text-xs">
            <CalendarClock className="h-4 w-4 text-brand-600" />
            <div>
              <p className="text-[10px] text-brand-400">زمان‌بندی اپشن خودکار</p>
              <p className="font-extrabold text-brand-800">
                {settings.dayName || 'جمعه‌ها ساعت ۰۳:۰۰ بامداد'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-white/70 p-3 text-xs">
            <Clock className="h-4 w-4 text-brand-600" />
            <div>
              <p className="text-[10px] text-brand-400">آخرین نسخه گرفته شده</p>
              <p className="font-extrabold text-brand-800">
                {backups[0]?.jalaliDate || 'هنوز گرفته نشده'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-white/70 p-3 text-xs">
            <HardDrive className="h-4 w-4 text-brand-600" />
            <div>
              <p className="text-[10px] text-brand-400">حجم و تعداد نسخه‌ها</p>
              <p className="font-extrabold text-brand-800">
                {backups[0] ? `${backups[0].sizeFormatted} (${toFaDigits(backups.length)} نسخه)` : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* لیست فایل‌های بک‌آپ موجود و دکمه دانلود */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileArchive className="h-4 w-4 text-brand-600" />
            <h3 className="text-xs font-black text-brand-800">
              لیست فایل‌های پشتیبان (قابل دانلود)
            </h3>
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">
              {toFaDigits(backups.length)} فایل
            </span>
          </div>
          <span className="text-[10.5px] text-brand-400">
            برای نگهداری آفلاین، می‌توانید هر فایل را روی سیستم یا گوشی خود ذخیره کنید
          </span>
        </div>

        {backups.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-brand-200 py-8 text-center">
            <Database className="h-8 w-8 text-brand-300" />
            <p className="mt-2 text-xs font-bold text-brand-600">هنوز فایل بک‌آپی در سرور ذخیره نشده است.</p>
            <p className="mt-1 text-[11px] text-brand-400">
              می‌توانید با زدن دکمه «گرفتن بک‌آپ کامل همین الان» نخستین نسخه را بسازید.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-brand-100/80 overflow-hidden rounded-2xl border border-brand-200/80 bg-white shadow-sm">
            {backups.map((b) => (
              <div
                key={b.filename}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-brand-50/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100/70 text-brand-700">
                    <FileArchive className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-mono text-xs font-bold text-brand-900" dir="ltr">
                      {b.filename}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-brand-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-brand-400" />
                        {b.jalaliDate}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-brand-600">
                        <HardDrive className="h-3.5 w-3.5 text-brand-400" />
                        {b.sizeFormatted}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        تایید شده
                      </span>
                    </div>
                  </div>
                </div>

                {/* دکمه دانلود مستقیم */}
                <a
                  href={`/api/admin/backups/download?file=${encodeURIComponent(b.filename)}`}
                  download={b.filename}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-white px-3.5 py-2 text-xs font-bold text-brand-700 shadow-sm transition hover:bg-brand-50 hover:text-brand-900 active:scale-95"
                >
                  <Download className="h-4 w-4" />
                  <span>دانلود فایل بک‌آپ</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
