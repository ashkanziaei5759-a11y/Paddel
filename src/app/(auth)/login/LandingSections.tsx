import Link from 'next/link';
import {
  Award,
  CalendarCheck2,
  Clock,
  Info,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { EnamadBadge } from '@/components/branding/EnamadBadge';
import { DesignerCredit } from '@/components/ui/DesignerCredit';
import { formatMinutes, toFaDigits } from '@/lib/datetime';
import { formatToman } from '@/lib/utils';

export interface LandingCourt {
  id: string;
  name: string;
  description: string | null;
  basePrice: bigint;
  slotDurationMinutes: number;
  openingMinute: number;
  closingMinute: number;
  pricingRules: {
    id: string;
    name: string;
    startMinute: number;
    endMinute: number;
    price: bigint;
  }[];
}

export interface LandingPolicy {
  name: string;
  minMinutesBefore: number;
  maxMinutesBefore: number | null;
  penaltyPercent: number;
}

const FEATURES = [
  {
    Icon: CalendarCheck2,
    title: 'رزرو آنلاین و فوری زمین',
    desc: 'مشاهده سانس‌های آزاد به‌صورت لحظه‌ای با تقویم شمسی و رزرو بدون معطلی.',
  },
  {
    Icon: Users,
    title: 'بازی‌های باز و هم‌بازی',
    desc: 'پیدا کردن هم‌تیمی هم‌سطح برای تکمیل سانس و تقسیم خودکار هزینه بازی.',
  },
  {
    Icon: Trophy,
    title: 'تورنومنت‌ها و رنکینگ',
    desc: 'شرکت در مسابقات دوره‌ای باشگاه، جدول امتیازات و ارتقای سطح بازیکنان.',
  },
  {
    Icon: Wallet,
    title: 'کیف پول، امتیاز و تخفیف',
    desc: 'شارژ امن آنلاین، دریافت امتیاز وفاداری در هر رزرو و استفاده از بن‌های تخفیف.',
  },
];

export function LandingSections({
  courts,
  policies,
}: {
  courts: LandingCourt[];
  policies: LandingPolicy[];
}) {
  return (
    <div id="club-info" className="relative z-10 border-t border-white/10 bg-[#070B16] text-white">
      {/* هاله نوری ملایم بالای بخش معرفی */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-electric-500/10 to-transparent"
      />

      <div className="relative mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        {/* ---- ۱. درباره پرشین پدل ---- */}
        <section className="space-y-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-electric-400/25 bg-electric-500/10 px-3.5 py-1 text-[11px] font-extrabold text-electric-300">
              <Sparkles className="h-3.5 w-3.5" />
              درباره باشگاه پرشین پدل
            </span>
            <h2 className="mt-4 text-2xl font-black tracking-tight text-white sm:text-3xl">
              تجربه حرفه‌ای پدل در مجموعه تخصصی پرشین پدل
            </h2>
            <p className="mt-3 text-sm leading-7 text-white/70">
              باشگاه پرشین پدل با زمین‌های استاندارد و نورپردازی حرفه‌ای، پلتفرم یکپارچه‌ای برای رزرو آنلاین سانس،
              مدیریت بازی‌های گروهی، شرکت در تورنومنت‌ها و رتبه‌بندی بازیکنان فراهم کرده است.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((item) => (
              <div
                key={item.title}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md transition hover:border-electric-400/30 hover:bg-white/[0.06]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-electric-500/15 text-electric-300">
                  <item.Icon className="h-5 w-5" strokeWidth={2} />
                </div>
                <h3 className="mt-4 text-sm font-black text-white">{item.title}</h3>
                <p className="mt-2 text-xs leading-6 text-white/65">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---- ۲. تعرفه زمین‌ها ---- */}
        <section id="pricing" className="space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-accent">
                <Award className="h-4 w-4" />
                تعرفه‌های رسمی باشگاه
              </span>
              <h2 className="mt-1 text-xl font-black text-white sm:text-2xl">
                تعرفه سانس‌ها و زمین‌های بازی
              </h2>
            </div>
            <p className="text-xs text-white/60">
              تمامی مبالغ به تومان و مطابق نرخ مصوب باشگاه است.
            </p>
          </div>

          {courts.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-3">
              {courts.map((court) => {
                const desc = court.description?.trim().replace(/[—-]\s*$/, '').trim();
                return (
                  <div
                    key={court.id}
                    className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-black text-white">{court.name}</h3>
                          {desc && <p className="mt-1 text-[11.5px] leading-5 text-white/60">{desc}</p>}
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                          فعال
                        </span>
                      </div>

                      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-black/25 px-3.5 py-2.5 text-[11px] text-white/75">
                        <Clock className="h-4 w-4 shrink-0 text-electric-300" />
                        <span>
                          سانس {toFaDigits(court.slotDurationMinutes)} دقیقه‌ای · ساعت{' '}
                          <span className="num font-bold text-white">
                            {formatMinutes(court.openingMinute)} تا {formatMinutes(court.closingMinute)}
                          </span>
                        </span>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3">
                          <span className="text-xs font-bold text-white/80">تعرفه عادی هر سانس</span>
                          <span className="num text-sm font-black text-accent">
                            {formatToman(court.basePrice)}
                          </span>
                        </div>

                        {court.pricingRules.map((rule) => (
                          <div
                            key={rule.id}
                            className="flex items-center justify-between rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-3.5 py-2.5"
                          >
                            <div className="text-[11px]">
                              <p className="font-extrabold text-emerald-200">{rule.name}</p>
                              <p className="num text-[10px] text-emerald-300/80">
                                {formatMinutes(rule.startMinute)} تا {formatMinutes(rule.endMinute)}
                              </p>
                            </div>
                            <span className="num text-xs font-black text-emerald-300">
                              {formatToman(rule.price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 flex gap-2">
                      <a
                        href="#top"
                        className="flex-1 rounded-2xl bg-accent px-4 py-2.5 text-center text-xs font-black text-slate-950 transition hover:bg-accent-300"
                      >
                        ورود و رزرو سانس
                      </a>
                      <Link
                        href="/signup"
                        className="rounded-2xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-center text-xs font-bold text-white/85 transition hover:bg-white/10"
                      >
                        ثبت‌نام
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-center text-xs text-white/70">
              برای مشاهده سانس‌ها و تعرفه‌های روز وارد حساب کاربری خود شوید.
            </div>
          )}
        </section>

        {/* ---- ۳. قوانین لغو و نکات مهم ---- */}
        {policies.length > 0 && (
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
                <Info className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-white">قوانین رزرو و لغو سانس‌ها</h2>
                <p className="text-[11.5px] text-white/60">
                  در صورت لغو رزرو از داخل پنل، بازگشت وجه به کیف پول مطابق جدول زیر انجام می‌شود:
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {policies.map((p) => (
                <div
                  key={p.name}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-black/25 p-3.5"
                >
                  <p className="text-[11.5px] font-bold leading-5 text-white/80">{p.name}</p>
                  <p className="num mt-2 text-xs font-black text-accent">
                    {p.penaltyPercent === 0
                      ? 'بدون جریمه (۱۰۰٪ بازگشت)'
                      : `${toFaDigits(p.penaltyPercent)}٪ جریمه لغو`}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ---- ۴. تماس با ما، آدرس و اینماد ---- */}
        <footer id="contact" className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
          <div className="grid gap-8 lg:grid-cols-3 lg:items-center">
            <div className="space-y-4 lg:col-span-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-electric-300" />
                <h2 className="text-lg font-black text-white">تماس با ما و اطلاعات باشگاه</h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl bg-black/25 p-3.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div>
                    <p className="text-[11px] font-bold text-white/50">آدرس باشگاه</p>
                    <p className="mt-1 text-xs font-bold leading-6 text-white/90">
                      یزد، بلوار جهاد، کوچه ۱۵ شهید دشتی (نجف‌آباد بالا) — مجموعه ورزشی پرشین پدل
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-black/25 p-3.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div>
                    <p className="text-[11px] font-bold text-white/50">تلفن تماس و پشتیبانی</p>
                    <a
                      href="tel:09131511911"
                      dir="ltr"
                      className="num mt-1 inline-block text-sm font-black text-white hover:text-accent"
                    >
                      0913 151 1911
                    </a>
                    <p className="mt-0.5 text-[10.5px] text-white/55">
                      پاسخگویی تلفنی: {toFaDigits('09:00')} الی {toFaDigits('20:00')}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-black/25 p-3.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-electric-300" />
                  <div>
                    <p className="text-[11px] font-bold text-white/50">ساعات فعالیت زمین‌ها</p>
                    <p className="mt-1 text-xs font-bold text-white/90">
                      همه‌روزه از ساعت {toFaDigits('08:00')} صبح تا {toFaDigits('24:00')} بامداد
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-black/25 p-3.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-electric-300" />
                  <div>
                    <p className="text-[11px] font-bold text-white/50">پست الکترونیکی</p>
                    <a
                      href="mailto:info@persianpdl.ir"
                      dir="ltr"
                      className="mt-1 inline-block text-xs font-bold text-white/90 hover:text-accent"
                    >
                      info@persianpdl.ir
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* نماد اعتماد الکترونیکی */}
            <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-black/20 p-5">
              <EnamadBadge />
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row">
            <p className="text-[11px] font-semibold text-white/50">
              © {toFaDigits(1405)} باشگاه پدل پرشین پدل — تمامی حقوق محفوظ است.
            </p>
            <DesignerCredit />
          </div>
        </footer>
      </div>
    </div>
  );
}
