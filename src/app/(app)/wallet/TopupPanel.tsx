'use client';

import { useState } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { MAX_WALLET_TOPUP_TOMAN, MIN_WALLET_TOPUP_TOMAN, WALLET_TOPUP_AMOUNTS } from '@/lib/constants';
import { cn, parseWalletTopupAmount } from '@/lib/utils';
import { API_TIMEOUT, apiFetch, errorMessage } from '@/lib/client/api';

export function TopupPanel() {
  const toast = useToast();
  const [presetAmount, setPresetAmount] = useState<number>(WALLET_TOPUP_AMOUNTS[0]);
  const [customAmount, setCustomAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const usingCustom = customAmount !== '';
  const amount = usingCustom ? parseWalletTopupAmount(customAmount) : presetAmount;
  const canPay = amount !== null && amount >= MIN_WALLET_TOPUP_TOMAN && amount <= MAX_WALLET_TOPUP_TOMAN;

  async function startTopup() {
    if (!canPay) return;
    setLoading(true);
    try {
      const data = await apiFetch<{ redirectUrl: string }>('/api/payments/topup', {
        method: 'POST',
        timeoutMs: API_TIMEOUT.money,
        body: JSON.stringify({ amountToman: amount }),
      });
      window.location.href = data.redirectUrl;
    } catch (error) {
      toast.error(errorMessage(error) || 'ایجاد تراکنش ناموفق بود.');
      setLoading(false);
    }
  }

  return (
    <section className="card p-4">
      <h2 className="text-sm font-extrabold text-brand-800">شارژ کیف پول</h2>
      <p className="mt-1 text-[11px] font-semibold text-brand-400">
        مبلغ موردنظر را انتخاب کنید و پرداخت را در درگاه بانکی تکمیل کنید.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {WALLET_TOPUP_AMOUNTS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={!usingCustom && presetAmount === value}
            disabled={loading}
            onClick={() => {
              setPresetAmount(value);
              setCustomAmount('');
            }}
            className={cn(
              'num rounded-2xl border px-3 py-3 text-xs font-extrabold transition-all duration-200',
              !usingCustom && presetAmount === value
                ? 'border-transparent bg-brand-gradient text-white shadow-card'
                : 'border-brand-100 bg-surface-muted text-brand-600 hover:border-brand-200 hover:bg-card',
            )}
          >
            <bdi dir="ltr">{value.toLocaleString('en-US')}</bdi>{' '}
            <span className="text-[10px] font-bold opacity-70">تومان</span>
          </button>
        ))}
      </div>

      <div className="mt-3">
        <label className="label" htmlFor="custom-amount">مبلغ دلخواه (تومان)</label>
        <input
          id="custom-amount"
          type="text"
          inputMode="numeric"
          dir="ltr"
          value={customAmount}
          onChange={(event) => setCustomAmount(event.target.value)}
          aria-describedby="custom-amount-hint"
          aria-invalid={usingCustom && !canPay}
          disabled={loading}
          className="field num text-left"
          placeholder="750,000"
        />
        <p id="custom-amount-hint" className="helper">
          از 10,000 تا 100,000,000 تومان
        </p>
      </div>

      <button type="button" onClick={startTopup} disabled={loading || !canPay} className="btn-accent btn-lg mt-4 w-full">
        {loading ? (
          <Spinner />
        ) : canPay ? (
          <span>پرداخت <bdi dir="ltr" className="num">{amount.toLocaleString('en-US')}</bdi> تومان</span>
        ) : 'پرداخت'}
      </button>
    </section>
  );
}
