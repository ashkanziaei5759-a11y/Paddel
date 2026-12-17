import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePage } from '@/lib/auth/rbac';
import { prisma } from '@/lib/db';
import { TopBar } from '@/components/nav/TopBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { BookingFlow } from '@/components/booking/BookingFlow';
import { unreadCount } from '@/lib/notifications';
import { dayKey } from '@/lib/datetime';
import { getStarEconomy } from '@/lib/stars';

export const metadata: Metadata = { title: 'رزرو زمین' };
export const dynamic = 'force-dynamic';

export default async function BookingPage() {
  const user = await requirePage();

  const [courts, wallet, unread, profile, starEconomy] = await Promise.all([
    prisma.court.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.wallet.findUnique({
      where: { userId: user.id },
      select: { balance: true, maxNegativeBalance: true },
    }),
    unreadCount(user.id),
    prisma.profile.findUnique({
      where: { userId: user.id },
      select: { discountPercent: true, stars: true },
    }),
    getStarEconomy(),
  ]);

  const bookingsLink = (
    <Link href="/bookings" className="btn-outline btn-sm mb-3">
      رزروهای من
    </Link>
  );

  if (courts.length === 0) {
    return (
      <>
        <TopBar title="رزرو زمین" subtitle="انتخاب تاریخ و ساعت" unread={unread} />
        <div className="page-pad pt-2">
          {bookingsLink}
          <EmptyState
            icon="court"
            title="زمین فعالی وجود ندارد"
            description="در حال حاضر زمینی برای رزرو در دسترس نیست. لطفاً بعداً مراجعه کنید."
          />
        </div>
      </>
    );
  }

  const maxAdvanceDays = Math.max(...courts.map((c) => c.advanceBookingDays));

  return (
    <>
      <TopBar title="رزرو زمین" subtitle="تاریخ، زمین و ساعت را انتخاب کنید" unread={unread} />
      <div className="page-pad pt-2">
        {bookingsLink}
        <BookingFlow
          courts={courts.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            description: c.description,
            imageUrl: c.imageUrl,
            slotDurationMinutes: c.slotDurationMinutes,
            maxConsecutiveSlots: c.maxConsecutiveSlots,
            basePrice: c.basePrice.toString(),
          }))}
          todayKey={dayKey(new Date())}
          balance={(wallet?.balance ?? 0n).toString()}
          maxNegativeBalance={(wallet?.maxNegativeBalance ?? 0n).toString()}
          discountPercent={profile?.discountPercent ?? 0}
          stars={profile?.stars ?? 0}
          tomanPerStar={starEconomy.tomanPerStar}
          maxAdvanceDays={maxAdvanceDays}
        />
      </div>
    </>
  );
}
