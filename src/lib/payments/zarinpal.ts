import type {
  PaymentGateway,
  PaymentInitInput,
  PaymentInitResult,
  PaymentVerifyInput,
  PaymentVerifyResult,
} from './types';
import { GATEWAY_TIMEOUT_MS, gatewayPost } from './http';

/** درگاه زرین‌پال — REST API نسخه‌ی ۴ */
export interface ZarinpalOptions {
  merchantId?: string | null;
  sandbox?: boolean;
}

/** کد پاسخ‌های verify که معنی‌شان «پرداخت انجام نشده» است، نه «خطای موقت» */
export const ZARINPAL_NOT_PAID_CODES = new Set([-51, -54, -55]);

/** پیام فارسی خطاهای رایج زرین‌پال */
const ERROR_MESSAGES: Record<number, string> = {
  [-9]: 'اطلاعات ارسالی به درگاه نامعتبر است.',
  [-10]: 'آی‌پی سرور یا کد مرچنت در زرین‌پال تأیید نشده است.',
  [-11]: 'درگاه زرین‌پال فعال نیست.',
  [-12]: 'تلاش‌های زیاد در زمان کوتاه؛ کمی بعد دوباره تلاش کنید.',
  [-15]: 'درگاه زرین‌پال به حالت تعلیق درآمده است.',
  [-16]: 'سطح تأیید پذیرنده در زرین‌پال پایین‌تر از سطح نقره‌ای است.',
  [-50]: 'مبلغ پرداخت‌شده با مبلغ تراکنش یکسان نیست.',
  [-51]: 'پرداخت انجام نشد.',
  [-52]: 'خطای غیرمنتظره در زرین‌پال؛ با پشتیبانی تماس بگیرید.',
  [-53]: 'این پرداخت متعلق به این پذیرنده نیست.',
  [-54]: 'شناسه‌ی پرداخت (Authority) نامعتبر است.',
  [-55]: 'تراکنش در زرین‌پال یافت نشد.',
};

type ZpErrors = { code?: number; message?: string } | unknown[] | undefined;

function errorCode(errors: ZpErrors): number | undefined {
  return errors && !Array.isArray(errors) ? errors.code : undefined;
}

function errorText(errors: ZpErrors, fallback: string, data?: { message?: string }) {
  const code = errorCode(errors);
  if (code !== undefined && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  const msg = errors && !Array.isArray(errors) ? errors.message : undefined;
  return msg || data?.message || fallback;
}

export class ZarinpalGateway implements PaymentGateway {
  readonly id = 'zarinpal';
  readonly title = 'زرین‌پال';

  constructor(private readonly options: ZarinpalOptions = {}) {}

  private get merchantId() {
    const id = this.options.merchantId ?? process.env.ZARINPAL_MERCHANT_ID;
    if (!id) throw new Error('کد مرچنت زرین‌پال تنظیم نشده است (پنل مدیر ← تنظیمات).');
    return id;
  }

  private get sandbox() {
    return this.options.sandbox ?? process.env.ZARINPAL_SANDBOX === 'true';
  }

  private get apiBase() {
    /* فقط برای تست خودکار با شبیه‌ساز محلی؛ در تولید تنظیم نکنید */
    const override = process.env.ZARINPAL_API_BASE;
    if (override && process.env.NODE_ENV !== 'production') return override.replace(/\/$/, '');
    return this.sandbox ? 'https://sandbox.zarinpal.com' : 'https://payment.zarinpal.com';
  }

  async init(input: PaymentInitInput): Promise<PaymentInitResult> {
    const json = await gatewayPost<{
      data?: { code?: number; authority?: string; message?: string };
      errors?: ZpErrors;
    }>(`${this.apiBase}/pg/v4/payment/request.json`, {
      gateway: 'zarinpal',
      timeoutMs: GATEWAY_TIMEOUT_MS.init,
      body: {
        merchant_id: this.merchantId,
        amount: Number(input.amount),
        currency: 'IRR',
        description: input.description,
        callback_url: input.callbackUrl,
        metadata: { mobile: input.mobile ?? undefined, order_id: input.orderId },
      },
    });

    const authority = json.data?.authority;
    if (json.data?.code !== 100 || !authority) {
      throw new Error(errorText(json.errors, 'خطا در ایجاد تراکنش زرین‌پال', json.data));
    }

    return {
      providerRef: authority,
      redirectUrl: `${this.apiBase}/pg/StartPay/${authority}`,
      raw: json,
    };
  }

  async verify(input: PaymentVerifyInput): Promise<PaymentVerifyResult> {
    if (input.callbackParams.Status && input.callbackParams.Status !== 'OK') {
      return { success: false, failureCode: 'CANCELLED', failureMessage: 'پرداخت توسط کاربر لغو شد.' };
    }

    const json = await gatewayPost<{
      data?: { code?: number; ref_id?: number; card_pan?: string; message?: string };
      errors?: ZpErrors;
    }>(`${this.apiBase}/pg/v4/payment/verify.json`, {
      gateway: 'zarinpal',
      timeoutMs: GATEWAY_TIMEOUT_MS.verify,
      retries: 1,
      body: {
        merchant_id: this.merchantId,
        amount: Number(input.amount),
        authority: input.providerRef,
      },
    });

    // ۱۰۰ = موفق، ۱۰۱ = قبلاً تأیید شده
    if (json.data?.code === 100 || json.data?.code === 101) {
      return {
        success: true,
        verifyRef: String(json.data.ref_id ?? ''),
        cardPan: json.data.card_pan,
        raw: json,
      };
    }

    const code = errorCode(json.errors) ?? json.data?.code;
    return {
      success: false,
      failureCode: String(code ?? 'UNKNOWN'),
      failureMessage: errorText(json.errors, 'تأیید پرداخت ناموفق بود.', json.data),
      definitive: code !== undefined && ZARINPAL_NOT_PAID_CODES.has(code),
      raw: json,
    };
  }

  extractRef(params: Record<string, string>) {
    return params.Authority || params.authority || null;
  }
}
