import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/rbac';
import { AppError, handleApiError, ok } from '@/lib/api';
import {
  MERCHANT_ID_RE,
  PAYMENT_SETTINGS_KEY,
  maskMerchantId,
  readStoredPaymentSettings,
} from '@/lib/payments/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  provider: z.enum(['zarinpal', 'mock']),
  /** خالی = کد قبلی حفظ شود */
  zarinpalMerchantId: z.string().trim().optional(),
  zarinpalSandbox: z.boolean().default(false),
});

/** تنظیم درگاه پرداخت از پنل مدیر */
export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const input = schema.parse(await req.json());

    if (
      input.provider === 'mock' &&
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_MOCK_PAYMENT !== 'true'
    ) {
      throw new AppError('درگاه آزمایشی روی سرور اصلی قابل فعال‌سازی نیست.');
    }

    const previous = await readStoredPaymentSettings();
    const typed = input.zarinpalMerchantId?.replace(/\s+/g, '') || '';
    if (typed && !MERCHANT_ID_RE.test(typed)) {
      throw new AppError(
        'کد مرچنت زرین‌پال باید ۳۶ کاراکتر به شکل xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx باشد.',
      );
    }
    const merchantId =
      typed || previous?.zarinpalMerchantId || process.env.ZARINPAL_MERCHANT_ID || null;

    if (input.provider === 'zarinpal' && !merchantId) {
      throw new AppError('برای فعال کردن زرین‌پال، کد مرچنت را وارد کنید.');
    }

    const value = {
      provider: input.provider,
      zarinpalMerchantId: merchantId,
      zarinpalSandbox: input.zarinpalSandbox,
    };

    await prisma.appSetting.upsert({
      where: { key: PAYMENT_SETTINGS_KEY },
      create: {
        key: PAYMENT_SETTINGS_KEY,
        value,
        description: 'درگاه پرداخت فعال و کد مرچنت',
        updatedBy: admin.id,
      },
      update: { value, updatedBy: admin.id },
    });

    /* کد مرچنت کامل در گزارش ممیزی ذخیره نمی‌شود */
    await prisma.auditLog.create({
      data: {
        userId: admin.id,
        action: 'ADMIN_UPDATE_PAYMENT_GATEWAY',
        entityType: 'AppSetting',
        entityId: PAYMENT_SETTINGS_KEY,
        after: { ...value, zarinpalMerchantId: maskMerchantId(merchantId) },
      },
    });

    return ok({ ...value, zarinpalMerchantId: maskMerchantId(merchantId) });
  } catch (error) {
    return handleApiError(error);
  }
}
