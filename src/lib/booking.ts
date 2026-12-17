import 'server-only';
import type { Court, CourtPricingRule, Prisma } from '@prisma/client';
import { prisma } from './db';
import { AppError } from './api';
import { mutateWallet } from './wallet';
import { mutatePoints } from './points';
import { getStarEconomy, mutateStars } from './stars';
import {
  assertVoucherHourAllowed,
  getPointEconomy,
  lockVoucherForUse,
  rialToPoints,
  voucherDiscount,
} from './point-economy';
import { priceForSlot, type SlotPrice } from './pricing';
import { addDays, dayKey, parseDayKey, startOfLocalDay, toFaDigits, zonedToUtc } from './datetime';
import { generateBookingCode } from './utils';
import { notify } from './notifications';
import { formatDateTime } from './datetime';
import { formatToman } from './utils';

export interface AvailabilitySlot {
  startsAt: string;
  endsAt: string;
  startMinute: number;
  price: string;
  ruleName: string | null;
  available: boolean;
  /** دلیل غیرقابل انتخاب بودن */
  reason: 'BOOKED' | 'PAST' | 'BLACKOUT' | 'LEAD_TIME' | null;
  isMine: boolean;
}

export interface CourtAvailability {
  court: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    slotDurationMinutes: number;
    maxConsecutiveSlots: number;
    basePrice: string;
  };
  slots: AvailabilitySlot[];
}

/** فهرست زمان شروع سانس‌های یک روز بر اساس ساعات کاری زمین */
export function slotStartsForDay(court: Court, dayKeyStr: string): Date[] {
  const { gy, gm, gd } = parseDayKey(dayKeyStr);
  const starts: Date[] = [];
  const duration = court.slotDurationMinutes;

  /* ۲۳:۵۹ که قبلاً به‌جای «نیمه‌شب» ذخیره شده، همان ۲۴:۰۰ است */
  const closing = court.closingMinute === 23 * 60 + 59 ? 24 * 60 : court.closingMinute;
  for (let m = court.openingMinute; m + duration <= closing; m += duration) {
    starts.push(zonedToUtc(gy, gm, gd, m));
  }
  return starts;
}

/** وضعیت سانس‌های یک زمین در یک روز */
export async function getCourtAvailability(
  court: Court & { pricingRules: CourtPricingRule[] },
  dayKeyStr: string,
  viewerId?: string,
): Promise<CourtAvailability> {
  const starts = slotStartsForDay(court, dayKeyStr);
  if (starts.length === 0) {
    return { court: courtSummary(court), slots: [] };
  }

  const dayStart = starts[0];
  const dayEnd = new Date(
    starts[starts.length - 1].getTime() + court.slotDurationMinutes * 60_000,
  );

  const [taken, blackouts] = await Promise.all([
    prisma.bookingSlot.findMany({
      where: {
        courtId: court.id,
        startsAt: { gte: dayStart, lt: dayEnd },
        booking: { status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] } },
      },
      select: { startsAt: true, booking: { select: { userId: true } } },
    }),
    prisma.courtBlackout.findMany({
      where: { courtId: court.id, startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } },
      select: { startsAt: true, endsAt: true },
    }),
  ]);

  /* مقدار null یعنی رزرو مشتری متفرقه — سانس همچنان گرفته شده است */
  const takenMap = new Map(taken.map((t) => [t.startsAt.getTime(), t.booking.userId]));
  const now = Date.now();
  const leadMs = court.minLeadTimeMinutes * 60_000;

  const slots: AvailabilitySlot[] = starts.map((startsAt) => {
    const endsAt = new Date(startsAt.getTime() + court.slotDurationMinutes * 60_000);
    const { price, ruleName } = priceForSlot(court, court.pricingRules, startsAt);
    const isTaken = takenMap.has(startsAt.getTime());
    const ownerId = takenMap.get(startsAt.getTime()) ?? null;

    let reason: AvailabilitySlot['reason'] = null;
    if (isTaken) reason = 'BOOKED';
    else if (startsAt.getTime() <= now) reason = 'PAST';
    else if (startsAt.getTime() - now < leadMs) reason = 'LEAD_TIME';
    else if (blackouts.some((b) => b.startsAt < endsAt && b.endsAt > startsAt)) reason = 'BLACKOUT';

    return {
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      startMinute:
        Math.round((startsAt.getTime() - startOfLocalDay(startsAt).getTime()) / 60_000) % 1440,
      price: price.toString(),
      ruleName,
      available: reason === null,
      reason,
      isMine: Boolean(viewerId && ownerId === viewerId),
    };
  });

  return { court: courtSummary(court), slots };
}

