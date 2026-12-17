'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  LandPlot,
  Phone,
  PhoneCall,
  Plus,
  User,
  CheckCircle2,
  XCircle,
  Eye,
  Filter,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  JALALI_MONTHS,
  WEEKDAYS_FA,
  WEEKDAYS_FA_SHORT,
  isJalaliLeapYear,
  jalaliMonthLength,
  toGregorian,
  toJalali,
} from '@/lib/jalali';
import {
  dayKey,
  formatJalaliDate,
  formatMinutes,
  minutesOfDay,
  parseDayKey,
  persianWeekdayIndex,
  toFaDigits,
  zonedParts,
  zonedToUtc,
} from '@/lib/datetime';
import { cn, formatToman, iso } from '@/lib/utils';

export interface CalendarBookingDto {
  id: string;
  code: string;
  courtId: string;
  courtName: string;
  startsAt: string;
  endsAt: string;
  startHourMinute: string;
  endHourMinute: string;
  slotCount: number;
  status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  totalPrice: string;
  source: string;
  paymentMethod: string | null;
  customerName: string;
  customerPhone: string | null;
  dayKey: string;
  notes?: string | null;
}

export interface CalendarCourtDto {
  id: string;
  name: string;
  slug: string;
  slotDurationMinutes: number;
  openingMinute: number;
  closingMinute: number;
}

const COURT_COLORS: Record<
  number,
  { bg: string; text: string; border: string; dot: string; lightBg: string }
> = {
  0: {
    bg: 'bg-sky-500',
    text: 'text-sky-500 dark:text-sky-400',
    border: 'border-sky-500/30',
    dot: 'bg-sky-500',
    lightBg: 'bg-sky-500/10 dark:bg-sky-500/20',
  },
  1: {
    bg: 'bg-emerald-500',
    text: 'text-emerald-500 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-500',
    lightBg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
  },
  2: {
    bg: 'bg-purple-500',
    text: 'text-purple-500 dark:text-purple-400',
    border: 'border-purple-500/30',
    dot: 'bg-purple-500',
    lightBg: 'bg-purple-500/10 dark:bg-purple-500/20',
  },
};

function getCourtColor(index: number) {
  return COURT_COLORS[index % 3] || COURT_COLORS[0];
}

const PAYMENT_LABELS: Record<string, string> = {
  ONLINE: 'پرداخت آنلاین',
  CARD_TO_CARD: 'کارت به کارت',
  CASH: 'حضوری / نقدی',
  WALLET: 'کیف پول',
  POINTS: 'امتیاز',
};

