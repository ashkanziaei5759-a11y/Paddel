'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Phone,
  Copy,
  Check,
  Users,
  Trophy,
  Wallet,
  Calendar,
  Clock,
  Search,
  ExternalLink,
  MessageCircle,
  AlertCircle,
  Printer,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  ChevronDown,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { LevelBadge } from '@/components/ui/LevelBadge';
import { toFaDigits } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import type { PlayerLevel } from '@prisma/client';

export interface RegistrationMember {
  userId: string;
  slot: number;
  isLeader: boolean;
  fullName: string;
  username: string;
  phone: string | null;
  level: PlayerLevel | null;
  avatarUrl: string | null;
}

export interface RegisteredTeamItem {
  id: string;
  name: string;
  seed: number | null;
  isActive: boolean;
  createdAt: string;
  formattedDate: string;
  feePaidToman: number;
  status: string;
  registeredByName: string;
  registeredByPhone: string | null;
  members: RegistrationMember[];
}

export interface PendingRequestItem {
  id: string;
  createdAt: string;
  formattedDate: string;
  expiresAt: string | null;
  message: string | null;
  sender: {
    id: string;
    fullName: string;
    username: string;
    phone: string | null;
    level: PlayerLevel | null;
    avatarUrl: string | null;
  };
  receiver: {
    id: string;
    fullName: string;
    username: string;
    phone: string | null;
    level: PlayerLevel | null;
    avatarUrl: string | null;
  };
}

export interface TournamentSummary {
  id: string;
  name: string;
  status: string;
  statusLabel: string;
  typeLabel: string;
  startsAt: string;
  formattedStartDate: string;
  entryFeeToman: number;
  maxTeams: number;
  splitFeeBetweenPartners: boolean;
}

