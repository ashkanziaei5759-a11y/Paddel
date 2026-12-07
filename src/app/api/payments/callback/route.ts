import { NextRequest, NextResponse } from 'next/server';
import { settlePayment } from '@/lib/payments/settle';
import { appUrl } from '@/lib/app-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * بازگشت از درگاه پرداخت.
 * موجودی کیف پول فقط پس از تأیید سمت سرور (verify) و با کلید یکتا افزایش می‌یابد،
 * بنابراین فراخوانی چندباره‌ی این مسیر شارژ تکراری ایجاد نمی‌کند.
 */
async function handle(req: NextRequest) {
  const url = new URL(req.url);
  const base = appUrl() || url.origin;

  const params: Record<string, string> = {};
  url.searchParams.forEach((value, key) => { params[key] = value; });

  if (req.method === 'POST') {
    try {
      const form = await req.formData();
      form.forEach((value, key) => { params[key] = String(value); });
    } catch {
      /* بدنه‌ی غیر فرم — نادیده گرفته می‌شود */
    }
  }

  const redirect = (status: 'success' | 'failed' | 'pending', message?: string) => {
    const target = new URL('/wallet', base);
    target.searchParams.set('payment', status);
    if (message) target.searchParams.set('message', message);
    return NextResponse.redirect(target, { status: 303 });
  };

  const paymentId = params.paymentId;
  if (!paymentId) return redirect('failed', 'شناسه‌ی پرداخت یافت نشد.');

  try {
    const outcome = await settlePayment(paymentId, params, { fromCallback: true });
    if (outcome.status === 'success') return redirect('success');
    return redirect(outcome.status, outcome.message);
  } catch (error) {
    console.error('[payment] callback error:', error);
    return redirect(
      'pending',
      'خطا در تأیید پرداخت. اگر مبلغی کسر شده، چند دقیقه‌ی دیگر خودکار بررسی می‌شود.',
    );
  }
}

export const GET = handle;
export const POST = handle;
