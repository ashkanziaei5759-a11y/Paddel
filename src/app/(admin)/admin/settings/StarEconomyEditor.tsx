'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { toFaDigits } from '@/lib/datetime';

export function StarEconomyEditor({
  tomanPerStar,
  starsPerBookingSlot,
}: {
  tomanPerStar: number;
  starsPerBookingSlot: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [rate, setRate] = useState(String(tomanPerStar));
  const [perSlot, setPerSlot] = useState(String(starsPerBookingSlot));

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/star-economy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tomanPerStar: Number(rate),
          starsPerBookingSlot: Number(perSlot),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'خطا در ذخیره تنظیمات.');
      toast.success('تنظیمات سیستم ستاره‌ها ذخیره شد.');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در ذخیره.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card space-y-4 p-5">
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xl">⭐</span>
          <h2 className="text-sm font-extrabold text-brand-800">سیستم ستاره‌های پاداش</h2>
        </div>
        <p className="mt-1 text-[11.5px] font-semibold leading-6 text-brand-400">
          تنظیم ارزش نقدی ستاره‌ها جهت تبدیل به موجودی و تعداد ستاره اهدایی به ازای هر سانس رزرو شده.
        </p>
      </div>

      <div>
        <label className="label" htmlFor="star-rate">
          ارزش هر ۱ ستاره به پول (تومان)
        </label>
        <input
          id="star-rate"
          type="number"
          dir="ltr"
          min={100}
          required
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          className="field num text-left"
          placeholder="10000"
        />
        <p className="num mt-1 text-[10.5px] font-bold text-brand-400">
          یعنی {toFaDigits(10)} ستاره = {toFaDigits(((Number(rate) || 0) * 10).toLocaleString('en-US'))} تومان
        </p>
      </div>

      <div>
        <label className="label" htmlFor="star-per-slot">
          تعداد ستاره پاداش به ازای هر سانس رزرو
        </label>
        <input
          id="star-per-slot"
          type="number"
          dir="ltr"
          min={1}
          max={100}
          required
          value={perSlot}
          onChange={(e) => setPerSlot(e.target.value)}
          className="field num text-left"
          placeholder="1"
        />
        <p className="mt-1 text-[10.5px] font-semibold text-brand-400">
          با رزرو هر سانس، این تعداد ستاره به کاربر هدیه داده می‌شود.
        </p>
      </div>

      <button type="submit" disabled={saving} className="btn-primary w-full">
        {saving ? <Spinner /> : 'ذخیره تنظیمات ستاره‌ها'}
      </button>
    </form>
  );
}