export function TournamentRegistrationsClient({
  tournament,
  teams,
  pendingRequests,
  allTournaments,
}: {
  tournament: TournamentSummary;
  teams: RegisteredTeamItem[];
  pendingRequests: PendingRequestItem[];
  allTournaments?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'ALL' | 'TEAMS' | 'PENDING'>('ALL');
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [allCopied, setAllCopied] = useState(false);

  // Total collected fees
  const totalRevenueToman = useMemo(() => {
    return teams.reduce((acc, t) => acc + (t.feePaidToman || 0), 0);
  }, [teams]);

  // Total registered players
  const totalPlayersCount = useMemo(() => {
    return teams.reduce((acc, t) => acc + t.members.length, 0);
  }, [teams]);

  // Filtered teams
  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter((t) => {
      const matchTeamName = t.name.toLowerCase().includes(q);
      const matchMember = t.members.some(
        (m) =>
          m.fullName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          (m.phone && m.phone.includes(q)),
      );
      return matchTeamName || matchMember;
    });
  }, [teams, search]);

  // Filtered pending requests
  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pendingRequests;
    return pendingRequests.filter((pr) => {
      const matchSender =
        pr.sender.fullName.toLowerCase().includes(q) ||
        pr.sender.username.toLowerCase().includes(q) ||
        (pr.sender.phone && pr.sender.phone.includes(q));
      const matchReceiver =
        pr.receiver.fullName.toLowerCase().includes(q) ||
        pr.receiver.username.toLowerCase().includes(q) ||
        (pr.receiver.phone && pr.receiver.phone.includes(q));
      return matchSender || matchReceiver;
    });
  }, [pendingRequests, search]);

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPhone(id);
      setTimeout(() => setCopiedPhone(null), 2000);
    } catch {
      // fallback
    }
  };

  const copyAllNumbers = async () => {
    const numbers = new Set<string>();
    teams.forEach((t) => {
      t.members.forEach((m) => {
        if (m.phone) numbers.add(m.phone);
      });
    });
    pendingRequests.forEach((pr) => {
      if (pr.sender.phone) numbers.add(pr.sender.phone);
      if (pr.receiver.phone) numbers.add(pr.receiver.phone);
    });

    const text = Array.from(numbers).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setAllCopied(true);
      setTimeout(() => setAllCopied(false), 2500);
    } catch {
      // fallback
    }
  };

  const cleanPhoneForWhatsApp = (phone: string | null) => {
    if (!phone) return null;
    const clean = phone.replace(/\D/g, '');
    if (clean.startsWith('09')) return `98${clean.slice(1)}`;
    if (clean.startsWith('98')) return clean;
    return clean;
  };

  return (
    <div className="space-y-6 px-4 py-5 sm:px-6 lg:px-8">
      {/* ---- سوییچر تورنومنت (در صورت وجود چند تورنومنت) ---- */}
      {allTournaments && allTournaments.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-white/80 p-3 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-black text-brand-800">
            <Trophy className="h-4 w-4 text-accent-500" />
            <span>انتخاب تورنومنت:</span>
          </div>
          <div className="relative min-w-[240px]">
            <select
              value={tournament.id}
              onChange={(e) => router.push(`/admin/tournaments/${e.target.value}/registrations`)}
              className="w-full appearance-none rounded-xl border border-brand-200 bg-surface px-3 py-2 pl-8 text-xs font-bold text-brand-800 transition focus:border-brand-500 focus:outline-hidden"
            >
              {allTournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-400" />
          </div>
        </div>
      )}

      {/* ---- کارت‌های آمار و اطلاعات کلی ---- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* کارت ۱: تیم‌های تکمیل شده */}
        <div className="card relative overflow-hidden p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-brand-400">تیم‌های ثبت‌نامی</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="num text-xl font-black text-brand-800">{toFaDigits(teams.length)}</span>
            <span className="num text-xs font-bold text-brand-400">/ {toFaDigits(tournament.maxTeams)} تیم</span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-brand-50">
            <div
              className="h-full rounded-full bg-accent-gradient"
              style={{
                width: `${Math.min(100, (teams.length / Math.max(1, tournament.maxTeams)) * 100)}%`,
              }}
            />
          </div>
        </div>

        {/* کارت ۲: کل بازیکنان */}
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-brand-400">کل بازیکنان قطعی</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
          <p className="num mt-2 text-xl font-black text-brand-800">
            {toFaDigits(totalPlayersCount)} <span className="text-xs font-bold text-brand-400">نفر</span>
          </p>
          <p className="mt-1 text-[10px] font-bold text-brand-400">
            {teams.length > 0 ? `${toFaDigits(teams.length)} تیم دونفره` : 'هنوز تیمی تکمیل نشده'}
          </p>
        </div>

        {/* کارت ۳: مبالغ دریافتی */}
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-brand-400">مجموع مبالغ دریافتی</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="num mt-2 text-xl font-black text-emerald-600">
            {toFaDigits(totalRevenueToman.toLocaleString('en-US'))}{' '}
            <span className="text-xs font-bold text-brand-400">تومان</span>
          </p>
          <p className="mt-1 text-[10px] font-bold text-brand-400">
            ورودی هر تیم:{' '}
            <span className="num font-black text-brand-600">
              {tournament.entryFeeToman > 0
                ? `${toFaDigits(tournament.entryFeeToman.toLocaleString('en-US'))} تومان`
                : 'رایگان'}
            </span>
          </p>
        </div>

        {/* کارت ۴: درخواست‌های باز پارتنر */}
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-brand-400">در انتظار تأیید پارتنر</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="num mt-2 text-xl font-black text-brand-800">
            {toFaDigits(pendingRequests.length)}{' '}
            <span className="text-xs font-bold text-brand-400">درخواست</span>
          </p>
          <p className="mt-1 text-[10px] font-bold text-brand-400">نیازمند تأیید هم‌تیمی</p>
        </div>
      </div>

      {/* ---- نوار کنترل، جستجو و ابزارها ---- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* تب‌ها */}
        <div className="flex rounded-2xl bg-brand-50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('ALL')}
            className={cn(
              'rounded-xl px-3 py-1.5 text-xs font-black transition',
              activeTab === 'ALL'
                ? 'bg-white text-brand-900 shadow-xs'
                : 'text-brand-500 hover:text-brand-800',
            )}
          >
            همه موارد ({toFaDigits(teams.length + pendingRequests.length)})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TEAMS')}
            className={cn(
              'rounded-xl px-3 py-1.5 text-xs font-black transition',
              activeTab === 'TEAMS'
                ? 'bg-white text-brand-900 shadow-xs'
                : 'text-brand-500 hover:text-brand-800',
            )}
          >
            تیم‌های قطعی ({toFaDigits(teams.length)})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PENDING')}
            className={cn(
              'rounded-xl px-3 py-1.5 text-xs font-black transition',
              activeTab === 'PENDING'
                ? 'bg-white text-brand-900 shadow-xs'
                : 'text-brand-500 hover:text-brand-800',
            )}
          >
            در انتظار پارتنر ({toFaDigits(pendingRequests.length)})
          </button>
        </div>

        {/* دکمه‌های عملیاتی */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyAllNumbers}
            className="btn-outline btn-sm gap-1.5"
            title="کپی شماره موبایل همه بازیکنان برای ارسال پیامک یا ایجاد گروه"
          >
            {allCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{allCopied ? 'شماره‌ها کپی شد!' : 'کپی همه شماره‌ها'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-outline btn-sm gap-1.5"
            title="چاپ لیست شرکت‌کنندگان"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>چاپ</span>
          </button>
        </div>
      </div>

      {/* ورودی جستجو */}
      <div className="relative">
        <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو بر اساس نام بازیکن، شماره موبایل، نام کاربری یا نام تیم..."
          className="w-full rounded-2xl border border-brand-200 bg-white py-2.5 pr-10 pl-4 text-xs font-bold text-brand-800 placeholder-brand-300 transition focus:border-brand-500 focus:outline-hidden focus:ring-2 focus:ring-brand-200"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-brand-400 hover:text-brand-600"
          >
            پاک کردن
          </button>
        )}
      </div>

      {/* ---- بخش ۱: تیم‌های قطعی و ثبت‌نام‌شده ---- */}
      {(activeTab === 'ALL' || activeTab === 'TEAMS') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-black text-brand-800">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>تیم‌های قطعی و هم‌تیمی‌شده ({toFaDigits(filteredTeams.length)})</span>
            </h2>
          </div>

          {filteredTeams.length === 0 ? (
            <div className="card px-6 py-8 text-center">
              <p className="text-xs font-bold text-brand-400">
                {search ? 'تیمی با این عبارت جستجو یافت نشد.' : 'هنوز تیمی در این تورنومنت تکمیل نشده است.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-3.5 lg:grid-cols-2">
              {filteredTeams.map((team, idx) => (
                <div
                  key={team.id}
                  className="card relative flex flex-col justify-between overflow-hidden border border-brand-100 bg-white p-4 shadow-xs transition hover:shadow-md"
                >
                  {/* سربرگ تیم */}
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b border-brand-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-100 text-[10px] font-black text-brand-700">
                            {toFaDigits(idx + 1)}
                          </span>
                          <h3 className="text-xs font-black text-brand-900">{team.name}</h3>
                        </div>
                        <p className="mt-1 text-[10px] font-bold text-brand-400">
                          ثبت‌نام: {team.formattedDate}
                        </p>
                      </div>

                      <div className="text-left">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black text-emerald-700">
                          <Check className="h-3 w-3" />
                          تأیید و پرداخت شده
                        </span>
                        <p className="num mt-1 text-[11px] font-black text-brand-700">
                          {team.feePaidToman > 0
                            ? `${toFaDigits(team.feePaidToman.toLocaleString('en-US'))} تومان`
                            : 'ورودی رایگان'}
                        </p>
                      </div>
                    </div>

                    {/* اطلاعات ۲ بازیکن تیم */}
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {team.members.map((member) => {
                        const wa = cleanPhoneForWhatsApp(member.phone);
                        const isCopied = copiedPhone === `${team.id}-${member.userId}`;

                        return (
                          <div
                            key={member.userId}
                            className="flex flex-col justify-between rounded-xl border border-brand-50 bg-surface-muted p-2.5 transition hover:bg-brand-50/60"
                          >
                            <div className="flex items-start gap-2.5">
                              <Avatar
                                firstName={member.fullName.split(' ')[0] || ''}
                                lastName={member.fullName.split(' ')[1] || ''}
                                src={member.avatarUrl}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-black text-brand-900">
                                    {member.fullName}
                                  </p>
                                  {member.isLeader && (
                                    <span
                                      className="shrink-0 text-[10px]"
                                      title="سرگروه و ثبت‌کننده تیم"
                                    >
                                      👑
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-center gap-2">
                                  <span
                                    dir="ltr"
                                    className="truncate text-[10px] font-bold text-brand-400"
                                  >
                                    @{member.username}
                                  </span>
                                  {member.level && (
                                    <LevelBadge level={member.level} size="sm" />
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* شماره موبایل و دکمه‌های تماس */}
                            <div className="mt-2.5 border-t border-brand-100/60 pt-2">
                              {member.phone ? (
                                <div className="flex items-center justify-between gap-1">
                                  <a
                                    href={`tel:${member.phone}`}
                                    className="num flex items-center gap-1 text-[11px] font-black text-brand-800 transition hover:text-brand-600"
                                    dir="ltr"
                                  >
                                    <Phone className="h-3 w-3 text-brand-500" />
                                    <span>{toFaDigits(member.phone)}</span>
                                  </a>

                                  <div className="flex items-center gap-1">
                                    {/* دکمه کپی */}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyToClipboard(member.phone!, `${team.id}-${member.userId}`)
                                      }
                                      className="rounded-lg p-1 text-brand-400 transition hover:bg-brand-100 hover:text-brand-700"
                                      title="کپی شماره موبایل"
                                    >
                                      {isCopied ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="h-3.5 w-3.5" />
                                      )}
                                    </button>

                                    {/* دکمه واتساپ */}
                                    {wa && (
                                      <a
                                        href={`https://wa.me/${wa}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="rounded-lg p-1 text-brand-400 transition hover:bg-emerald-50 hover:text-emerald-600"
                                        title="پیام در واتساپ"
                                      >
                                        <MessageCircle className="h-3.5 w-3.5" />
                                      </a>
                                    )}

                                    {/* لینک به صفحه کاربر */}
                                    <Link
                                      href={`/admin/users/${member.userId}`}
                                      className="rounded-lg p-1 text-brand-400 transition hover:bg-brand-100 hover:text-brand-700"
                                      title="مشاهده پروفایل کاربر در پنل"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </Link>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between text-[10px] text-brand-300">
                                  <span>شماره موبایل ثبت نشده</span>
                                  <Link
                                    href={`/admin/users/${member.userId}`}
                                    className="text-brand-400 hover:underline"
                                  >
                                    مشاهده کاربر
                                  </Link>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---- بخش ۲: درخواست‌های در انتظار پارتنر (Pending Requests) ---- */}
      {(activeTab === 'ALL' || activeTab === 'PENDING') && (
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-black text-brand-800">
              <Clock className="h-4 w-4 text-sky-600" />
              <span>
                درخواست‌های در انتظار پذیرش هم‌تیمی ({toFaDigits(filteredRequests.length)})
              </span>
            </h2>
            <span className="text-[11px] font-bold text-brand-400">
              این بازیکنان ثبت‌نام را آغاز کرده و منتظر تأیید پارتنر هستند
            </span>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="card px-6 py-6 text-center">
              <p className="text-xs font-bold text-brand-400">
                {search
                  ? 'درخواستی با این عبارت یافت نشد.'
                  : 'در حال حاضر هیچ درخواست پارتنری معلقی وجود ندارد.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {filteredRequests.map((pr) => {
                const senderWa = cleanPhoneForWhatsApp(pr.sender.phone);
                const recWa = cleanPhoneForWhatsApp(pr.receiver.phone);
                const senderCopied = copiedPhone === `pr-s-${pr.id}`;
                const recCopied = copiedPhone === `pr-r-${pr.id}`;

                return (
                  <div
                    key={pr.id}
                    className="card border border-sky-100 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between border-b border-brand-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-black text-amber-700">
                          <AlertCircle className="h-3 w-3" />
                          منتظر تأیید پارتنر
                        </span>
                        <span className="text-[10px] font-bold text-brand-400">
                          ارسال: {pr.formattedDate}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {/* فرستنده */}
                      <div className="rounded-xl bg-surface-muted p-2.5">
                        <p className="text-[10px] font-black text-brand-400">دعوت‌کننده (سرگروه):</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <Avatar
                            firstName={pr.sender.fullName.split(' ')[0] || ''}
                            lastName={pr.sender.fullName.split(' ')[1] || ''}
                            src={pr.sender.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-black text-brand-900">
                              {pr.sender.fullName}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <span dir="ltr" className="text-[10px] text-brand-400">
                                @{pr.sender.username}
                              </span>
                              {pr.sender.level && (
                                <LevelBadge level={pr.sender.level} size="sm" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* موبایل فرستنده */}
                        <div className="mt-2 flex items-center justify-between border-t border-brand-100/60 pt-2">
                          {pr.sender.phone ? (
                            <>
                              <a
                                href={`tel:${pr.sender.phone}`}
                                className="num flex items-center gap-1 text-[11px] font-black text-brand-800"
                                dir="ltr"
                              >
                                <Phone className="h-3 w-3 text-brand-500" />
                                <span>{toFaDigits(pr.sender.phone)}</span>
                              </a>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(pr.sender.phone!, `pr-s-${pr.id}`)}
                                  className="rounded-lg p-1 text-brand-400 hover:text-brand-700"
                                  title="کپی شماره"
                                >
                                  {senderCopied ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                {senderWa && (
                                  <a
                                    href={`https://wa.me/${senderWa}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg p-1 text-brand-400 hover:text-emerald-600"
                                    title="واتساپ"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </a>
                                )}
                              </div>
                            </>
                          ) : (
                            <span className="text-[10px] text-brand-300">بدون شماره</span>
                          )}
                        </div>
                      </div>

                      {/* گیرنده (پارتنر دعوت‌شده) */}
                      <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-2.5">
                        <p className="text-[10px] font-black text-sky-700">پارتنر دعوت‌شده:</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <Avatar
                            firstName={pr.receiver.fullName.split(' ')[0] || ''}
                            lastName={pr.receiver.fullName.split(' ')[1] || ''}
                            src={pr.receiver.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-black text-brand-900">
                              {pr.receiver.fullName}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <span dir="ltr" className="text-[10px] text-brand-400">
                                @{pr.receiver.username}
                              </span>
                              {pr.receiver.level && (
                                <LevelBadge level={pr.receiver.level} size="sm" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* موبایل گیرنده */}
                        <div className="mt-2 flex items-center justify-between border-t border-brand-100/60 pt-2">
                          {pr.receiver.phone ? (
                            <>
                              <a
                                href={`tel:${pr.receiver.phone}`}
                                className="num flex items-center gap-1 text-[11px] font-black text-sky-900"
                                dir="ltr"
                              >
                                <Phone className="h-3 w-3 text-sky-600" />
                                <span>{toFaDigits(pr.receiver.phone)}</span>
                              </a>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(pr.receiver.phone!, `pr-r-${pr.id}`)}
                                  className="rounded-lg p-1 text-brand-400 hover:text-brand-700"
                                  title="کپی شماره"
                                >
                                  {recCopied ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                {recWa && (
                                  <a
                                    href={`https://wa.me/${recWa}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg p-1 text-brand-400 hover:text-emerald-600"
                                    title="واتساپ"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </a>
                                )}
                              </div>
                            </>
                          ) : (
                            <span className="text-[10px] text-brand-300">بدون شماره تماس</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
