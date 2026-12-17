import 'server-only';
import { prisma } from '@/lib/db';

/**
 * تنظیمات درگاه پرداخت.
 *
 * مدیر باشگاه می‌تواند درگاه و کد مرچنت زرین‌پال را از پنل تنظیم کند تا برای
 * راه‌اندازی درگاه نیازی به دسترسی به سرور و ویرایش فایل .env نباشد. اگر در
 * پنل چیزی ذخیره نشده باشد، همان متغیرهای محیطی قبلی خوانده می‌شوند.
 */
export const PAYMENT_SETTINGS_KEY = 'payment.gateway';

export interface PaymentConfig {
  provider: string;
  zarinpalMerchantId: string | null;
  zarinpalSandbox: boolean;
  /** مقدار از کجا آمده — فقط برای نمایش در پنل */
  source: 'panel' | 'env';
}

interface StoredSettings {
  provider?: string;
  zarinpalMerchantId?: string | null;
  zarinpalSandbox?: boolean;
}

export const MERCHANT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function readStoredPaymentSettings(): Promise<StoredSettings | null> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: PAYMENT_SETTINGS_KEY } });
    if (!row || typeof row.value !== 'object' || row.value === null) return null;
    return row.value as StoredSettings;
  } catch (error) {
    console.error('[payments] خواندن تنظیمات درگاه ناموفق بود:', error);
    return null;
  }
}

export async function getPaymentConfig(): Promise<PaymentConfig> {
  const stored = await readStoredPaymentSettings();
  const envProvider = (process.env.PAYMENT_PROVIDER || 'mock').toLowerCase();

  if (stored?.provider) {
    return {
      provider: stored.provider.toLowerCase(),
      zarinpalMerchantId: stored.zarinpalMerchantId || process.env.ZARINPAL_MERCHANT_ID || null,
      zarinpalSandbox: stored.zarinpalSandbox ?? false,
      source: 'panel',
    };
  }

  return {
    provider: envProvider,
    zarinpalMerchantId: process.env.ZARINPAL_MERCHANT_ID || null,
    zarinpalSandbox: process.env.ZARINPAL_SANDBOX === 'true',
    source: 'env',
  };
}

/** نمایش کد مرچنت بدون افشای کامل آن */
export function maskMerchantId(id: string | null | undefined) {
  if (!id) return null;
  return `${id.slice(0, 4)}••••-••••-••••-••••${id.slice(-4)}`;
}
