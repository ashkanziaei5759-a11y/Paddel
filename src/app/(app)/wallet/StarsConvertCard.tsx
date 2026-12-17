'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { toFaDigits } from '@/lib/datetime';
import { formatToman } from '@/lib/utils';

export function StarsConvertCard({
  stars,
  tomanPerStar,
}: {
  stars: number;
  tomanPerStar: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState<number | ''>(stars > 0 ? stars : '');

  const totalValueToman = (Number(count) || 0) * tomanPerStar;

  async function handleConvert(e: React.FormEvent) {
    e.preventDefault();
    const starCount = Number(count);
    if (!starCount || starCount <= 0) {
      toast.error('لطفاً تعداد ستاره معتبری برای تبدیل وارد کنید.');
      return;
    }
    if (starCount > stars) {
      toast.error('تعداد ستاره وارد شده بیشتر از موجودی شماست.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/stars/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stars: starCount }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'تبدیل ستاره ناموفق بود.');
      }
      toast.success(
        `${toFaDigits(starCount)} ستاره با موفقیت به ${formatToman(BigInt(data.data.tomanAdded) * 10n)} تبدیل و به کیف پول شما واریز شد!`,
      );
      setCount('');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در تبدیل ستاره.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between border-b border-brand-50 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-500/10 text-xl text-amber-500">
            ⭐
          </span>
          <div>
            <h3 className="text-xs font-black text-brand-800">ستاره‌های پاداش شما</h3>
            <p className="text-[10px] font-semibold text-brand-400">
              هر رزرو زمین برای شما ستاره پاداش می‌آورد.
            </p>
          </div>
        </div>
        <div className="text-left">
          <span className="num text-base font-black text-amber-500">
            {toFaDigits(stars)}
          </span>
          <span className="mr-1 text-[10px] font-bold text-brand-400">ستاره</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-brand-500">
        <span className="font-semibold">ارزش هر ۱ ستاره:</span>
        <span className="num font-black text-brand-700">
          {toFaDigits(tomanPerStar.toLocaleString('en-US'))} تومان
        </span>
      </div>

      {stars > 0 ? (
        <form onSubmit={handleConvert} className="mt-3 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="number"
                min={1}
                max={stars}
                value={count}
                onChange={(e) => setCount(e.target.value ? Number(e.target.value) : '')}
                placeholder="تعداد ستاره برای تبدیل"
                className="field num text-left pr-3 pl-16 text-xs"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => setCount(stars)}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-lg bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700 hover:bg-brand-200"
              >
                تبدیل همه
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-[11px]">
            <span className="font-semibold text-brand-400">مبلغ واریزی به کیف پول:</span>
            <span className="num font-black text-success">
              {toFaDigits(totalValueToman.toLocaleString('en-US'))} تومان
            </span>
          </div>

          <button
            type="submit"
            disabled={loading || !count || count <= 0}
            className="btn-accent btn-sm w-full"
          >
            {loading ? <Spinner /> : 'تبدیل ستاره‌ها به موجودی کیف پول'}
          </button>
        </form>
      ) : (
        <div className="mt-3 rounded-xl bg-surface-muted p-3 text-center text-[11px] font-medium text-brand-400">
          با رزرو سانس‌های زمین بازی، ستاره دریافت کنید و آن را به موجودی نقدی تبدیل نمایید.
        </div>
      )}
    </section>
  );
}
