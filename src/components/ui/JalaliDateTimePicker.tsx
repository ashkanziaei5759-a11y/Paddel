'use client';

import { useState, useMemo } from 'react';
import { CalendarDays, Clock, Check, X, Trash2 } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { JalaliCalendar } from '@/components/booking/JalaliCalendar';
import {
  dayKey,
  formatJalaliDate,
  formatTime,
  parseDayKey,
  toFaDigits,
  zonedParts,
  zonedToUtc,
} from '@/lib/datetime';
import { cn } from '@/lib/utils';

export interface JalaliDateTimePickerProps {
  id?: string;
  label?: string;
  value: string; // ISO string, dayKey (YYYY-MM-DD), or empty string
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  helperText?: string;
  allowPast?: boolean;
  className?: string;
  mode?: 'datetime' | 'date';
}

const COMMON_HOURS = Array.from({ length: 24 }, (_, i) => i);
const COMMON_MINUTES = [0, 15, 30, 45];
const QUICK_TIMES = [
  { label: '۰۸:۰۰', h: 8, m: 0 },
  { label: '۱۰:۰۰', h: 10, m: 0 },
  { label: '۱۴:۰۰', h: 14, m: 0 },
  { label: '۱۶:۰۰', h: 16, m: 0 },
  { label: '۱۸:۰۰', h: 18, m: 0 },
  { label: '۲۰:۰۰', h: 20, m: 0 },
  { label: '۲۱:۰۰', h: 21, m: 0 },
  { label: '۲۲:۰۰', h: 22, m: 0 },
];

