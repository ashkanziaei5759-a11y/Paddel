import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/rbac';
import { handleApiError, ok, AppError } from '@/lib/api';
import {
  executeFullBackup,
  getBackupSettings,
  listBackupFiles,
  saveBackupSettings,
} from '@/lib/backups';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('run_now'),
  }),
  z.object({
    action: z.literal('update_settings'),
    autoBackupEnabled: z.boolean(),
    keepCount: z.number().int().min(1).max(52).optional(),
  }),
]);

export async function GET() {
  try {
    await requireAdmin();
    const settings = await getBackupSettings();
    const backups = listBackupFiles();

    return ok({ settings, backups });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const parsed = actionSchema.parse(body);

    if (parsed.action === 'run_now') {
      const result = await executeFullBackup();
      if (!result.success) {
        throw new AppError(result.error || 'خطا در ایجاد نسخه پشتیبان.', 500);
      }

      const settings = await getBackupSettings();
      const backups = listBackupFiles();

      return ok({
        message: 'نسخه پشتیبان کامل با موفقیت ساخته شد.',
        settings,
        backups,
      });
    }

    if (parsed.action === 'update_settings') {
      const updated = await saveBackupSettings({
        autoBackupEnabled: parsed.autoBackupEnabled,
        ...(parsed.keepCount ? { keepCount: parsed.keepCount } : {}),
      });

      const backups = listBackupFiles();

      return ok({
        message: 'تنظیمات بک‌آپ خودکار با موفقیت ذخیره شد.',
        settings: updated,
        backups,
      });
    }

    throw new AppError('عملیات نامعتبر است.', 400);
  } catch (error) {
    return handleApiError(error);
  }
}