function courtSummary(court: Court) {
  return {
    id: court.id,
    name: court.name,
    slug: court.slug,
    description: court.description,
    imageUrl: court.imageUrl,
    slotDurationMinutes: court.slotDurationMinutes,
    maxConsecutiveSlots: court.maxConsecutiveSlots,
    basePrice: court.basePrice.toString(),
  };
}

export interface CreateBookingInput {
  /** خالی فقط برای رزرو تلفنیِ مشتری متفرقه (بدون حساب) — آن‌وقت guest لازم است */
  userId?: string | null;
  /** مشتری متفرقه که ثبت‌نام نکرده؛ فقط در رزرو تلفنی */
  guest?: { name: string; phone?: string };
  /** پرداخت کارت به کارت در رزرو تلفنی: از کیف پول کم نمی‌شود */
  cardToCard?: { amount: bigint; receipt?: string };
  courtId: string;
  /** زمان شروع سانس‌های انتخاب‌شده — باید پشت‌سرهم باشند */
  slotStarts: Date[];
  source?: 'PLAYER' | 'ADMIN' | 'TOURNAMENT';
  notes?: string;
  performedBy?: string;
  /** رزرو ادمین بدون کسر از کیف پول */
  skipPayment?: boolean;
  /** ادمینی که رزرو را ثبت کرد (رزرو تلفنی) */
  createdById?: string;
  /** بدون اعلان — رزروی که مدیر برای خود باشگاه می‌گیرد */
  silent?: boolean;
  /** کد بن رزروی که با امتیاز خریده شده و روی این رزرو خرج می‌شود */
  voucherCode?: string;
  /** باقی‌مانده‌ی هزینه به‌جای کیف پول، با امتیاز پرداخت شود */
  payWithPoints?: boolean;
  /** پرداخت هزینه رزرو با ستاره */
  payWithStars?: boolean;
}

/**
 * ثبت رزرو به‌صورت اتمیک:
 *   ۱) اعتبارسنجی سانس‌ها (پیوستگی، ساعات کاری، مهلت، بازه‌های مسدود)
 *   ۲) قیمت‌گذاری سمت سرور — قیمت ارسالی کلاینت هرگز پذیرفته نمی‌شود
 *   ۳) کسر از کیف پول با قفل ردیف
 *   ۴) درج BookingSlot با کلید یکتای [courtId, startsAt]
 *
 * اگر دو کاربر هم‌زمان یک سانس را بگیرند، محدودیت یکتای پایگاه داده
 * دومی را رد می‌کند و کل تراکنش (از جمله کسر وجه) بازگردانی می‌شود.
 */
