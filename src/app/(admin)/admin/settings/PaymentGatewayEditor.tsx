'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';

/**
 * درگاه پرداخت — از پنل، بدون نیاز به دسترسی به سرور.
 * کد مرچنت کامل هرگز به مرورگر فرستاده نمی‌شود؛ فقط نسخه‌ی پوشیده‌اش.
 */
export function PaymentGatewayEditor({
  provider,
  maskedMerchantId,
  sandbox,
  source,
  callbackBase,
}: {
  provider: string;
  maskedMerchantId: string | null;
  sandbox: boolean;
  source: 'panel' | 'env';
  callbackBase: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState(provider === 'zarinpal' ? 'zarinpal' : 'mock');
  const [merchant, setMerchant] = useState('');
  const [isSandbox, setIsSandbox] = useState(sandbox);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/payment-gateway', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: active,
          zarinpalMerchantId: merchant.trim() || undefined,
          zarinpalSandbox: isSandbox,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'ذخیره نشد.');
      toast.success('تنظیمات درگاه ذخیره شد.');
      setMerchant('');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'ذخیره نشد.');
    } finally {
      setSaving(false);
    }
  }

  const live = provider === 'zarinpal' && !sandbox;

  return (
    <form onSubmit={save} className="card space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-brand-800">درگاه پرداخت</h2>
          <p className="mt-1 text-[11.5px] font-semibold leading-6 text-brand-400">
            شارژ کیف پول بازیکنان از این درگاه انجام می‌شود.
          </p>
        </div>
        <span
          className={
            live
              ? 'rounded-full bg-success/10 px-2.5 py-1 text-[10.5px] font-extrabold text-success'
              : 'rounded-full bg-warning/10 px-2.5 py-1 text-[10.5px] font-extrabold text-warning'
          }
        >
          {live ? 'زرین‌پال — فعال' : provider === 'zarinpal' ? 'زرین‌پال — آزمایشی' : 'غیرفعال'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {[
          { id: 'zarinpal', label: 'زرین‌پال' },
          { id: 'mock', label: 'آزمایشی (بدون پول)' },
        ].map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setActive(o.id)}
            aria-pressed={active === o.id}
            className={
              active === o.id
                ? 'rounded-2xl bg-brand-800 px-3 py-2.5 text-xs font-extrabold text-white'
                : 'rounded-2xl bg-surface-muted px-3 py-2.5 text-xs font-bold text-brand-500'
            }
          >
            {o.label}
          </button>
        ))}
      </div>

      {active === 'zarinpal' && (
        <>
          <div>
            <label className="label" htmlFor="merchant">
              کد مرچنت زرین‌پال
            </label>
            <input
              id="merchant"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder={maskedMerchantId ?? 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="field num text-left"
            />
            <p className="mt-1 text-[10.5px] font-semibold leading-5 text-brand-300">
              {maskedMerchantId
                ? 'کد فعلی ذخیره شده است؛ فقط برای تغییرش کد جدید را وارد کنید.'
                : 'از پنل زرین‌پال ← درگاه‌ها ← اطلاعات درگاه، «مرچنت کد» را کپی کنید.'}
            </p>
          </div>

          <label className="flex items-center gap-2.5 rounded-2xl bg-surface-muted p-3 text-xs font-bold text-brand-600">
            <input
              type="checkbox"
              checked={isSandbox}
              onChange={(e) => setIsSandbox(e.target.checked)}
              className="h-4 w-4"
            />
            حالت آزمایشی زرین‌پال (سندباکس) — پولی جابه‌جا نمی‌شود
          </label>
        </>
      )}

      <div className="rounded-2xl bg-surface-muted p-3 text-[10.5px] font-semibold leading-6 text-brand-400">
        <p>
          آدرس بازگشت:{' '}
          <span className="num font-bold text-brand-600" dir="ltr">
            {callbackBase ? `${callbackBase}/api/payments/callback` : 'NEXT_PUBLIC_APP_URL تنظیم نشده'}
          </span>
        </p>
        <p>دامنه‌ی سایت باید همان دامنه‌ای باشد که در پنل زرین‌پال برای درگاه ثبت کرده‌اید.</p>
        {source === 'env' && <p>تا وقتی اینجا ذخیره نکنید، مقدارهای فایل .env سرور استفاده می‌شوند.</p>}
      </div>

      <button type="submit" disabled={saving} className="btn-primary w-full">
        {saving ? <Spinner /> : 'ذخیره درگاه'}
      </button>
    </form>
  );
}
