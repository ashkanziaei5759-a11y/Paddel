import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import { requireAdmin } from '@/lib/auth/rbac';
import { AppError, handleApiError } from '@/lib/api';
import { getBackupsDir } from '@/lib/backups';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(req.url);
    const file = searchParams.get('file');

    if (!file) {
      throw new AppError('نام فایل مشخص نشده است.', 400);
    }

    // جلوگیری از Directory Traversal
    const sanitized = path.basename(file);
    if (sanitized !== file || file.includes('..') || file.includes('/') || file.includes('\\')) {
      throw new AppError('نام فایل نامعتبر است.', 400);
    }

    const backupsDir = getBackupsDir();
    const fullPath = path.join(backupsDir, sanitized);

    if (!fs.existsSync(fullPath)) {
      throw new AppError('فایل پشتیبان مورد نظر یافت نشد.', 404);
    }

    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) {
      throw new AppError('مسیر مورد نظر یک فایل معتبر نیست.', 400);
    }

    const nodeStream = fs.createReadStream(fullPath);
    // Convert Node ReadStream to Web ReadableStream
    const webStream = new ReadableStream({
      start(controller) {
        nodeStream.on('data', (chunk) => controller.enqueue(chunk));
        nodeStream.on('end', () => controller.close());
        nodeStream.on('error', (err) => controller.error(err));
      },
      cancel() {
        nodeStream.destroy();
      },
    });

    const isGzip = sanitized.endsWith('.tar.gz') || sanitized.endsWith('.gz');
    const contentType = isGzip ? 'application/gzip' : 'application/octet-stream';

    return new Response(webStream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(stat.size),
        'Content-Disposition': `attachment; filename="${sanitized}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