export function JalaliDateTimePicker({
  id,
  label,
  value,
  onChange,
  required = false,
  placeholder,
  helperText,
  allowPast = true,
  className,
  mode = 'datetime',
}: JalaliDateTimePickerProps) {
  const defaultPlaceholder = mode === 'date' ? 'انتخاب تاریخ شمسی' : 'انتخاب تاریخ و ساعت';
  const effectivePlaceholder = placeholder || defaultPlaceholder;

  const [open, setOpen] = useState(false);

  // Parse current value or fallback to now
  const now = useMemo(() => new Date(), []);
  const todayKeyStr = useMemo(() => dayKey(now), [now]);

  // Temporary selection state while sheet is open
  const initialParts = useMemo(() => {
    if (value) {
      try {
        if (mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return {
            dayKey: value,
            hour: 12,
            minute: 0,
          };
        }
        const d = new Date(value);
        if (!isNaN(d.getTime())) {
          const p = zonedParts(d);
          return {
            dayKey: dayKey(d),
            hour: p.hour,
            minute: p.minute,
          };
        }
      } catch {
        // fallback
      }
    }
    const p = zonedParts(now);
    return {
      dayKey: todayKeyStr,
      hour: p.hour < 23 ? p.hour + 1 : 18,
      minute: 0,
    };
  }, [value, now, todayKeyStr, mode]);

  const [tempDayKey, setTempDayKey] = useState(initialParts.dayKey);
  const [tempHour, setTempHour] = useState(initialParts.hour);
  const [tempMinute, setTempMinute] = useState(initialParts.minute);

  // Reset temp state when opening
  function handleOpen() {
    setTempDayKey(initialParts.dayKey);
    setTempHour(initialParts.hour);
    setTempMinute(initialParts.minute);
    setOpen(true);
  }

  // Calculate preview date for display
  const previewDate = useMemo(() => {
    try {
      const { gy, gm, gd } = parseDayKey(tempDayKey);
      if (mode === 'date') {
        return new Date(gy, gm - 1, gd, 12, 0, 0);
      }
      return zonedToUtc(gy, gm, gd, tempHour * 60 + tempMinute);
    } catch {
      return now;
    }
  }, [tempDayKey, tempHour, tempMinute, now, mode]);

  // Confirm selection and call onChange
  function handleConfirm() {
    try {
      if (mode === 'date') {
        onChange(tempDayKey);
        setOpen(false);
        return;
      }
      const { gy, gm, gd } = parseDayKey(tempDayKey);
      const utcDate = zonedToUtc(gy, gm, gd, tempHour * 60 + tempMinute);
      onChange(utcDate.toISOString());
      setOpen(false);
    } catch (e) {
      console.error(e);
    }
  }

  // Clear date value
  function handleClear() {
    onChange('');
    setOpen(false);
  }

  // Parsed display date
  const displayDate = useMemo(() => {
    if (!value) return null;
    try {
      if (mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const { gy, gm, gd } = parseDayKey(value);
        return new Date(gy, gm - 1, gd, 12, 0, 0);
      }
      const d = new Date(value);
      if (isNaN(d.getTime())) return null;
      return d;
    } catch {
      return null;
    }
  }, [value, mode]);

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label className="label" htmlFor={id}>
          {label}
          {required && <span className="text-danger mr-1">*</span>}
        </label>
      )}

      {/* Trigger Button that looks like a field */}
      <button
        id={id}
        type="button"
        onClick={handleOpen}
        className={cn(
          'field flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-right transition hover:border-brand-400 focus:border-brand-500',
          !displayDate && 'text-brand-300',
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-accent" />
          <span className="truncate text-xs font-bold text-brand-800">
            {displayDate ? (
              formatJalaliDate(displayDate, { withWeekday: true })
            ) : (
              <span className="text-brand-300 font-normal">{effectivePlaceholder}</span>
            )}
          </span>
        </div>

        {displayDate && mode === 'datetime' && (
          <div className="flex shrink-0 items-center gap-1.5 rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-black text-brand-700">
            <Clock className="h-3.5 w-3.5 text-brand-400" />
            <span className="num">{formatTime(displayDate)}</span>
          </div>
        )}
      </button>

      {helperText && <p className="helper">{helperText}</p>}

      {/* Date & Time Selection Modal / Bottom Sheet */}
      <Sheet open={open} onClose={() => setOpen(false)} title={label || (mode === 'date' ? 'انتخاب تاریخ' : 'انتخاب تاریخ و ساعت')}>
        <div className="space-y-4">
          {/* Live Preview Card */}
          <div className="rounded-2xl bg-brand-gradient-soft p-3.5 text-center text-white shadow-sm">
            <p className="text-[11px] font-bold text-sky-light/80">
              {mode === 'date' ? 'تاریخ انتخاب‌شده' : 'زمان انتخاب‌شده'}
            </p>
            <div className="mt-1 flex items-center justify-center gap-2">
              <span className="text-sm font-black">
                {formatJalaliDate(previewDate, { withWeekday: true })}
              </span>
              {mode === 'datetime' && (
                <>
                  <span className="text-accent font-black">·</span>
                  <span className="num text-sm font-black text-accent">
                    ساعت {toFaDigits(String(tempHour).padStart(2, '0'))}:
                    {toFaDigits(String(tempMinute).padStart(2, '0'))}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Jalali Calendar Component */}
          <div className="rounded-2xl border border-brand-100/20 bg-surface-muted/30 p-1">
            <JalaliCalendar
              value={tempDayKey}
              todayKey={todayKeyStr}
              allowPast={allowPast}
              maxAdvanceDays={730}
              onChange={(newKey: string) => setTempDayKey(newKey)}
            />
          </div>

          {/* Time Selector */}
          {mode === 'datetime' && (
            <div className="card space-y-3 p-3.5 border border-brand-100/20">
              <div className="flex items-center gap-1.5 text-xs font-black text-brand-800">
                <Clock className="h-4 w-4 text-accent" />
                <span>انتخاب ساعت و دقیقه</span>
              </div>

              {/* Quick time chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_TIMES.map((qt) => {
                  const isSelected = tempHour === qt.h && tempMinute === qt.m;
                  return (
                    <button
                      key={qt.label}
                      type="button"
                      onClick={() => {
                        setTempHour(qt.h);
                        setTempMinute(qt.m);
                      }}
                      className={cn(
                        'num rounded-lg px-2.5 py-1 text-xs font-black transition',
                        isSelected
                          ? 'bg-accent text-white shadow-sm'
                          : 'bg-surface-muted text-brand-600 hover:bg-brand-50',
                      )}
                    >
                      {qt.label}
                    </button>
                  );
                })}
              </div>

              {/* Hour & Minute Selects */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[11px] font-bold text-brand-400 block mb-1">ساعت</label>
                  <select
                    value={tempHour}
                    onChange={(e) => setTempHour(Number(e.target.value))}
                    className="field num text-center font-black"
                  >
                    {COMMON_HOURS.map((h) => (
                      <option key={h} value={h}>
                        {toFaDigits(String(h).padStart(2, '0'))}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-brand-400 block mb-1">دقیقه</label>
                  <select
                    value={tempMinute}
                    onChange={(e) => setTempMinute(Number(e.target.value))}
                    className="field num text-center font-black"
                  >
                    {COMMON_MINUTES.map((m) => (
                      <option key={m} value={m}>
                        {toFaDigits(String(m).padStart(2, '0'))}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleConfirm}
              className="btn-primary btn-md flex-1 gap-1.5 justify-center"
            >
              <Check className="h-4 w-4" />
              <span>تأیید و ذخیره</span>
            </button>

            {!required && value && (
              <button
                type="button"
                onClick={handleClear}
                className="btn-outline btn-md gap-1 text-danger hover:bg-danger/10"
                title="پاک کردن تاریخ"
              >
                <Trash2 className="h-4 w-4" />
                <span>حذف</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn-outline btn-md"
            >
              انصراف
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