export async function createBooking(input: CreateBookingInput) {
  if (input.slotStarts.length === 0) {
    throw new AppError('حداقل یک سانس باید انتخاب شود.');
  }
  if (!input.userId && !input.guest?.name.trim()) {
    throw new AppError('نام مشتری را وارد کنید.', 400);
  }
  if (input.cardToCard && input.skipPayment) {
    throw new AppError('رزرو رایگان نمی‌تواند کارت به کارت هم باشد.', 400);
  }

  const court = await prisma.court.findUnique({
    where: { id: input.courtId },
    include: { pricingRules: { where: { isActive: true } } },
  });

  if (!court) throw new AppError('زمین موردنظر یافت نشد.', 404);
  if (!court.isActive) throw new AppError('این زمین در حال حاضر غیرفعال است.');

  const starts = [...input.slotStarts].sort((a, b) => a.getTime() - b.getTime());
  const durationMs = court.slotDurationMinutes * 60_000;

  if (starts.length > court.maxConsecutiveSlots && input.source !== 'ADMIN') {
    throw new AppError(
      `حداکثر ${toFaDigits(court.maxConsecutiveSlots)} سانس پشت‌سرهم قابل رزرو است.`,
    );
  }

  // پیوستگی سانس‌ها
  for (let i = 1; i < starts.length; i += 1) {
    if (starts[i].getTime() - starts[i - 1].getTime() !== durationMs) {
      throw new AppError('سانس‌های انتخاب‌شده باید پشت‌سرهم باشند.');
    }
  }

  const now = Date.now();
  const validStarts = new Set(
    slotStartsForDay(court, dayKey(starts[0])).map((d) => d.getTime()),
  );

  for (const start of starts) {
    if (!validStarts.has(start.getTime())) {
      /* ممکن است سانس‌ها به روز بعد سرریز کرده باشند، یا سانسِ بعد از نیمه‌شب
         جزو ساعات کاریِ روز قبل باشد (زمینی که تا بامداد باز است) */
      const fits = [dayKey(start), dayKey(addDays(start, -1))].some((k) =>
        slotStartsForDay(court, k).some((d) => d.getTime() === start.getTime()),
      );
      if (!fits) {
        throw new AppError('سانس انتخاب‌شده با ساعات کاری زمین هم‌خوانی ندارد.');
      }
    }
    if (input.source !== 'ADMIN') {
      if (start.getTime() <= now) throw new AppError('امکان رزرو سانس گذشته وجود ندارد.');
      if (start.getTime() - now < court.minLeadTimeMinutes * 60_000) {
        throw new AppError('فاصله تا شروع این سانس برای رزرو کافی نیست.');
      }
      const maxDate = addDays(new Date(now), court.advanceBookingDays).getTime();
      if (start.getTime() > maxDate) {
        throw new AppError(
          `رزرو حداکثر تا ${toFaDigits(court.advanceBookingDays)} روز آینده ممکن است.`,
        );
      }
    }
  }

  const endsAt = new Date(starts[starts.length - 1].getTime() + durationMs);

  const blackout = await prisma.courtBlackout.findFirst({
    where: { courtId: court.id, startsAt: { lt: endsAt }, endsAt: { gt: starts[0] } },
  });
  if (blackout && input.source === 'PLAYER') {
    throw new AppError('این بازه توسط باشگاه مسدود شده است.');
  }

  // قیمت‌گذاری سمت سرور
  const priced: SlotPrice[] = starts.map((startsAt) => {
    const { price, ruleName } = priceForSlot(court, court.pricingRules, startsAt);
    return { startsAt, endsAt: new Date(startsAt.getTime() + durationMs), price, ruleName };
  });
  const totalPrice = priced.reduce((sum, s) => sum + s.price, 0n);

  /* تنظیمات امتیاز پیش از تراکنش خوانده می‌شود، نه داخل آن. getPointEconomy
     از اتصال‌های عمومی استفاده می‌کند؛ وقتی ۵۰ نفر هم‌زمان یک سانس را می‌زدند،
     همه‌ی اتصال‌ها دستِ تراکنش‌هایی بود که پشت قفلِ تراکنشِ برنده منتظر بودند و
     برنده برای همین خواندن اتصالی پیدا نمی‌کرد — قفلِ متقابل تا پایان مهلت. */
  const economy = await getPointEconomy();

  const booking = await prisma.$transaction(
    async (tx) => {
      const created = await tx.booking.create({
        data: {
          code: generateBookingCode(),
          userId: input.userId ?? null,
          guestName: input.userId ? null : input.guest?.name,
          guestPhone: input.userId ? null : input.guest?.phone || null,
          paymentMethod: input.skipPayment
            ? 'FREE'
            : input.cardToCard
              ? 'CARD_TO_CARD'
              : input.payWithStars
                ? 'STARS'
                : input.payWithPoints
                  ? 'POINTS'
                  : 'WALLET',
          cardAmount: input.cardToCard?.amount ?? null,
          cardReceipt: input.cardToCard?.receipt ?? null,
          courtId: court.id,
          startsAt: starts[0],
          endsAt,
          slotCount: starts.length,
          status: 'CONFIRMED',
          source: input.source ?? 'PLAYER',
          createdById: input.createdById,
          /* در کارت به کارت، مبلغی که واقعاً واریز شده درآمد رزرو است */
          totalPrice: input.skipPayment ? 0n : input.cardToCard ? input.cardToCard.amount : totalPrice,
          notes: input.notes,
          priceBreakdown: priced.map((p) => ({
            startsAt: p.startsAt.toISOString(),
            endsAt: p.endsAt.toISOString(),
            price: p.price.toString(),
            ruleName: p.ruleName,
          })) as Prisma.InputJsonValue,
        },
      });

      // درج سانس‌ها — کلید یکتا مانع رزرو هم‌زمان می‌شود
      try {
        await tx.bookingSlot.createMany({
          data: priced.map((p) => ({
            bookingId: created.id,
            courtId: court.id,
            startsAt: p.startsAt,
            endsAt: p.endsAt,
            price: p.price,
          })),
        });
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          (error as { code?: string }).code === 'P2002'
        ) {
          throw new AppError(
            'متأسفانه این سانس همین لحظه توسط کاربر دیگری رزرو شد. لطفاً ساعت دیگری انتخاب کنید.',
            409,
            'SLOT_TAKEN',
          );
        }
        throw error;
      }

      /* ---- تسویه ----
         ترتیب مهم است: اول بن تخفیف را کم می‌کنیم، بعد باقی‌مانده را از
         امتیاز یا کیف پول برمی‌داریم. هر سه در همین تراکنش‌اند، پس حالتی
         که بن سوخته ولی پول کم نشده (یا برعکس) پیش نمی‌آید. */
      /* کارت به کارت بیرون از سامانه تسویه شده است؛ اینجا فقط ثبت می‌شود. */
      if (input.cardToCard) {
        /* طبق تنظیمات مدیریت: برای رزرو زمین امتیازی ثبت نمی‌شود */
        return tx.booking.findUniqueOrThrow({ where: { id: created.id } });
      }

      let payable = input.skipPayment ? 0n : totalPrice;
      /* بعد از این نقطه پرداخت از کیف پول/امتیاز است و حساب کاربری لازم دارد */
      const payerId = input.userId;
      if (payable > 0n && !payerId) {
        throw new AppError('مشتری متفرقه کیف پول ندارد؛ کارت به کارت یا رایگان را انتخاب کنید.', 400);
      }

      if (!input.skipPayment && input.voucherCode && payable > 0n && payerId) {
        const voucher = await lockVoucherForUse(tx, {
          code: input.voucherCode,
          userId: payerId,
          for: 'BOOKING',
        });
        assertVoucherHourAllowed(
          voucher,
          priced.map((p) => p.startsAt),
          economy.voucherLatestHour,
        );
        const discount = voucherDiscount(voucher, payable);

        await tx.bookingVoucher.update({
          where: { id: voucher.id },
          data: { status: 'USED', usedAt: new Date(), bookingId: created.id },
        });

        payable -= discount;

        await tx.booking.update({
          where: { id: created.id },
          data: { totalPrice: payable },
        });
      }

      /* ---- درصد تخفیف اختصاصی کاربر ---- */
      if (!input.skipPayment && payable > 0n && payerId) {
        const userProfile = await tx.profile.findUnique({
          where: { userId: payerId },
          select: { discountPercent: true },
        });
        if (userProfile?.discountPercent && userProfile.discountPercent > 0) {
          const discountRial = (payable * BigInt(userProfile.discountPercent)) / 100n;
          payable = payable > discountRial ? payable - discountRial : 0n;
          await tx.booking.update({
            where: { id: created.id },
            data: { totalPrice: payable },
          });
        }
      }

      if (payable > 0n && payerId) {
        if (input.payWithStars) {
          const starEconomy = await getStarEconomy();
          const starsNeeded = Math.ceil(Number(payable / 10n) / starEconomy.tomanPerStar);
          await mutateStars(tx, {
            userId: payerId,
            amount: -starsNeeded,
            type: 'BOOKING_PAYMENT',
            description: `پرداخت هزینه رزرو ${court.name} با ستاره (${starsNeeded} ستاره)`,
            referenceKey: `booking:${created.id}:stars`,
            performedById: input.performedBy,
          });
          /* هزینه از ستاره پرداخت شد، مبلغ ریالی صفر می‌شود */
          await tx.booking.update({
            where: { id: created.id },
            data: { totalPrice: 0n, paymentMethod: 'STARS' },
          });
          payable = 0n;
        } else if (input.payWithPoints) {
          const cost = rialToPoints(payable, economy.rialPerPoint);
          await mutatePoints(tx, {
            userId: payerId,
            amount: -cost,
            type: 'BOOKING_PAYMENT',
            description: `پرداخت رزرو ${court.name} با امتیاز`,
            referenceKey: `booking:${created.id}:points`,
            performedById: input.performedBy,
            metadata: { bookingId: created.id, rial: payable.toString() },
          });
          /* هزینه از امتیاز رفت، پس مبلغ ریالیِ رزرو صفر است */
          await tx.booking.update({ where: { id: created.id }, data: { totalPrice: 0n } });
        } else {
          await mutateWallet(tx, {
            userId: payerId,
            amount: -payable,
            type: 'BOOKING_PAYMENT',
            description: `پرداخت رزرو ${court.name}`,
            referenceKey: `booking:${created.id}:payment`,
            bookingId: created.id,
            performedBy: input.performedBy,
          });
        }
      }

      /* ---- پاداش ستاره رزرو زمین ----
         به ازای هر سانس رزرو شده ستاره به بازیکن تعلق می‌گیرد */
      if (payerId && !input.payWithStars && !input.skipPayment) {
        const starEconomy = await getStarEconomy();
        const starsEarned = starts.length * starEconomy.starsPerBookingSlot;
        if (starsEarned > 0) {
          await mutateStars(tx, {
            userId: payerId,
            amount: starsEarned,
            type: 'BOOKING_REWARD',
            description: `پاداش ${starsEarned} ستاره بابت رزرو ${court.name}`,
            referenceKey: `booking:${created.id}:stars-reward`,
          });
        }
      }

      return tx.booking.findUniqueOrThrow({ where: { id: created.id } });
    },
    { isolationLevel: 'ReadCommitted', timeout: 20_000 },
  );

  /* مشتری متفرقه حسابی ندارد که اعلان بگیرد */
  if (input.silent || !input.userId) return booking;

  const byDesk = input.createdById && input.createdById !== input.userId;
  await notify({
    userId: input.userId,
    type: 'BOOKING_CONFIRMED',
    title: byDesk ? 'پذیرش باشگاه برایتان زمین رزرو کرد 🎾' : 'رزرو شما ثبت شد 🎾',
    body:
      `${court.name} — ${formatDateTime(booking.startsAt)} · ` +
      (booking.paymentMethod === 'CARD_TO_CARD'
        ? `${formatToman(booking.totalPrice)} به‌صورت کارت به کارت پرداخت شد`
        : booking.totalPrice > 0n
          ? `${formatToman(booking.totalPrice)}${byDesk ? ' از کیف پول شما کسر شد' : ''}`
          : 'رایگان'),
    actionUrl: `/bookings/${booking.id}`,
    data: { bookingId: booking.id, code: booking.code },
  });

  return booking;
}
