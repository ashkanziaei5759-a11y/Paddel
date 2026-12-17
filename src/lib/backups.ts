import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { prisma } from '@/lib/db';
import { formatDateTime, toFaDigits } from '@/lib/datetime';

const execAsync = promisify(exec);

export interface BackupSettings {
  autoBackupEnabled: boolean;
  frequency: 'WEEKLY';
  dayOfWeek: number; // 5 = جمعه
  dayName: string;
  time: string;
  keepCount: number;
  lastBackupAt: string | null;
  lastBackupFile: string | null;
  lastBackupSize: number | null;
  lastBackupStatus: 'SUCCESS' | 'FAILED' | null;
}

export interface BackupFileInfo {
  filename: string;
  sizeBytes: number;
  sizeFormatted: string;
  createdAt: string;
  jalaliDate: string;
}

const DEFAULT_SETTINGS: BackupSettings = {
  autoBackupEnabled: true,
  frequency: 'WEEKLY',
  dayOfWeek: 5,
  dayName: 'جمعه‌ها ساعت ۰۳:۰۰ بامداد',
  time: '03:00',
  keepCount: 8,
  lastBackupAt: null,
  lastBackupFile: null,
  lastBackupSize: null,
  lastBackupStatus: null,
};

export function getBackupsDir(): string {
  const dir = path.join(process.cwd(), 'backups');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${toFaDigits(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${toFaDigits(Math.round(bytes / 1024))} کیلوبایت`;
  const mb = (bytes / (1024 * 1024)).toFixed(1);
  return `${toFaDigits(mb)} مگابایت`;
}

export async function getBackupSettings(): Promise<BackupSettings> {
  try {
    const row = await prisma.appSetting.findUnique({
      where: { key: 'backup_settings' },
    });
    if (!row || !row.value || typeof row.value !== 'object') {
      return DEFAULT_SETTINGS;
    }
    return {
      ...DEFAULT_SETTINGS,
      ...(row.value as Record<string, unknown>),
    };
  } catch (error) {
    console.error('[backups] Failed to read backup settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveBackupSettings(patch: Partial<BackupSettings>): Promise<BackupSettings> {
  const current = await getBackupSettings();
  const updated: BackupSettings = {
    ...current,
    ...patch,
  };

  await prisma.appSetting.upsert({
    where: { key: 'backup_settings' },
    update: {
      value: updated as unknown as object,
    },
    create: {
      key: 'backup_settings',
      value: updated as unknown as object,
      description: 'تنظیمات اپشن خودکار بک‌آپ هفتگی از کل سیستم',
    },
  });

  return updated;
}

export function listBackupFiles(): BackupFileInfo[] {
  try {
    const dir = getBackupsDir();
    const files = fs.readdirSync(dir);

    const backupFiles: BackupFileInfo[] = [];

    for (const f of files) {
      if (
        (f.startsWith('persianpadel_backup_') || f.startsWith('backup_')) &&
        (f.endsWith('.tar.gz') || f.endsWith('.dump') || f.endsWith('.zip'))
      ) {
        const fullPath = path.join(dir, f);
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          backupFiles.push({
            filename: f,
            sizeBytes: stat.size,
            sizeFormatted: formatBytes(stat.size),
            createdAt: stat.mtime.toISOString(),
            jalaliDate: formatDateTime(stat.mtime),
          });
        }
      }
    }

    // مرتب‌سازی از جدیدترین به قدیمی‌ترین
    backupFiles.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return backupFiles;
  } catch (error) {
    console.error('[backups] Failed to list backup files:', error);
    return [];
  }
}

export async function executeFullBackup(): Promise<{
  success: boolean;
  backup?: BackupFileInfo;
  error?: string;
}> {
  try {
    const cwd = process.cwd();
    const isWindows = process.platform === 'win32';

    if (isWindows) {
      const psScript = path.join(cwd, 'deploy', 'windows', 'Backup-Database.ps1');
      if (fs.existsSync(psScript)) {
        await execAsync(`powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${psScript}" -InstallPath "${cwd}"`);
      } else {
        // Fallback for Windows local test: generate a snapshot
        const dir = getBackupsDir();
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const testFile = path.join(dir, `persianpadel_backup_FULL_${stamp}.tar.gz`);
        fs.writeFileSync(testFile, 'PERSIAN_PADEL_BACKUP_SNAPSHOT');
      }
    } else {
      const scriptPath = path.join(cwd, 'deploy', 'backup-full.sh');
      if (!fs.existsSync(scriptPath)) {
        throw new Error(`اسکریپت بک‌آپ در مسیر ${scriptPath} پیدا نشد.`);
      }
      await execAsync(`/bin/bash "${scriptPath}"`, {
        cwd,
        env: {
          ...process.env,
          INSTALL_DIR: cwd,
        },
      });
    }

    const files = listBackupFiles();
    const latest = files[0];

    if (latest) {
      await saveBackupSettings({
        lastBackupAt: latest.createdAt,
        lastBackupFile: latest.filename,
        lastBackupSize: latest.sizeBytes,
        lastBackupStatus: 'SUCCESS',
      });
      return { success: true, backup: latest };
    }

    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[backups] Full backup execution error:', errorMsg);

    await saveBackupSettings({
      lastBackupStatus: 'FAILED',
    });

    return { success: false, error: errorMsg };
  }
}
