import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, Plus, List, PhoneCall } from 'lucide-react';
import { prisma } from '@/lib/db';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { dayKey, formatTime, toFaDigits } from '@/lib/datetime';
import { iso } from '@/lib/utils';
import {
  BookingCalendarClient,
  type CalendarBookingDto,
  type CalendarCourtDto,
} from './BookingCalendarClient';

export const metadata: Metadata = { title: 'تقویم رزروها' };
export const dynamic = 'force-dynamic';

export default async function AdminCalendarPage() {
  const now = new Date();
  // بارگذاری رزروهای بازه زمانی گسترده (از ۶۰ روز پیش تا ۱۸۰ روز آینده)
  const startWindow = new Date(now.getTime() - 60 * 86_400_000);
  const endWindow = new Date(now.getTime() + 180 * 86_400_000);

  const [courts, rawBookings] = await Promise.all([
    prisma.court.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        slotDurationMinutes: true,
        openingMinute: true,
        closingMinute: true,
      },
    }),
    prisma.booking.findMany({
      where: {
        startsAt: { gte: startWindow, lte: endWindow },
      },
      orderBy: { startsAt: 'asc' },
      include: {
        court: { select: { id: true, name: true, slug: true } },
        user: {
          select: {
            id: true,
            username: true,
            phone: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
      },
    }),
  ]);

  const courtsDto: CalendarCourtDto[] = courts.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    slotDurationMinutes: c.slotDurationMinutes,
    openingMinute: c.openingMinute,
    closingMinute: c.closingMinute,
  }));

  const bookingsDto: CalendarBookingDto[] = rawBookings.map((b) => {
    const customerName = b.user?.profile
      ? `${b.user.profile.firstName} ${b.user.profile.lastName}`.trim()
      : b.guestName || 'مهمان';

    const customerPhone = b.user?.phone || b.guestPhone || null;

    return {
      id: b.id,
      code: b.code,
      courtId: b.courtId,
      courtName: b.court.name,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      startHourMinute: formatTime(b.startsAt),
      endHourMinute: formatTime(b.endsAt),
      slotCount: b.slotCount,
      status: b.status as 'CONFIRMED' | 'CANCELLED' | 'COMPLETED',
      totalPrice: b.totalPrice.toString(),
      source: b.source,
      paymentMethod: b.paymentMethod,
      customerName,
      customerPhone,
      dayKey: dayKey(b.startsAt),
      notes: b.notes,
    };
  });

  return (
    <>
      <AdminHeader
        title="تقویم رزروها"
        subtitle={`نمای تقویم و خط زمانی زمین‌ها · ${iso(toFaDigits(bookingsDto.length))} رزرو در بازه فعال`}
        action={
          <div className="flex items-center gap-2">
            <Link href="/admin/bookings" className="btn-outline btn-sm gap-1.5">
              <List className="h-4 w-4" />
              <span>لیست رزروها</span>
            </Link>
            <Link href="/admin/bookings/new" className="btn-primary btn-sm gap-1.5">
              <PhoneCall className="h-4 w-4" />
              <span>رزرو تلفنی</span>
            </Link>
          </div>
        }
      />

      <BookingCalendarClient courts={courtsDto} bookings={bookingsDto} />
    </>
  );
}
