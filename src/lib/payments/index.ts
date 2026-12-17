import 'server-only';
import { AppError } from '@/lib/api';
import type { PaymentGateway } from './types';
import { MockGateway } from './mock';
import { NextpayGateway } from './nextpay';
import { ZarinpalGateway } from './zarinpal';
import { ZibalGateway } from './zibal';
import { getPaymentConfig, type PaymentConfig } from './config';

const registry: Record<string, (cfg?: PaymentConfig) => PaymentGateway> = {
  mock: () => new MockGateway(),
  zarinpal: (cfg) =>
    new ZarinpalGateway(
      cfg ? { merchantId: cfg.zarinpalMerchantId, sandbox: cfg.zarinpalSandbox } : {},
    ),
  zibal: () => new ZibalGateway(),
  nextpay: () => new NextpayGateway(),
};

/**
 * درگاه فعال: اول تنظیمات پنل مدیر، بعد متغیر محیطی PAYMENT_PROVIDER.
 * `id` برای تأیید پرداختی است که قبلاً با درگاه مشخصی شروع شده.
 */
export async function getGateway(id?: string): Promise<PaymentGateway> {
  const cfg = await getPaymentConfig();
  const key = (id || cfg.provider || 'mock').toLowerCase();

  // درگاه آزمایشی هر پرداختی را «موفق» اعلام می‌کند؛
  // فعال بودن آن در تولید یعنی شارژ رایگان کیف پول.
  if (key === 'mock' && process.env.NODE_ENV === 'production' && process.env.ALLOW_MOCK_PAYMENT !== 'true') {
    console.error(
      '[payments] درگاه آزمایشی در محیط تولید مسدود شد. ' +
        'متغیر محیطی PAYMENT_PROVIDER را روی zarinpal، zibal یا nextpay تنظیم کنید.',
    );
    throw new AppError(
      'درگاه پرداخت باشگاه هنوز پیکربندی نشده است. لطفاً با مدیریت باشگاه تماس بگیرید.',
      503,
      'GATEWAY_NOT_CONFIGURED',
    );
  }

  const factory = registry[key];
  if (!factory) {
    console.error(`[payments] درگاه ناشناخته در پیکربندی: «${key}»`);
    throw new AppError(
      'درگاه پرداخت باشگاه به‌درستی پیکربندی نشده است. لطفاً با مدیریت باشگاه تماس بگیرید.',
      503,
      'GATEWAY_NOT_CONFIGURED',
    );
  }
  return factory(cfg);
}

/** شناسه‌ی درگاه فعال فعلی */
export async function activeGatewayId(): Promise<string> {
  return (await getPaymentConfig()).provider;
}

export function availableGateways(): { id: string; title: string }[] {
  return Object.values(registry).map((f) => {
    const g = f(undefined);
    return { id: g.id, title: g.title };
  });
}

export type { PaymentGateway } from './types';
