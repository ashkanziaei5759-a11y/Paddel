import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { AdminHeader } from '@/components/admin/AdminHeader';
import {
  TournamentRegistrationsClient,
  type RegisteredTeamItem,
  type PendingRequestItem,
  type TournamentSummary,
} from '../[id]/registrations/TournamentRegistrationsClient';
import { TOURNAMENT_STATUS_LABEL, TOURNAMENT_TYPE_LABEL } from '@/lib/constants';
import { formatDateTime, toFaDigits } from '@/lib/datetime';
import { rialToToman } from '@/lib/utils';

export const metadata: Metadata = { title: 'ثبت‌نامی‌های تورنومنت‌ها' };
export const dynamic = 'force-dynamic';

export default async function AllTournamentRegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tournamentId?: string }>;
}) {
  const { tournamentId } = await searchParams;

  const allTournaments = await prisma.tournament.findMany({
    orderBy: { startsAt: 'desc' },
    select: { id: true, name: true, status: true },
  });

  if (allTournaments.length === 0) {
    return (
      <>
        <AdminHeader
          title="ثبت‌نامی‌های تورنومنت"
          subtitle="هیچ تورنومنتی یافت نشد"
          action={
            <Link href="/admin/tournaments/new" className="btn-accent btn-sm">
              + ساخت تورنومنت جدید
            </Link>
          }
        />
        <div className="px-4 py-12 text-center sm:px-6 lg:px-8">
          <div className="card mx-auto max-w-md p-8">
            <p className="text-sm font-bold text-brand-400">
              هنوز هیچ تورنومنتی در سیستم ایجاد نشده است.
            </p>
          </div>
        </div>
      </>
    );
  }

  const targetId = tournamentId && allTournaments.some((t) => t.id === tournamentId)
    ? tournamentId
    : allTournaments[0].id;

  const tournament = await prisma.tournament.findUnique({
    where: { id: targetId },
    include: {
      teams: {
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
        include: {
          members: {
            orderBy: { slot: 'asc' },
            include: {
              user: {
                include: { profile: true },
              },
            },
          },
          registration: {
            include: {
              createdBy: {
                include: { profile: true },
              },
            },
          },
        },
      },
      partnerRequests: {
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        include: {
          sender: { include: { profile: true } },
          receiver: { include: { profile: true } },
        },
      },
    },
  });

  if (!tournament) {
    return null;
  }

  const tournamentSummary: TournamentSummary = {
    id: tournament.id,
    name: tournament.name,
    status: tournament.status,
    statusLabel: TOURNAMENT_STATUS_LABEL[tournament.status] ?? tournament.status,
    typeLabel: TOURNAMENT_TYPE_LABEL[tournament.type] ?? tournament.type,
    startsAt: tournament.startsAt.toISOString(),
    formattedStartDate: formatDateTime(tournament.startsAt),
    entryFeeToman: rialToToman(tournament.entryFee),
    maxTeams: tournament.maxTeams,
    splitFeeBetweenPartners: tournament.splitFeeBetweenPartners,
  };

  const teams: RegisteredTeamItem[] = tournament.teams.map((t) => {
    const feeRial = t.registration?.feePaid ?? tournament.entryFee;
    const feePaidToman = rialToToman(feeRial);
    const creator = t.registration?.createdBy;

    return {
      id: t.id,
      name: t.name,
      seed: t.seed,
      isActive: t.isActive,
      createdAt: t.createdAt.toISOString(),
      formattedDate: formatDateTime(t.createdAt),
      feePaidToman,
      status: t.registration?.status ?? 'CONFIRMED',
      registeredByName: creator?.profile
        ? `${creator.profile.firstName} ${creator.profile.lastName}`
        : 'نامشخص',
      registeredByPhone: creator?.phone ?? null,
      members: t.members.map((m) => ({
        userId: m.userId,
        slot: m.slot,
        isLeader: m.isLeader,
        fullName: m.user.profile
          ? `${m.user.profile.firstName} ${m.user.profile.lastName}`
          : m.user.username,
        username: m.user.username,
        phone: m.user.phone,
        level: m.user.profile?.level ?? m.levelAtRegistration ?? null,
        avatarUrl: m.user.profile?.avatarUrl ?? null,
      })),
    };
  });

  const pendingRequests: PendingRequestItem[] = tournament.partnerRequests.map((pr) => ({
    id: pr.id,
    createdAt: pr.createdAt.toISOString(),
    formattedDate: formatDateTime(pr.createdAt),
    expiresAt: pr.expiresAt ? pr.expiresAt.toISOString() : null,
    message: pr.message,
    sender: {
      id: pr.sender.id,
      fullName: pr.sender.profile
        ? `${pr.sender.profile.firstName} ${pr.sender.profile.lastName}`
        : pr.sender.username,
      username: pr.sender.username,
      phone: pr.sender.phone,
      level: pr.sender.profile?.level ?? null,
      avatarUrl: pr.sender.profile?.avatarUrl ?? null,
    },
    receiver: {
      id: pr.receiver.id,
      fullName: pr.receiver.profile
        ? `${pr.receiver.profile.firstName} ${pr.receiver.profile.lastName}`
        : pr.receiver.username,
      username: pr.receiver.username,
      phone: pr.receiver.phone,
      level: pr.receiver.profile?.level ?? null,
      avatarUrl: pr.receiver.profile?.avatarUrl ?? null,
    },
  }));

  return (
    <>
      <AdminHeader
        title={`ثبت‌نامی‌های ${tournament.name}`}
        subtitle={`${toFaDigits(teams.length)} تیم قطعی · ${toFaDigits(pendingRequests.length)} در انتظار پارتنر`}
        action={
          <div className="flex gap-2">
            <Link
              href={`/admin/tournaments/${tournament.id}`}
              className="btn-outline btn-sm"
            >
              مدیریت این تورنومنت
            </Link>
            <Link href="/admin/tournaments" className="btn-outline btn-sm">
              لیست تورنومنت‌ها
            </Link>
          </div>
        }
      />

      <TournamentRegistrationsClient
        tournament={tournamentSummary}
        teams={teams}
        pendingRequests={pendingRequests}
        allTournaments={allTournaments}
      />
    </>
  );
}
