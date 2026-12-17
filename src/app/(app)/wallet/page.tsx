import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePage } from '@/lib/auth/rbac';
import { prisma } from '@/lib/db';
import { TopBar } from '@/components/nav/TopBar';
import { unreadCount } from '@/lib/notifications';
import { getWallet } from '@/lib/wallet';
import { formatToman } from '@/lib/utils';
import { formatDateTime } from '@/lib/datetime';
import { WALLET_TX_LABEL } from '@/lib/constants';
import { TopupPanel } from './TopupPanel';
import { StarsConvertCard } from './StarsConvertCard';
import { getStarEconomy } from '@/lib/stars';
import { toFaDigits } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/Icon';

export const metadata: Metadata = { title: 'کیف پول' };
export const dynamic = 'force-dynamic';

export default async function WalletPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string; message?: string }>;
}) {
  const user = await requirePage();
  const { payment: paymentStatus, message: paymentMessage } = await searchParams;

  const [wallet, transactions, unread, profile, starEconomy] = await Promise.all([
    getWallet(user.id),
    prisma.walletTransaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    unreadCount(user.id),
    prisma.profile.findUnique({ where: { userId: user.id } }),
    getStarEconomy(),
  ]);

  return (
    <>
      <TopBar title="کیف پول" subtitle="موجودی و تراکنش‌ها" unread={unread} />

      <div className="page-pad stagger space-y-4 pt-2">
        {paymentStatus && <PaymentResult status={paymentStatus} message={paymentMessage} />}
        {/* کارت موجودی */}
        <section className="card-dark p-6">
          <div className="relative">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold tracking-widest text-sky-light/60">موجودی کیف پول</p>
              {(profile?.discountPercent ?? 0) > 0 && (
                <span className="rounded-full bg-accent-500/20 px-2 py-0.5 text-[10px] font-black text-accent-300">
                  {toFaDigits(profile!.discountPercent)}٪ تخفیف اختصاصی
                </span>
              )}
            </div>

            {wallet.balance < 0n ? (
              <div className="mt-2">
                <p className="num text-3xl font-black tracking-tight text-rose-400">
                  {formatToman(-wallet.balance, { withUnit: false })}-
                  <span className="mr-2 text-sm font-bold text-rose-300/80">تومان (بدهکار)</span>
                </p>
                {(wallet.maxNegativeBalance ?? 0n) > 0n && (
                  <p className="mt-1 text-[11px] font-semibold text-sky-light/70">
                    سقف بدهی مجاز شما: {formatToman(wallet.maxNegativeBalance)}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-2">
                <p className="num text-4xl font-black tracking-tight text-white">
                  {formatToman(wallet.balance, { withUnit: false })}
                  <span className="mr-2 text-sm font-bold text-sky-light/60">تومان</span>
                </p>
                {(wallet.maxNegativeBalance ?? 0n) > 0n && (
                  <p className="mt-1 text-[11px] font-semibold text-sky-light/70">
                    اعتبار مجاز حساب منفی: {formatToman(wallet.maxNegativeBalance)}
                  </p>
                )}
              </div>
            )}

            <div className="mt-5 flex items-center justify-between text-[11px] font-bold text-sky-light/60">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10">💳</span>
                <span>{user.fullName}</span>
              </div>
              <div className="flex items-center gap-1 text-amber-400 font-extrabold">
                <span>⭐</span>
                <span>{toFaDigits(profile?.stars ?? 0)} ستاره</span>
              </div>
            </div>
          </div>
        </section>

        {/* باشگاه ستاره‌ها و تبدیل به پول */}
        <StarsConvertCard stars={profile?.stars ?? 0} tomanPerStar={starEconomy.tomanPerStar} />

        <TopupPanel />

        {/* تراکنش‌های اخیر */}
        <section>
          <div className="section-title mb-3">
            <h2>تراکنش‌های اخیر</h2>
            <Link
              href="/wallet/transactions"
              className="link-more"
            >
              مشاهده همه
            </Link>
          </div>

          {transactions.length === 0 ? (
            <div className="card px-6 py-10 text-center">
              <p className="text-xs font-bold text-brand-300">هنوز تراکنشی ثبت نشده است.</p>
            </div>
          ) : (
            <div className="card divide-y divide-brand-50 overflow-hidden">
              {transactions.map((tx) => (
                <div key={tx.id} className="flex items-center gap-3 p-4">
                  <span
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm',
                      tx.amount > 0n ? 'bg-success/10 text-success' : 'bg-brand-50 text-brand-500',
                    )}
                  >
                    {tx.amount > 0n ? '↓' : '↑'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-brand-800">
                      {tx.description || WALLET_TX_LABEL[tx.type]}
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold text-brand-300">
                      {formatDateTime(tx.createdAt, { withWeekday: false })}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'num shrink-0 text-xs font-black',
                      tx.amount > 0n ? 'text-success' : 'text-brand-700',
                    )}
                  >
                    {tx.amount > 0n ? '+' : '−'}
                    {formatToman(tx.amount < 0n ? -tx.amount : tx.amount, { withUnit: false })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/** نتیجه‌ی بازگشت از درگاه پرداخت */
function PaymentResult({ status, message }: { status: string; message?: string }) {
  const view =
    status === 'success'
      ? { icon: '✅', title: 'پرداخت موفق بود و کیف پول شارژ شد.', cls: 'bg-success/10 text-success' }
      : status === 'pending'
        ? { icon: '⏳', title: 'پرداخت در حال بررسی است.', cls: 'bg-warning/10 text-warning' }
        : { icon: '⚠️', title: 'پرداخت انجام نشد.', cls: 'bg-danger/10 text-danger' };
  return (
    <div role="status" className={cn('rounded-2xl px-4 py-3 text-xs font-bold leading-6', view.cls)}>
      <p>
        {view.icon} {view.title}
      </p>
      {message && status !== 'success' && (
        <p className="mt-0.5 text-[11px] font-semibold opacity-90">{message.slice(0, 200)}</p>
      )}
    </div>
  );
}
