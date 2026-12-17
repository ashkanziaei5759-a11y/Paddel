// Helper script to record backup result directly to PostgreSQL AppSetting table
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const filename = process.argv[2];
  const sizeBytes = Number(process.argv[3]) || 0;
  const status = process.argv[4] || 'SUCCESS';

  if (!filename) {
    console.log('[record-backup] No filename provided, skipping record.');
    return;
  }

  try {
    const existing = await prisma.appSetting.findUnique({
      where: { key: 'backup_settings' },
    });

    const current = existing && typeof existing.value === 'object' ? existing.value : {};

    const updated = {
      ...current,
      lastBackupAt: new Date().toISOString(),
      lastBackupFile: filename,
      lastBackupSize: sizeBytes,
      lastBackupStatus: status,
    };

    await prisma.appSetting.upsert({
      where: { key: 'backup_settings' },
      update: { value: updated },
      create: {
        key: 'backup_settings',
        value: updated,
        description: 'تنظیمات اپشن خودکار بک‌آپ هفتگی از کل سیستم',
      },
    });

    console.log(`[record-backup] Successfully recorded backup in database: ${filename}`);
  } catch (err) {
    console.error('[record-backup] Error recording backup:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
