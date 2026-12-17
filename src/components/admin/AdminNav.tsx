'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ArrowLeftRight, BellRing, PhoneCall, ShieldCheck, CalendarCheck, CalendarDays, ChartColumn, ImagePlay, Images, LandPlot, LayoutDashboard, Newspaper, Palette, Settings, ShoppingBag, TrendingUp, Trophy, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; Icon: LucideIcon; exact?: boolean };

const ITEMS: NavItem[] = [
  { href: '/admin', label: 'داشبورد', Icon: LayoutDashboard, exact: true },
  { href: '/admin/calendar', label: 'تقویم رزروها', Icon: CalendarCheck },
  { href: '/admin/bookings', label: 'لیست رزروها', Icon: CalendarDays, exact: true },
  { href: '/admin/bookings/new', label: 'رزرو تلفنی', Icon: PhoneCall },
  { href: '/admin/users', label: 'کاربران', Icon: Users },
  { href: '/admin/staff', label: 'ادمین‌ها', Icon: ShieldCheck },
  { href: '/admin/courts', label: 'زمین‌ها', Icon: LandPlot },
  { href: '/admin/tournaments', label: 'تورنومنت‌ها', Icon: Trophy },
  { href: '/admin/store', label: 'فروشگاه', Icon: ShoppingBag },
  { href: '/admin/banners', label: 'بنرها', Icon: ImagePlay },
  { href: '/admin/news', label: 'اخبار', Icon: Newspaper },
  { href: '/admin/media', label: 'تصاویر', Icon: Images },
  { href: '/admin/branding', label: 'ظاهر اپ', Icon: Palette },
  { href: '/admin/analytics', label: 'نمودارها', Icon: ChartColumn },
  { href: '/admin/notifications', label: 'اعلان‌ها', Icon: BellRing },
  { href: '/admin/finance', label: 'مالی', Icon: TrendingUp },
  { href: '/admin/settings', label: 'تنظیمات', Icon: Settings },
];

/** ادمین پذیرش فقط رزرو تلفنی و فهرست رزروها را می‌بیند */
const STAFF_ITEMS = ITEMS.filter((i) => i.href.startsWith('/admin/bookings'));

export function AdminNav({
  fullName,
  username,
  logoUrl,
  role,
}: {
  fullName: string;
  username: string;
  logoUrl: string;
  role: 'ADMIN' | 'STAFF';
}) {
  const pathname = usePathname();
  const items = role === 'ADMIN' ? ITEMS : STAFF_ITEMS;
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  /* اگر صفحه‌ی فعلی پایین منو باشد (مثلاً تنظیمات روی لپ‌تاپ کم‌ارتفاع)، گزینه‌اش دیده شود */
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [pathname]);

  return (
    <>
      {/* ---- کناره‌ی دسکتاپ ---- */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-brand-gradient p-5 lg:flex">
        <div className="relative mb-6 flex shrink-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="" width={44} height={44} className="h-11 w-11 rounded-2xl object-cover" />
          <div>
            <p className="text-sm font-black text-white">{role === 'ADMIN' ? 'پنل مدیریت' : 'پیشخوان پذیرش'}</p>
            <p className="text-[10px] font-bold tracking-widest text-sky-light/60">PERSIAN PADEL</p>
          </div>
        </div>

        {/* min-h-0 + overflow: روی لپ‌تاپ‌های کم‌ارتفاع منو داخل خودش اسکرول می‌خورد */}
        <nav ref={navRef} className="admin-nav-scroll -mx-2 min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item) ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold transition-all duration-200',
                isActive(item)
                  ? 'bg-white/15 text-white shadow-inset'
                  : 'text-sky-light/70 hover:bg-white/10 hover:text-white',
              )}
            >
              <item.Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-4 shrink-0 space-y-2 border-t border-white/10 pt-4">
          <div className="px-2">
            <p className="truncate text-xs font-extrabold text-white">{fullName}</p>
            <p className="num truncate text-[10px] font-bold text-sky-light/60" dir="ltr">
              @{username}
            </p>
          </div>
          <Link
            href="/home"
            className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[11px] font-bold text-sky-light/70 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeftRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            بازگشت به اپلیکیشن
          </Link>
        </div>
      </aside>

      {/* ---- نوار موبایل ---- */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-brand-100/80 bg-card/90 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: 'var(--safe-bottom)' }}
      >
        <div className="no-scrollbar flex items-stretch overflow-x-auto px-1">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex min-w-[68px] flex-1 flex-col items-center gap-1 py-2.5 transition-colors',
                isActive(item) ? 'text-brand-700' : 'text-brand-400',
              )}
            >
              <item.Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              <span className="whitespace-nowrap text-[9px] font-bold">{item.label}</span>
            </Link>
          ))}
          <Link
            href="/home"
            className="flex min-w-[68px] flex-1 flex-col items-center gap-1 py-2.5 text-brand-400"
          >
            <ArrowLeftRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            <span className="whitespace-nowrap text-[9px] font-bold">اپلیکیشن</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
