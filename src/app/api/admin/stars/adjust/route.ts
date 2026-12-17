import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/rbac';
import { mutateStarsStandalone } from '@/lib/stars';
import { handleApiError, ok } from '@/lib/api';

export const runtime = 'nodejs';

const schema = z.object({
  userId: z.string().min(1),
  amount: z.coerce.number().int().refine((n) => n !== 0, 'مقدار نمی‌تواند صفر باشد.'),
  description: z.string().trim().max(200).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const input = schema.parse(body);

    const result = await mutateStarsStandalone({
      userId: input.userId,
      amount: input.amount,
      type: 'ADMIN_ADJUST',
      description: input.description ?? (input.amount > 0 ? 'افزایش دستی توسط مدیر' : 'کاهش دستی توسط مدیر'),
      performedById: admin.id,
      allowNegative: false,
    });

    return ok({ stars: result.stars });
  } catch (error) {
    return handleApiError(error);
  }
}
