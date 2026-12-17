import 'server-only';
import { prisma } from '@/lib/db';
import { mutateWallet } from '@/lib/wallet';
import { notify } from '@/lib/notifications';
import { formatToman } from '@/lib/utils';
import { getGateway } from './index';

export type SettleOutcome =
  | { status: 'success' }
  | { status: 'failed'; message: string }
  /** پاسخ قطعی از درگاه نیامد؛ پیگیری خودکار بعداً دوباره امتحان می‌کند */
  | { status: 'pending'; message: string };

/**
 * تأیید یک پرداخت و شارژ کیف پول.
 *
 * هم مسیر بازگشت از درگاه و هم پیگیری خودکارِ تراکنش‌های معلق از همین تابع
 * استفاده می‌کنند. شارژ کیف پول با کلید یکتای `payment:<id>` انجام می‌شود،
 * پس اجرای چندباره یا هم‌زمان هرگز شارژ تکراری نمی‌سازد.
 */
export async function settlePayment(
  paymentId: string,
  callbackParams: Record<string, string> = {},
  opts: { fromCallback?: boolean } = {},
): Promise<SettleOutcome> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return { status: 'failed', message: 'تراکنش یافت نشد.' };
  if (payment.status === 'SUCCESS') return { status: 'success' };

  const gateway = await getGateway(payment.provider);
  const returnedRef = opts.fromCallback ? gateway.extractRef(callbackParams) : null;

  /* شناسه‌ی درگاهِ برگشتی باید همانی باشد که هنگام شروع پرداخت ذخیره شد.
     پارامترهای این آدرس دست کاربر است؛ اگر شناسه‌ی پرداختِ موفقِ دیگری را
     بفرستد، زرین‌پال (کد ۱۰۱) و زیبال (۲۰۱) آن را «قبلاً تأییدشده» یعنی موفق
     برمی‌گردانند. محدودیت یکتای (provider, providerRef) جلوی شارژ را می‌گیرد،
     ولی این‌جا صریح و پیش از تماس با درگاه رد می‌کنیم. */
  if (payment.providerRef && returnedRef && String(returnedRef) !== payment.providerRef) {
    console.warn('[payment] callback ref mismatch', { paymentId: payment.id });
    return { status: 'failed', message: 'اطلاعات بازگشت از درگاه با این تراکنش هم‌خوانی ندارد.' };
  }
  const providerRef = payment.providerRef || returnedRef;

  if (!providerRef) {
    await prisma.payment.updateMany({
      where: { id: payment.id, status: { not: 'SUCCESS' } },
      data: { status: 'FAILED', failureCode: 'NO_REF', failureMsg: 'شناسه‌ی تراکنش درگاه یافت نشد.' },
    });
    return { status: 'failed', message: 'پرداخت ناموفق بود.' };
  }

  /* در پیگیری خودکار پارامتر Status=NOK در کار نیست؛ خودِ verify تعیین می‌کند */
  const params = opts.fromCallback ? callbackParams : {};

  let result;
  try {
    result = await gateway.verify({ providerRef, amount: payment.amount, callbackParams: params });
  } catch (error) {
    /* خطای شبکه یا مهلت: پول ممکن است کم شده باشد. تراکنش را نمی‌بندیم تا
       پیگیری خودکار دوباره verify کند. */
    console.error('[payment] verify error:', error);
    await prisma.payment.updateMany({
      where: { id: payment.id, status: { not: 'SUCCESS' } },
      data: {
        status: 'PENDING',
        failureMsg: error instanceof Error ? error.message : 'خطای تأیید پرداخت',
      },
    });
    return {
      status: 'pending',
      message:
        'پاسخ درگاه هنوز نرسیده است. اگر مبلغی کسر شده، چند دقیقه‌ی دیگر خودکار بررسی و کیف پول شارژ می‌شود.',
    };
  }

  if (!result.success) {
    const cancelled = result.failureCode === 'CANCELLED';
    /* در پیگیری خودکار فقط پاسخ قطعی «پرداخت نشده» تراکنش را می‌بندد */
    if (!opts.fromCallback && !result.definitive) {
      await prisma.payment.updateMany({
        where: { id: payment.id, status: { not: 'SUCCESS' } },
        data: { failureCode: result.failureCode, failureMsg: result.failureMessage },
      });
      return { status: 'pending', message: result.failureMessage || 'در انتظار پاسخ درگاه' };
    }

    /* `updateMany` با شرط، نه `update`: اگر کاربر دکمه‌ی بازگشت را دو بار
       بزند یا درگاه هم GET و هم POST بفرستد، دو فراخوانی هم‌زمان می‌رسد.
       هر دو تراکنش را PENDING می‌بینند و هر دو verify می‌زنند؛ بسیاری از
       PSPها به تأیید دوم خطا می‌دهند. بدون این شرط، پاسخِ دومِ ناموفق
       تراکنشی را که همین حالا SUCCESS شده بود FAILED می‌کرد — یعنی پول
       کم شده ولی کیف پول شارژ نشده. */
    const { count } = await prisma.payment.updateMany({
      where: { id: payment.id, status: { not: 'SUCCESS' } },
      data: {
        status: cancelled ? 'CANCELLED' : 'FAILED',
        failureCode: result.failureCode,
        failureMsg: result.failureMessage,
        rawVerifyResponse: result.raw as never,
      },
    });
    /* چیزی تغییر نکرد یعنی نسخه‌ی هم‌زمانِ دیگری زودتر موفق شده */
    if (count === 0) return { status: 'success' };
    return { status: 'failed', message: result.failureMessage || 'پرداخت ناموفق بود.' };
  }

  const credited = await prisma.$transaction(
    async (tx) => {
      const { count } = await tx.payment.updateMany({
        where: { id: payment.id, status: { not: 'SUCCESS' } },
        data: {
          status: 'SUCCESS',
          providerRef,
          providerVerifyRef: result.verifyRef,
          cardPan: result.cardPan,
          failureCode: null,
          failureMsg: null,
          paidAt: new Date(),
          rawVerifyResponse: result.raw as never,
        },
      });
      if (count === 0) return false;

      await mutateWallet(tx, {
        userId: payment.userId,
        amount: payment.amount,
        type: 'TOPUP',
        description: 'شارژ کیف پول از درگاه پرداخت',
        // کلید یکتا: تضمین می‌کند یک پرداخت فقط یک بار شارژ شود
        referenceKey: `payment:${payment.id}`,
        paymentId: payment.id,
        metadata: { provider: payment.provider, verifyRef: result.verifyRef },
      });
      return true;
    },
    { isolationLevel: 'ReadCommitted', timeout: 20_000 },
  );

  if (credited) {
    await notify({
      userId: payment.userId,
      type: 'WALLET_TOPUP',
      title: 'کیف پول شما شارژ شد 💳',
      body: `مبلغ ${formatToman(payment.amount)} با موفقیت به کیف پول شما اضافه شد.`,
      actionUrl: '/wallet',
      data: { paymentId: payment.id },
    });
  }

  return { status: 'success' };
}

