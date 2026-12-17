import 'server-only';
import type { Prisma, StarTxType } from '@prisma/client';
import { prisma } from './db';
import { AppError } from './api';
import { mutateWallet } from './wallet';

export const STAR_ECONOMY_KEY = 'star-economy';

export interface StarEconomy {
  /** ارزش نقدی هر ستاره به تومان (مثلاً ۱۰٬۰۰۰ تومان) */
  tomanPerStar: number;
  /** تعداد ستاره اهدایی به ازای هر سانس رزرو شده */
  starsPerBookingSlot: number;
  /** حداکثر ستاره قابل تبدیل در یک عملیات */
  maxConvertPerOperation: number;
}

export const DEFAULT_STAR_ECONOMY: StarEconomy = {
  tomanPerStar: 10_000,
  starsPerBookingSlot: 1,
  maxConvertPerOperation: 10_000,
};

export async function getStarEconomy(): Promise<StarEconomy> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: STAR_ECONOMY_KEY } });
    if (row?.value && typeof row.value === 'object' && !Array.isArray(row.value)) {
      const v = row.value as Record<string, unknown>;
      const num = (raw: unknown, fallback: number, min = 1, max = 1_000_000_000) => {
        const n = Number(raw);
        return Number.isFinite(n) && n >= min && n <= max ? Math.floor(n) : fallback;
      };
      return {
        tomanPerStar: num(v.tomanPerStar, DEFAULT_STAR_ECONOMY.tomanPerStar),
        starsPerBookingSlot: num(v.starsPerBookingSlot, DEFAULT_STAR_ECONOMY.starsPerBookingSlot),
        maxConvertPerOperation: num(v.maxConvertPerOperation, DEFAULT_STAR_ECONOMY.maxConvertPerOperation),
      };
    }
  } catch {
    /* fallback to default */
  }
  return DEFAULT_STAR_ECONOMY;
}

export interface StarMutation {
  userId: string;
  /** مثبت = دریافت ستاره، منفی = کسر ستاره */
  amount: number;
  type: StarTxType;
  description?: string;
  referenceKey?: string;
  performedById?: string;
  allowNegative?: boolean;
}

/**
 * تغییر اتمیک موجودی ستاره کاربر.
 * ردیف پروفایل کاربر با SELECT ... FOR UPDATE قفل می‌شود تا امکان Race Condition نباشد.
 */
export async function mutateStars(
  tx: Prisma.TransactionClient,
  input: StarMutation,
): Promise<{ stars: number; transactionId: string }> {
  if (input.amount === 0) throw new AppError('مقدار ستاره نمی‌تواند صفر باشد.');

  if (input.referenceKey) {
    const existing = await tx.starTransaction.findUnique({
      where: { referenceKey: input.referenceKey },
    });
    if (existing) return { stars: existing.balanceAfter, transactionId: existing.id };
  }

  const locked = await tx.$queryRaw<{ id: string; stars: number }[]>`
    SELECT id, stars FROM "profiles" WHERE "userId" = ${input.userId} FOR UPDATE
  `;
  if (locked.length === 0) throw new AppError('پروفایل کاربر یافت نشد.', 404);

  const profileId = locked[0].id;
  const balanceBefore = Number(locked[0].stars || 0);
  const balanceAfter = balanceBefore + input.amount;

  if (balanceAfter < 0 && !input.allowNegative) {
    throw new AppError('موجودی ستاره شما کافی نیست.', 400, 'INSUFFICIENT_STARS');
  }

  await tx.profile.update({
    where: { id: profileId },
    data: { stars: balanceAfter },
  });

  const record = await tx.starTransaction.create({
    data: {
      userId: input.userId,
      type: input.type,
      amount: input.amount,
      balanceBefore,
      balanceAfter,
      description: input.description,
      referenceKey: input.referenceKey,
      performedById: input.performedById,
    },
  });

  return { stars: balanceAfter, transactionId: record.id };
}

export async function mutateStarsStandalone(input: StarMutation) {
  return prisma.$transaction((tx) => mutateStars(tx, input), { timeout: 15_000 });
}

/**
 * تبدیل ستاره به موجودی ریالی/تومانی کیف پول.
 * هم کسر ستاره و هم واریز وجه درون یک تراکنش اتمیک انجام می‌شود.
 */
export async function convertStarsToWallet(input: {
  userId: string;
  stars: number;
  reason?: string;
  actorId?: string;
}) {
  const economy = await getStarEconomy();

  if (!Number.isInteger(input.stars) || input.stars <= 0) {
    throw new AppError('تعداد ستاره باید عددی صحیح و مثبت باشد.', 400);
  }
  if (input.stars > economy.maxConvertPerOperation) {
    throw new AppError(
      `در هر عملیات حداکثر ${economy.maxConvertPerOperation} ستاره قابل تبدیل است.`,
      400,
    );
  }

  const toman = BigInt(input.stars) * BigInt(economy.tomanPerStar);
  const rial = toman * 10n;
  const key = `stars-convert:${input.userId}:${Date.now()}`;

  return prisma.$transaction(
    async (tx) => {
      const starRes = await mutateStars(tx, {
        userId: input.userId,
        amount: -input.stars,
        type: 'CONVERT_TO_WALLET',
        description: input.reason ?? `تبدیل ${input.stars} ستاره به موجودی کیف پول`,
        referenceKey: key,
        performedById: input.actorId,
      });

      const wallet = await mutateWallet(tx, {
        userId: input.userId,
        amount: rial,
        type: 'ADMIN_CREDIT',
        description: `تبدیل ${input.stars} ستاره به موجودی`,
        referenceKey: key,
        metadata: { convertedStars: input.stars, tomanPerStar: economy.tomanPerStar },
        performedBy: input.actorId,
      });

      return {
        convertedStars: input.stars,
        remainingStars: starRes.stars,
        tomanAdded: toman.toString(),
        walletBalance: wallet.balance.toString(),
      };
    },
    { timeout: 15_000 },
  );
}
