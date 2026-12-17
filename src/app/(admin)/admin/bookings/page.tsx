import type { Metadata } from 'next';
import Link from 'next/link';
import { BookingStatus, type Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireStaffPage } from '@/lib/auth/rbac';
import { CalendarCheck, PhoneCall } from 'lucide-react';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { AdminBookingRow } from './AdminBookingRow';
import { BookingFilters } from './BookingFilters';
import { addDays, dayKey, parseDayKey, toFaDigits, zonedToUtc } from '@/lib/datetime';
import { formatToman, iso } from '@/lib/utils';
import { bookingCustomerName } from '@/lib/booking-customer';

export const metadata: Metadata = { title: 'مدیریت رزروها' };
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; courtId?: string; status?: string; scope?: string; page?: string }>;
}) {
  const [sp, viewer] = await Promise.all([searchParams, requireStaffPage()]);
  const isAdmin = viewer.role === 'ADMIN';
  const scope = sp.scope === 'upcoming' || sp.scope === 'past' ? sp.scope : 'all';
  const now = new Date();

  let dateFilter: { gte?: Date; lt?: Date } = {};
  if (sp.date) {
    const { gy, gm, gd } = parseDayKey(sp.date);
    const start = zonedToUtc(gy, gm, gd, 0);
    dateFilter = { gte: start, lt: addDays(start, 1) };
  } else if (scope === 'upcoming') {
    dateFilter = { gte: now };
  } else if (scope === 'past') {
    dateFilter = { lt: now };
  }

  const status = Object.values(BookingStatus).find((value) => value === sp.status);
  const where: Prisma.BookingWhereInput = {
    ...(Object.keys(dateFilter).length ? { startsAt: dateFilter } : {}),
    courtId: sp.courtId || undefined,
    status,
  };

  const [count, courts, totals] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.court.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, name: true } }),
    prisma.booking.aggregate({
      where: { ...where, status: { equals: status, not: BookingStatus.CANCELLED } },
      _sum: { totalPrice: true },
    }),
  ]);

  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const requestedPage = Number(sp.page);
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  const bookings = await prisma.booking.findMany({
    where,
    orderBy: [{ startsAt: sp.date || scope === 'upcoming' ? 'asc' : 'desc' }, { id: 'asc' }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      court: { select: { name: true } },
      user: { include: { profile: true } },
      createdBy: { select: { username: true, profile: { select: { firstName: true, lastName: true } } } },
      cancellation: true,
    },
  });

  return (
    <>
      <AdminHeader
        title="مدیریت رزروها"
        subtitle={`${iso(toFaDigits(count))} رزرو · ${iso(`مجموع ${formatToman(totals._sum.totalPrice ?? 0n)}`)}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Link href="/admin/calendar" className="btn-outline btn-sm">
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                تقویم رزروها
              </Link>
            )}
            <Link href="/admin/bookings/new" className="btn-primary btn-sm">
              <PhoneCall className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              رزرو تلفنی
            </Link>
          </div>
        }
      />

      <div className="space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <BookingFilters
          courts={courts}
          defaultDate={sp.date ?? ''}
          defaultCourtId={sp.courtId ?? ''}
          defaultStatus={sp.status ?? ''}
          defaultScope={scope}
          todayKey={dayKey(now)}
        />

        {bookings.length === 0 ? (
          <div className="card px-6 py-12 text-center">
            <p className="text-xs font-bold text-brand-300">رزروی با این فیلترها یافت نشد.</p>
          </div>
        ) : (
          <div className="card divide-y divide-brand-50 overflow-hidden">
            {bookings.map((b) => (
              <AdminBookingRow
                key={b.id}
                booking={{
                  id: b.id,
                  code: b.code,
                  startsAt: b.startsAt.toISOString(),
                  endsAt: b.endsAt.toISOString(),
                  slotCount: b.slotCount,
                  status: b.status,
                  totalPrice: b.totalPrice.toString(),
                  courtName: b.court.name,
                  userName: bookingCustomerName(b),
                  username: b.user?.username ?? null,
                  userId: b.userId,
                  guestPhone: b.guestPhone,
                  paymentMethod: b.paymentMethod,
                  cardAmount: b.cardAmount?.toString() ?? null,
                  cardReceipt: b.cardReceipt,
                  refundAmount: b.cancellation?.refundAmount.toString() ?? null,
                  createdBy:
                    b.createdBy && b.createdById !== b.userId
                      ? `${b.createdBy.profile?.firstName ?? ''} ${b.createdBy.profile?.lastName ?? ''}`.trim() || b.createdBy.username
                      : null,
                }}
                isAdmin={isAdmin}
              />
            ))}
          </div>
        )}

        {pageCount > 1 && (
          <nav aria-label="صفحه‌بندی لیست رزروها" className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-brand-500">
              صفحهٔ {toFaDigits(page)} از {toFaDigits(pageCount)}
            </p>
            <div className="flex items-center gap-2">
              {page > 1 && (
                <Link href={{ pathname: '/admin/bookings', query: { ...sp, page: page - 1 } }} className="btn-outline btn-sm">
                  صفحهٔ قبل
                </Link>
              )}
              {page < pageCount && (
                <Link href={{ pathname: '/admin/bookings', query: { ...sp, page: page + 1 } }} className="btn-outline btn-sm">
                  صفحهٔ بعد
                </Link>
              )}
            </div>
          </nav>
        )}

        {isAdmin && (
          <p className="text-center text-[11px] font-bold text-brand-300">
            <Link href="/admin/finance" className="hover:text-brand-600">
              مشاهده گزارش مالی کامل ←
            </Link>
          </p>
        )}
      </div>
    </>
  );
}