export function BookingCalendarClient({
  courts,
  bookings,
}: {
  courts: CalendarCourtDto[];
  bookings: CalendarBookingDto[];
}) {
  const now = new Date();
  const todayParts = zonedParts(now);
  const todayJalali = toJalali(todayParts.year, todayParts.month, todayParts.day);
  const todayKeyStr = dayKey(now);

  const [currentYear, setCurrentYear] = useState<number>(todayJalali.jy);
  const [currentMonth, setCurrentMonth] = useState<number>(todayJalali.jm); // 1 to 12
  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayKeyStr);
  const [activeTab, setActiveTab] = useState<'MONTH' | 'DAY'>('MONTH');
  const [courtFilter, setCourtFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedBooking, setSelectedBooking] = useState<CalendarBookingDto | null>(null);

  // Filter bookings by court and status
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (courtFilter !== 'ALL' && b.courtId !== courtFilter) return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      return true;
    });
  }, [bookings, courtFilter, statusFilter]);

  // Group bookings by dayKey
  const bookingsByDay = useMemo(() => {
    const map = new Map<string, CalendarBookingDto[]>();
    for (const b of filteredBookings) {
      const arr = map.get(b.dayKey) || [];
      arr.push(b);
      map.set(b.dayKey, arr);
    }
    return map;
  }, [filteredBookings]);

  // Month navigation
  function prevMonth() {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  }

  function goToToday() {
    setCurrentYear(todayJalali.jy);
    setCurrentMonth(todayJalali.jm);
    setSelectedDayKey(todayKeyStr);
  }

  // Monthly calendar calculation
  const monthDaysCount = jalaliMonthLength(currentYear, currentMonth);

  // First day of month weekday
  const firstDayGregorian = toGregorian(currentYear, currentMonth, 1);
  const firstDayDate = new Date(Date.UTC(firstDayGregorian.gy, firstDayGregorian.gm - 1, firstDayGregorian.gd, 12, 0, 0));
  const startEmptyCells = persianWeekdayIndex(firstDayDate); // 0 = Sat, 6 = Fri

  // Generate calendar days
  const calendarCells = useMemo(() => {
    const cells: {
      dayNumber: number;
      dateKey: string;
      isCurrentMonth: boolean;
      isToday: boolean;
      bookings: CalendarBookingDto[];
    }[] = [];

    for (let day = 1; day <= monthDaysCount; day++) {
      const g = toGregorian(currentYear, currentMonth, day);
      const dKey = `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
      const dayBookings = bookingsByDay.get(dKey) || [];
      cells.push({
        dayNumber: day,
        dateKey: dKey,
        isCurrentMonth: true,
        isToday: dKey === todayKeyStr,
        bookings: dayBookings,
      });
    }

    return cells;
  }, [currentYear, currentMonth, monthDaysCount, bookingsByDay, todayKeyStr]);

  // Selected day bookings
  const selectedDayBookings = useMemo(() => {
    return bookingsByDay.get(selectedDayKey) || [];
  }, [bookingsByDay, selectedDayKey]);

  // Selected day date object for display
  const selectedDayDate = useMemo(() => {
    try {
      const { gy, gm, gd } = parseDayKey(selectedDayKey);
      return zonedToUtc(gy, gm, gd, 720); // noon
    } catch {
      return now;
    }
  }, [selectedDayKey, now]);

  return (
    <div className="space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 lg:px-8">
      {/* ---- نوار کنترل و ابزار بالای تقویم ---- */}
      <div className="card space-y-3 p-3.5 sm:space-y-4 sm:p-4 shadow-card">
        {/* سطر اول: ناوبری ماه و سال */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={prevMonth}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100/30 bg-surface-muted text-brand-800 shadow-sm transition hover:bg-brand-50 active:scale-95"
              title="ماه قبل"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="min-w-[130px] text-center sm:min-w-[150px]">
              <span className="text-sm font-black text-brand-800 sm:text-base">
                {JALALI_MONTHS[currentMonth - 1]} {toFaDigits(currentYear)}
              </span>
            </div>

            <button
              type="button"
              onClick={nextMonth}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100/30 bg-surface-muted text-brand-800 shadow-sm transition hover:bg-brand-50 active:scale-95"
              title="ماه بعد"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={goToToday}
            className="rounded-xl border border-brand-100/30 bg-surface-muted px-3.5 py-1.5 text-xs font-black text-brand-800 shadow-sm transition hover:bg-brand-50 active:scale-95"
          >
            امروز
          </button>
        </div>

        {/* سطر دوم: تب‌های انتخاب نما و فیلترها */}
        <div className="flex flex-col gap-2.5 border-t border-brand-100/20 pt-3 sm:flex-row sm:items-center sm:justify-between">
          {/* تب نوع نما */}
          <div className="grid grid-cols-2 rounded-xl bg-surface-muted p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('MONTH')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition',
                activeTab === 'MONTH'
                  ? 'bg-card text-brand-900 shadow-sm'
                  : 'text-brand-400 hover:text-brand-700',
              )}
            >
              <CalendarDays className="h-4 w-4" />
              <span>نمای ماهانه</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('DAY')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition',
                activeTab === 'DAY'
                  ? 'bg-card text-brand-900 shadow-sm'
                  : 'text-brand-400 hover:text-brand-700',
              )}
            >
              <Clock className="h-4 w-4" />
              <span>خط زمانی روز</span>
            </button>
          </div>

          {/* فیلترهای زمین و وضعیت */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <select
              value={courtFilter}
              onChange={(e) => setCourtFilter(e.target.value)}
              className="w-full rounded-xl border border-brand-100/30 bg-surface-muted px-3 py-1.5 text-xs font-bold text-brand-800 shadow-sm focus:border-brand-500 focus:outline-none sm:w-auto"
            >
              <option value="ALL">همه زمین‌ها</option>
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-brand-100/30 bg-surface-muted px-3 py-1.5 text-xs font-bold text-brand-800 shadow-sm focus:border-brand-500 focus:outline-none sm:w-auto"
            >
              <option value="ALL">همه وضعیت‌ها</option>
              <option value="CONFIRMED">تأیید شده</option>
              <option value="CANCELLED">لغو شده</option>
            </select>
          </div>
        </div>
      </div>

      {/* راهنمای رنگ زمین‌ها */}
      <div className="flex flex-wrap items-center gap-3 px-1 text-xs font-bold text-brand-600 sm:gap-4">
        <span className="text-brand-400">راهنمای زمین‌ها:</span>
        {courts.map((court, i) => {
          const color = getCourtColor(i);
          return (
            <div key={court.id} className="flex items-center gap-1.5">
              <span className={cn('h-2.5 w-2.5 rounded-full sm:h-3 sm:w-3', color.bg)} />
              <span>{court.name}</span>
            </div>
          );
        })}
      </div>

      {/* ==================== نمای ماهانه ==================== */}
      {activeTab === 'MONTH' && (
        <div className="space-y-4 sm:space-y-5">
          <div className="card overflow-hidden p-0 shadow-card">
            {/* سربرگ روزهای هفته */}
            <div className="grid grid-cols-7 border-b border-brand-100/20 bg-surface-muted/60 text-center text-[11px] font-extrabold text-brand-700 sm:text-xs">
              {WEEKDAYS_FA.map((dayName, idx) => (
                <div key={dayName} className={cn('py-2 sm:py-3', idx === 6 ? 'font-black text-danger' : '')}>
                  <span className="hidden sm:inline">{dayName}</span>
                  <span className="sm:hidden">{WEEKDAYS_FA_SHORT[idx]}</span>
                </div>
              ))}
            </div>

            {/* روزهای تقویم */}
            <div className="grid grid-cols-7 gap-px bg-brand-100/20">
              {/* سلول‌های خالی اول ماه */}
              {Array.from({ length: startEmptyCells }).map((_, i) => (
                <div key={`empty-${i}`} className="h-16 bg-card/40 p-1 sm:h-auto sm:min-h-[110px]" />
              ))}

              {/* روزهای ماه */}
              {calendarCells.map((cell) => {
                const isSelected = cell.dateKey === selectedDayKey;
                const confirmedCount = cell.bookings.filter((b) => b.status === 'CONFIRMED').length;

                return (
                  <div
                    key={cell.dateKey}
                    onClick={() => setSelectedDayKey(cell.dateKey)}
                    className={cn(
                      'group relative flex h-16 cursor-pointer flex-col justify-between bg-card p-1 transition sm:h-auto sm:min-h-[115px] sm:p-2',
                      'hover:bg-surface-muted/50 active:scale-[0.98]',
                      isSelected && 'bg-accent-500/10 ring-2 ring-inset ring-accent-500',
                      cell.isToday && !isSelected && 'bg-amber-500/10 ring-1 ring-inset ring-amber-500/40',
                    )}
                  >
                    {/* شماره روز و تگ تعداد در دسکتاپ */}
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'num flex h-6 w-6 items-center justify-center rounded-full text-xs font-black transition',
                          cell.isToday
                            ? 'bg-amber-500 text-white shadow-sm'
                            : isSelected
                            ? 'bg-accent-500 text-white shadow-sm'
                            : 'text-brand-800 group-hover:bg-brand-50',
                        )}
                      >
                        {toFaDigits(cell.dayNumber)}
                      </span>

                      {confirmedCount > 0 && (
                        <span className="num hidden rounded-md bg-brand-100/60 px-1.5 py-0.5 text-[10px] font-black text-brand-800 sm:inline-block">
                          {toFaDigits(confirmedCount)} رزرو
                        </span>
                      )}
                    </div>

                    {/* نمای موبایل: نقاط رنگی تمیز زیر عدد روز بدون شلوغی متن */}
                    {confirmedCount > 0 && (
                      <div className="flex flex-col items-center justify-center gap-1 sm:hidden pb-1">
                        <div className="flex items-center gap-1">
                          {cell.bookings.slice(0, 3).map((b, idx) => {
                            const courtIdx = courts.findIndex((c) => c.id === b.courtId);
                            const color = getCourtColor(courtIdx);
                            return (
                              <span
                                key={idx}
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full shadow-sm',
                                  color.bg,
                                  b.status === 'CANCELLED' && 'opacity-30',
                                )}
                              />
                            );
                          })}
                        </div>
                        {confirmedCount > 3 && (
                          <span className="num text-[9px] font-extrabold leading-none text-accent-500">
                            {toFaDigits(confirmedCount)}
                          </span>
                        )}
                      </div>
                    )}

                    {/* نمای دسکتاپ: لیست رزروهای بندانگشتی با ساعت و نام */}
                    <div className="mt-1 hidden flex-1 space-y-1 overflow-hidden sm:block">
                      {cell.bookings.slice(0, 3).map((b) => {
                        const courtIdx = courts.findIndex((c) => c.id === b.courtId);
                        const color = getCourtColor(courtIdx);
                        const isCancelled = b.status === 'CANCELLED';

                        return (
                          <div
                            key={b.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBooking(b);
                            }}
                            className={cn(
                              'truncate rounded px-1.5 py-0.5 text-[10px] font-bold leading-tight transition hover:opacity-90',
                              isCancelled
                                ? 'bg-surface-muted text-brand-300 line-through opacity-50'
                                : `${color.lightBg} ${color.text} border-r-2 ${color.border}`,
                            )}
                            title={`${b.courtName} - ${b.startHourMinute} تا ${b.endHourMinute} (${b.customerName})`}
                          >
                            <span className="num font-black">{toFaDigits(b.startHourMinute)}</span>{' '}
                            <span>{b.customerName}</span>
                          </div>
                        );
                      })}

                      {cell.bookings.length > 3 && (
                        <span className="num block text-[9px] font-extrabold text-brand-400">
                          + {toFaDigits(cell.bookings.length - 3)} مورد دیگر
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ---- نمایش رزروهای روز انتخاب شده زیر تقویم ---- */}
          <DayScheduleView
            selectedDate={selectedDayDate}
            selectedDayKey={selectedDayKey}
            courts={courts}
            bookings={selectedDayBookings}
            onSelectBooking={setSelectedBooking}
          />
        </div>
      )}

      {/* ==================== نمای خط زمانی روز ==================== */}
      {activeTab === 'DAY' && (
        <DayScheduleView
          selectedDate={selectedDayDate}
          selectedDayKey={selectedDayKey}
          courts={courts}
          bookings={selectedDayBookings}
          onSelectBooking={setSelectedBooking}
        />
      )}

      {/* ==================== مودال جزئیات رزرو ==================== */}
      {selectedBooking && (
        <BookingDetailModal booking={selectedBooking} onClose={() => setSelectedBooking(null)} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// بخش نمایش برنامه روزانه و تایم‌لاین زمین‌ها
// ---------------------------------------------------------------------------

function DayScheduleView({
  selectedDate,
  selectedDayKey,
  courts,
  bookings,
  onSelectBooking,
}: {
  selectedDate: Date;
  selectedDayKey: string;
  courts: CalendarCourtDto[];
  bookings: CalendarBookingDto[];
  onSelectBooking: (b: CalendarBookingDto) => void;
}) {
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');

  return (
    <div className="card space-y-4 p-4 sm:p-5 shadow-card">
      {/* سربرگ روز انتخاب‌شده */}
      <div className="flex flex-col gap-2 border-b border-brand-100/20 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-accent-500" />
            <h2 className="text-sm font-black text-brand-800 sm:text-base">
              برنامه روز {formatJalaliDate(selectedDate, { withWeekday: true })}
            </h2>
          </div>
          <p className="mt-1 text-xs font-bold text-brand-400">
            {iso(toFaDigits(confirmedBookings.length))} سانس رزرو شده ·{' '}
            {iso(toFaDigits(cancelledBookings.length))} لغو شده
          </p>
        </div>

        <Link
          href={`/admin/bookings/new?date=${selectedDayKey}`}
          className="btn-outline btn-sm gap-1 self-start sm:self-auto"
        >
          <PhoneCall className="h-4 w-4" />
          <span>ثبت رزرو تلفنی برای این روز</span>
        </Link>
      </div>

      {/* ستون‌های زمین‌ها */}
      <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-3">
        {courts.map((court, idx) => {
          const color = getCourtColor(idx);
          const courtBookings = bookings.filter((b) => b.courtId === court.id);

          return (
            <div key={court.id} className="rounded-2xl border border-brand-100/20 bg-surface-muted/40 p-3.5 sm:p-4">
              {/* هدر زمین */}
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={cn('h-3.5 w-3.5 rounded-full', color.bg)} />
                  <h3 className="text-xs font-black text-brand-800 sm:text-sm">{court.name}</h3>
                </div>
                <span className="num text-[11px] font-black text-brand-400">
                  {toFaDigits(courtBookings.filter((b) => b.status === 'CONFIRMED').length)} رزرو
                </span>
              </div>

              {/* تایم‌لاین سانس‌های این زمین */}
              {courtBookings.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-brand-100/30 bg-card/60 py-7 text-center">
                  <Clock className="h-6 w-6 text-brand-300" strokeWidth={1.5} />
                  <p className="mt-2 text-xs font-bold text-brand-400">تمام سانس‌های این زمین آزاد است</p>
                  <Link
                    href={`/admin/bookings/new?courtId=${court.id}&date=${selectedDayKey}`}
                    className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-black text-brand-600 hover:underline"
                  >
                    <PhoneCall className="h-3 w-3" />
                    <span>+ ثبت رزرو تلفنی</span>
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {courtBookings.map((b) => {
                    const isCancelled = b.status === 'CANCELLED';

                    return (
                      <div
                        key={b.id}
                        onClick={() => onSelectBooking(b)}
                        className={cn(
                          'cursor-pointer rounded-xl border bg-card p-3 shadow-sm transition hover:shadow-md',
                          isCancelled
                            ? 'border-brand-100/20 opacity-60 bg-surface-muted/50'
                            : `${color.border} hover:border-brand-400`,
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          {/* ساعت و کد */}
                          <div>
                            <div className="flex items-center gap-1.5 text-xs font-black text-brand-800">
                              <Clock className="h-3.5 w-3.5 text-brand-400" />
                              <span className="num">
                                {toFaDigits(b.startHourMinute)} تا {toFaDigits(b.endHourMinute)}
                              </span>
                            </div>
                            <span className="num mt-0.5 block text-[10px] font-bold text-brand-300" dir="ltr">
                              {b.code}
                            </span>
                          </div>

                          {/* بج وضعیت */}
                          <span
                            className={cn(
                              'shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-black',
                              isCancelled ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success',
                            )}
                          >
                            {isCancelled ? 'لغو شده' : 'تأیید شده'}
                          </span>
                        </div>

                        {/* اطلاعات مشتری */}
                        <div className="mt-2.5 flex items-center justify-between border-t border-brand-100/20 pt-2 text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-brand-700">
                            <User className="h-3.5 w-3.5 text-brand-400" />
                            <span className="truncate max-w-[130px]">{b.customerName}</span>
                          </div>

                          {b.customerPhone && (
                            <span className="num flex items-center gap-1 text-[11px] font-bold text-brand-500" dir="ltr">
                              <Phone className="h-3 w-3 text-brand-300" />
                              <span>{toFaDigits(b.customerPhone)}</span>
                            </span>
                          )}
                        </div>

                        {/* مبلغ و روش پرداخت */}
                        <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-brand-400">
                          <span>{b.paymentMethod ? PAYMENT_LABELS[b.paymentMethod] || b.paymentMethod : '—'}</span>
                          <span className="num font-black text-brand-700">{formatToman(BigInt(b.totalPrice))}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// مودال نمایش جزئیات کامل رزرو
// ---------------------------------------------------------------------------

function BookingDetailModal({
  booking: b,
  onClose,
}: {
  booking: CalendarBookingDto;
  onClose: () => void;
}) {
  const isCancelled = b.status === 'CANCELLED';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/60 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-md space-y-4 p-5 shadow-2xl border border-brand-100/20 bg-card">
        {/* هدر */}
        <div className="flex items-center justify-between border-b border-brand-100/20 pb-3">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-accent-500" />
            <h3 className="text-base font-black text-brand-800">جزئیات سانس رزرو</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-brand-400 hover:bg-surface-muted hover:text-brand-700"
          >
            ✕
          </button>
        </div>

        {/* مشخصات */}
        <div className="space-y-3 text-xs">
          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">کد رهگیری</span>
            <span className="num font-black text-brand-800" dir="ltr">
              {b.code}
            </span>
          </div>

          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">زمین</span>
            <span className="font-extrabold text-brand-800">{b.courtName}</span>
          </div>

          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">تاریخ سانس (شمسی)</span>
            <span className="font-black text-brand-800">
              {formatJalaliDate(new Date(b.startsAt), { withWeekday: true })}
            </span>
          </div>

          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">زمان سانس</span>
            <span className="num font-black text-brand-800">
              {toFaDigits(b.startHourMinute)} تا {toFaDigits(b.endHourMinute)}
            </span>
          </div>

          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">نام رزروکننده</span>
            <span className="font-extrabold text-brand-800">{b.customerName}</span>
          </div>

          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">شماره موبایل</span>
            {b.customerPhone ? (
              <a
                href={`tel:${b.customerPhone}`}
                className="num font-black text-accent-500 hover:underline inline-flex items-center gap-1"
                dir="ltr"
              >
                <Phone className="h-3 w-3" />
                <span>{toFaDigits(b.customerPhone)}</span>
              </a>
            ) : (
              <span className="text-brand-300">ثبت نشده</span>
            )}
          </div>

          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">مبلغ رزرو</span>
            <span className="num font-black text-brand-800">{formatToman(BigInt(b.totalPrice))}</span>
          </div>

          <div className="flex justify-between py-1 border-b border-brand-100/20">
            <span className="font-bold text-brand-400">وضعیت</span>
            <span
              className={cn(
                'rounded-md px-2 py-0.5 text-[10px] font-black',
                isCancelled ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success',
              )}
            >
              {isCancelled ? 'لغو شده' : 'تأیید شده'}
            </span>
          </div>

          {b.paymentMethod && (
            <div className="flex justify-between py-1 border-b border-brand-100/20">
              <span className="font-bold text-brand-400">روش پرداخت</span>
              <span className="font-bold text-brand-700">
                {PAYMENT_LABELS[b.paymentMethod] || b.paymentMethod}
              </span>
            </div>
          )}
        </div>

        {/* دکمه‌های عملیاتی */}
        <div className="flex items-center gap-2 pt-2">
          <Link
            href={`/admin/bookings?search=${b.code}`}
            className="btn-primary btn-sm flex-1 text-center justify-center"
          >
            مدیریت کامل در صفحه رزروها
          </Link>
          <button type="button" onClick={onClose} className="btn-outline btn-sm">
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
