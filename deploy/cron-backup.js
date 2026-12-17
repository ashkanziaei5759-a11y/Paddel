// Weekly cron job runner for Persian Padel full system backup
const { PrismaClient } = require('@prisma/client');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const prisma = new PrismaClient();

async function run() {
  const now = new Date();
  console.log(`[cron-backup] [${now.toISOString()}] Weekly backup job triggered.`);

  try {
    const setting = await prisma.appSetting.findUnique({
      where: { key: 'backup_settings' },
    });

    const config = setting && typeof setting.value === 'object' ? setting.value : null;

    if (config && config.autoBackupEnabled === false) {
      console.log('[cron-backup] Automatic backup option is DISABLED in settings. Skipping execution.');
      return;
    }

    console.log('[cron-backup] Automatic backup option is ACTIVE. Starting full backup script...');

    const installDir = process.env.INSTALL_DIR || path.resolve(__dirname, '..');
    const scriptPath = path.join(installDir, 'deploy', 'backup-full.sh');

    if (!fs.existsSync(scriptPath)) {
      throw new Error(`Backup script not found at ${scriptPath}`);
    }

    exec(`/bin/bash "${scriptPath}"`, {
      cwd: installDir,
      env: {
        ...process.env,
        INSTALL_DIR: installDir,
      },
    }, (error, stdout, stderr) => {
      if (error) {
        console.error(`[cron-backup] Execution failed: ${error.message}`);
        console.error(stderr);
        return;
      }
      console.log(`[cron-backup] Execution finished successfully:\n${stdout}`);
    });
  } catch (err) {
    console.error('[cron-backup] Unexpected error in cron runner:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

run();
