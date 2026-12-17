import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/rbac';
import { convertStarsToWallet } from '@/lib/stars';
import { handleApiError, ok } from '@/lib/api';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const schema = z.object({
  stars: z.coerce.number().int().positive('تعداد ستاره باید بیشتر از صفر باشد.'),
  reason: z.string().trim().max(200).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();

    const limited = await rateLimit(`stars-convert:${user.id}`, 10, 60);
    if (!limited.allowed) {
      return handleApiError(new Error('تعداد درخواست‌های تبدیل ستاره در یک دقیقه بیش از حد مجاز است.'));
    }

    const body = await req.json();
    const input = schema.parse(body);

    const result = await convertStarsToWallet({
      userId: user.id,
      stars: input.stars,
      reason: input.reason,
      actorId: user.id,
    });

    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