/** تراکنش‌هایی که این مدت در انتظار بمانند، خودکار با درگاه بررسی می‌شوند */
const RECONCILE_AFTER_MS = 3 * 60_000;
/** بعد از این مدت دیگر پیگیری نمی‌کنیم؛ مدیر از روی گزارش مالی رسیدگی می‌کند */
const RECONCILE_UNTIL_MS = 48 * 3_600_000;
/** پرداختی که شروع شد ولی این مدت پاسخی از درگاه نگرفت، رهاشده حساب می‌شود */
const ABANDON_AFTER_MS = 2 * 3_600_000;

/**
 * پیگیری خودکار پرداخت‌های معلق.
 *
 * اگر کاربر بعد از پرداخت مرورگر را ببندد یا اینترنتش قطع شود، به آدرس
 * بازگشت نمی‌رسد و verify انجام نمی‌شود. زرین‌پال پرداختِ تأییدنشده را پس
 * از مدتی به کارت خریدار برمی‌گرداند؛ این‌جا خودمان verify می‌کنیم تا پولِ
 * پرداخت‌شده حتماً به کیف پول برسد.
 */
export async function reconcilePendingPayments(limit = 20) {
  const now = Date.now();
  const pending = await prisma.payment.findMany({
    where: {
      status: 'PENDING',
      provider: { not: 'mock' },
      providerRef: { not: null },
      createdAt: { lte: new Date(now - RECONCILE_AFTER_MS), gte: new Date(now - RECONCILE_UNTIL_MS) },
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: { id: true, createdAt: true },
  });

  let settled = 0;
  for (const p of pending) {
    try {
      const outcome = await settlePayment(p.id);
      if (outcome.status === 'success') settled++;
      if (outcome.status === 'pending' && now - p.createdAt.getTime() > ABANDON_AFTER_MS) {
        /* درگاه بعد از ساعت‌ها هنوز جواب قطعی نداده — تراکنش را برای بررسی
           دستی علامت می‌زنیم و دیگر هر دقیقه تکرار نمی‌کنیم. */
        await prisma.payment.updateMany({
          where: { id: p.id, status: 'PENDING' },
          data: { status: 'FAILED', failureCode: 'NEEDS_REVIEW' },
        });
      }
    } catch (error) {
      console.error('[payment] reconcile error:', p.id, error);
    }
  }
  return { checked: pending.length, settled };
}
