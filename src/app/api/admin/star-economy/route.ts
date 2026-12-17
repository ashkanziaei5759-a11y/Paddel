import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/rbac';
import { prisma } from '@/lib/db';
import { STAR_ECONOMY_KEY } from '@/lib/stars';
import { handleApiError, ok } from '@/lib/api';

export const runtime = 'nodejs';

const schema = z.object({
  tomanPerStar: z.coerce.number().int().min(100, 'ارزش ستاره حداقل ۱۰۰ تومان است.'),
  starsPerBookingSlot: z.coerce.number().int().min(1, 'حداقل ۱ ستاره برای هر سانس الزامی است.'),
});

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const input = schema.parse(body);

    const saved = await prisma.appSetting.upsert({
      where: { key: STAR_ECONOMY_KEY },
      update: {
        value: {
          tomanPerStar: input.tomanPerStar,
          starsPerBookingSlot: input.starsPerBookingSlot,
          maxConvertPerOperation: 10_000,
        },
      },
      create: {
        key: STAR_ECONOMY_KEY,
        value: {
          tomanPerStar: input.tomanPerStar,
          starsPerBookingSlot: input.starsPerBookingSlot,
          maxConvertPerOperation: 10_000,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: admin.id,
        action: 'UPDATE_SETTINGS',
        entityType: 'AppSetting',
        entityId: saved.key,
        after: { tomanPerStar: input.tomanPerStar, starsPerBookingSlot: input.starsPerBookingSlot },
      },
    });

    return ok({ success: true, settings: saved.value });
  } catch (error) {
    return handleApiError(error);
  }
}
